package com.crmplatform.support

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

/** TC-15: the database rejects invalid rows, and an archive racing message posts stays consistent. */
@IntegrationTest
@AutoConfigureMockMvc
class TicketConstraintTests(
  @Autowired mvc: MockMvc,
  @Autowired private val jdbc: JdbcTemplate,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val api = TicketClient(mvc)

  private fun insert(
    workspaceId: UUID,
    customerId: UUID,
    status: String,
    priority: String,
    closedAt: String?,
    resolvedAt: String? = null,
  ) = jdbc.update(
    "insert into tickets (id, workspace_id, subject, customer_id, status, priority, closed_at, resolved_at) " +
      "values (?, ?, 'S', ?, ?, ?, cast(? as timestamptz), cast(? as timestamptz))",
    UUID.randomUUID(),
    workspaceId,
    customerId,
    status,
    priority,
    closedAt,
    resolvedAt,
  )

  private fun storedMessages(ticket: UUID): Long =
    jdbc.queryForObject("select count(*) from ticket_messages where ticket_id = ?", Long::class.java, ticket)!!

  @Test
  fun `TC-15 the database rejects an unknown status, an unknown priority and inconsistent timestamps`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Constraints")
    val customer = customers.createId(owner.token, ws, "Acme")
    val now = "2026-12-14T00:00:00Z"

    insert(ws, customer, "OPEN", "LOW", null)
    insert(ws, customer, "CLOSED", "LOW", now)
    assertFailsWith<DataIntegrityViolationException> { insert(ws, customer, "DONE", "LOW", null) }
    assertFailsWith<DataIntegrityViolationException> { insert(ws, customer, "OPEN", "NOW", null) }
    assertFailsWith<DataIntegrityViolationException> { insert(ws, customer, "CLOSED", "LOW", null) }
    assertFailsWith<DataIntegrityViolationException> { insert(ws, customer, "OPEN", "LOW", now) }
    assertFailsWith<DataIntegrityViolationException> { insert(ws, customer, "OPEN", "LOW", null, now) }
    assertFailsWith<DataIntegrityViolationException> { insert(UUID.randomUUID(), customer, "OPEN", "LOW", null) }
  }

  @Test
  fun `TC-15 an archive racing message posts leaves every 201 stored and every other post refused`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Race")
    val customer = customers.createId(owner.token, ws, "Acme")
    val ticket = api.createId(owner.token, ws, "Race", customer)
    val posters = 6
    val perPoster = 5

    val pool = Executors.newFixedThreadPool(posters + 1)
    val statuses =
      try {
        val barrier = CyclicBarrier(posters + 1)
        val archiver =
          pool.submit(
            Callable {
              barrier.await()
              api
                .archive(owner.token, ws, ticket)
                .andReturn()
                .response.status
            },
          )
        val posts =
          (1..posters).map { n ->
            pool.submit(
              Callable {
                barrier.await()
                (1..perPoster).map { i ->
                  api
                    .addMessage(owner.token, ws, ticket, "m$n-$i")
                    .andReturn()
                    .response.status
                }
              },
            )
          }
        assertEquals(204, archiver.get())
        posts.flatMap { it.get() }
      } finally {
        pool.shutdownNow()
      }

    assertTrue(statuses.all { it == 201 || it == 404 }, "statuses: $statuses")
    val stored = storedMessages(ticket)
    assertEquals(statuses.count { it == 201 }.toLong(), stored, "statuses: $statuses")
    api.addMessage(owner.token, ws, ticket, "after").andExpect(status().isNotFound)
    assertEquals(
      stored,
      storedMessages(ticket),
    )
  }
}
