package com.crmplatform.idempotency

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.lead.LeadClient
import com.crmplatform.lead.domain.LeadStore
import com.crmplatform.order.OrderClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.test.assertEquals

@IntegrationTest
@AutoConfigureMockMvc
class IdempotencyConcurrencyTests(
  @Autowired mvc: MockMvc,
  @Autowired private val leadStore: LeadStore,
  @Autowired transactions: PlatformTransactionManager,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val leads = LeadClient(mvc)
  private val orders = OrderClient(mvc)
  private val api = KeyedClient(mvc)
  private val transaction = TransactionTemplate(transactions)

  private fun <T> together(vararg calls: () -> T): List<T> {
    val pool = Executors.newFixedThreadPool(calls.size)
    try {
      val barrier = CyclicBarrier(calls.size)
      return calls
        .map { call ->
          pool.submit(
            Callable {
              barrier.await()
              call()
            },
          )
        }.map { it.get(30, TimeUnit.SECONDS) }
    } finally {
      pool.shutdownNow()
    }
  }

  @Test
  fun `TC-02 concurrent requests with one key create one record`() {
    val token = workspaces.newUser().token
    val ws = workspaces.createId(token, "Studio")
    val customer = customers.createId(token, ws, "Initech")
    val body = mapOf("customerId" to customer.toString(), "items" to listOf(OrderClient.item()))
    repeat(5) { round ->
      val key = UUID.randomUUID().toString()
      val call = { api.post(token, ws, "orders", body, key) }
      val responses = together(call, call, call, call)

      assertEquals(List(4) { 201 }, responses.map { it.status })
      assertEquals(1, responses.map(api::id).toSet().size)
      assertEquals(3, responses.count { it.replayed() == "true" })
      val listed = api.read(orders.list(token, ws).andReturn().response)
      assertEquals(round + 1, listed["total"].asInt())
    }
  }

  private fun activityFor(lead: UUID) = mapOf("type" to "CALL", "title" to "Call", "leadId" to lead.toString())

  /**
   * Converting locks the lead, then the workspace; a create with a key locks the workspace, then its foreign key
   * touches the lead. This holds the lead lock and shows the create does not wait for it, so there is no cycle.
   */
  @Test
  fun `TC-06 an activity with a key does not wait for a locked lead`() {
    val token = workspaces.newUser().token
    val ws = workspaces.createId(token, "Studio")
    val lead = leads.createId(token, ws, "Lan")
    val pool = Executors.newSingleThreadExecutor()
    try {
      transaction.executeWithoutResult {
        leadStore.findForUpdate(ws, lead)
        val create = pool.submit(Callable { api.post(token, ws, "activities", activityFor(lead), "locked-lead") })
        assertEquals(201, create.get(10, TimeUnit.SECONDS).status)
      }
    } finally {
      pool.shutdownNow()
    }
  }

  @Test
  fun `TC-06 an activity with a key and the conversion of its lead both succeed`() {
    val token = workspaces.newUser().token
    val ws = workspaces.createId(token, "Studio")
    repeat(10) { round ->
      val lead = leads.createId(token, ws, "Lead $round")
      val statuses =
        together(
          { api.post(token, ws, "activities", activityFor(lead), "round-$round").status },
          {
            leads
              .convert(token, ws, lead)
              .andReturn()
              .response.status
          },
        )
      assertEquals(listOf(201, 200), statuses)
    }
  }
}
