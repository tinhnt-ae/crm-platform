package com.crmplatform.audit

import com.crmplatform.IntegrationTest
import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditEntry
import com.crmplatform.audit.domain.AuditStore
import com.crmplatform.customer.CustomerClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.mockito.ArgumentMatchers.any
import org.mockito.Mockito.doThrow
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean
import org.springframework.test.web.servlet.MockMvc
import java.time.Instant
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

/** The audit write shares the transaction of the change (TC-12) and the table rejects edits (TC-08). */
@IntegrationTest
@AutoConfigureMockMvc
class AuditAtomicityTests(
  @Autowired mvc: MockMvc,
  @Autowired private val jdbc: JdbcTemplate,
) {
  @MockitoSpyBean
  private lateinit var store: AuditStore

  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)

  @Test
  fun `TC-12 a failing audit write rolls the customer back`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    doThrow(IllegalStateException("audit down")).`when`(store).insert(anyEntry())

    runCatching { customers.create(owner.token, ws, mapOf("name" to "Ghost")) }

    org.mockito.Mockito.reset(store)
    val count = jdbc.queryForObject("SELECT count(*) FROM customers WHERE workspace_id = ?", Long::class.java, ws)
    assertEquals(0L, count)
  }

  @Test
  fun `TC-08 the table refuses updates and deletes`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    customers.createId(owner.token, ws, "Initech")

    assertFailsWith<Exception> { jdbc.update("UPDATE audit_log SET action = 'UPDATED' WHERE workspace_id = ?", ws) }
    assertFailsWith<Exception> { jdbc.update("DELETE FROM audit_log WHERE workspace_id = ?", ws) }
  }
}

/** Mockito's any() returns null, which Kotlin refuses for a non-null parameter; this returns a throwaway entry. */
private fun anyEntry(): AuditEntry {
  any(AuditEntry::class.java)
  val id = UUID.randomUUID()
  return AuditEntry(id, id, id, Instant.EPOCH, AuditEntityType.CUSTOMER, id, AuditAction.CREATED, emptyList())
}
