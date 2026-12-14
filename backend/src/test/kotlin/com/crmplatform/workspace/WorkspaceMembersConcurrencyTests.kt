package com.crmplatform.workspace

import com.crmplatform.IntegrationTest
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.infrastructure.WorkspaceMemberRepository
import com.crmplatform.workspace.infrastructure.WorkspaceRepository
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** TC-12 (two requests started together behind a barrier) and TC-13 (a rename held up by the lock). */
@IntegrationTest
@AutoConfigureMockMvc
class WorkspaceMembersConcurrencyTests(
  @Autowired mvc: MockMvc,
  @Autowired private val memberRows: WorkspaceMemberRepository,
  @Autowired private val workspaces: WorkspaceRepository,
  @Autowired private val txManager: PlatformTransactionManager,
) {
  private val api = WorkspaceClient(mvc)
  private val rounds = 15

  /** Runs both calls at the same moment and returns their HTTP statuses. */
  private fun race(
    first: () -> Int,
    second: () -> Int,
  ): Pair<Int, Int> {
    val pool = Executors.newFixedThreadPool(2)
    try {
      val barrier = CyclicBarrier(2)
      val a =
        pool.submit(
          Callable {
            barrier.await()
            first()
          },
        )
      val b =
        pool.submit(
          Callable {
            barrier.await()
            second()
          },
        )
      return a.get() to b.get()
    } finally {
      pool.shutdownNow()
    }
  }

  private fun twoOwners(): Triple<UUID, TestUser, TestUser> {
    val a = api.newUser()
    val b = api.newUser()
    val ws = api.createId(a.token, "Race")
    api.join(a, ws, b, "OWNER")
    return Triple(ws, a, b)
  }

  private fun status(call: () -> ResultActions) = call().andReturn().response.status

  @Test
  fun `TC-12a two Owners leaving at the same time never leave the workspace without an Owner`() {
    repeat(rounds) {
      val (ws, a, b) = twoOwners()
      val (x, y) =
        race(
          { status { api.removeMember(a.token, ws.toString(), a.id.toString()) } },
          { status { api.removeMember(b.token, ws.toString(), b.id.toString()) } },
        )
      assertEquals(listOf(204, 409), listOf(x, y).sorted())
      assertEquals(1, memberRows.countByWorkspaceIdAndRole(ws, Role.OWNER))
    }
  }

  @Test
  fun `TC-12b two Owners demoting each other at the same time leave exactly one Owner`() {
    repeat(rounds) {
      val (ws, a, b) = twoOwners()
      val (x, y) =
        race(
          { status { api.changeRole(a.token, ws.toString(), b.id.toString(), "VIEWER") } },
          { status { api.changeRole(b.token, ws.toString(), a.id.toString(), "VIEWER") } },
        )
      assertEquals(listOf(200, 403), listOf(x, y).sorted())
      assertEquals(1, memberRows.countByWorkspaceIdAndRole(ws, Role.OWNER))
    }
  }

  @Test
  fun `TC-13 a rename that arrives while a demotion holds the lock waits and is then refused`() {
    val owner = api.newUser()
    val admin = api.newUser()
    val ws = api.createId(owner.token, "Before")
    api.join(owner, ws, admin, "ADMIN")
    val locked = java.util.concurrent.CountDownLatch(1)
    val renameStarted = java.util.concurrent.CountDownLatch(1)
    val pool = Executors.newFixedThreadPool(2)
    try {
      val demotion =
        pool.submit {
          TransactionTemplate(txManager).executeWithoutResult {
            workspaces.findForUpdateById(ws)
            memberRows.findByWorkspaceIdAndUserId(ws, admin.id)!!.role = Role.SALES
            memberRows.flush()
            locked.countDown()
            renameStarted.await()
            Thread.sleep(HOLD_MS)
          }
        }
      locked.await()
      val rename =
        pool.submit(
          Callable {
            renameStarted.countDown()
            status { api.rename(admin.token, ws.toString(), "After") }
          },
        )
      demotion.get()
      assertEquals(403, rename.get())
      assertEquals("Before", workspaces.findById(ws).get().name)
    } finally {
      pool.shutdownNow()
    }
  }
}

private const val HOLD_MS = 400L
