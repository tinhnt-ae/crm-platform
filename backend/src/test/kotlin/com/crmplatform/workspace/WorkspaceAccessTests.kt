package com.crmplatform.workspace

import com.crmplatform.workspace.domain.InsufficientRoleException
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceNotFoundException
import com.crmplatform.workspace.domain.WorkspaceStore
import com.crmplatform.workspace.domain.WorkspaceView
import org.junit.jupiter.api.Test
import java.time.Instant
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

/** AC-06, AC-09, AC-11: the reusable check, against a fake store (no database). */
class WorkspaceAccessTests {
  private val workspaceId = UUID.randomUUID()
  private val member = UUID.randomUUID()
  private val outsider = UUID.randomUUID()

  private fun access(role: Role) =
    WorkspaceAccess(
      object : WorkspaceStore {
        override fun createWithOwner(
          name: String,
          ownerId: UUID,
        ) = error("not used")

        override fun listFor(userId: UUID) = emptyList<WorkspaceView>()

        override fun find(
          workspaceId: UUID,
          userId: UUID,
        ) = if (workspaceId == this@WorkspaceAccessTests.workspaceId && userId == member) {
          WorkspaceView(workspaceId, "W", role, Instant.EPOCH)
        } else {
          null
        }

        override fun rename(
          workspaceId: UUID,
          name: String,
        ) = error("not used")

        override fun lock(workspaceId: UUID) = error("not used")
      },
    )

  @Test
  fun `member at or above the minimum gets the role back`() {
    assertEquals(Role.ADMIN, access(Role.ADMIN).require(workspaceId, member, Role.ADMIN).role)
    assertEquals(Role.OWNER, access(Role.OWNER).require(workspaceId, member, Role.ADMIN).role)
    assertEquals(Role.VIEWER, access(Role.VIEWER).require(workspaceId, member).role)
  }

  @Test
  fun `member below the minimum is forbidden`() {
    for (role in listOf(Role.SALES, Role.SUPPORT, Role.VIEWER)) {
      assertFailsWith<InsufficientRoleException> { access(role).require(workspaceId, member, Role.ADMIN) }
    }
  }

  @Test
  fun `non-member and unknown workspace fail identically with not found`() {
    val a = assertFailsWith<WorkspaceNotFoundException> { access(Role.OWNER).require(workspaceId, outsider) }
    val b = assertFailsWith<WorkspaceNotFoundException> { access(Role.OWNER).require(UUID.randomUUID(), member) }
    assertEquals(a.message, b.message)
  }
}
