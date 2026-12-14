package com.crmplatform.order

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Concurrent creates, and a status change racing an archive (TC-16). */
@IntegrationTest
@AutoConfigureMockMvc
class OrderConcurrencyTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val api = OrderClient(mvc)

  @Test
  fun `TC-16 concurrent creates in one workspace get distinct, gapless numbers`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Initech")
    val pool = Executors.newFixedThreadPool(8)
    try {
      val body = mapOf("customerId" to customer.toString(), "items" to listOf(OrderClient.item()))
      val calls = List(8) { Callable { api.create(owner.token, ws, body).andReturn().response } }
      val responses = pool.invokeAll(calls).map { it.get() }

      assertEquals(List(8) { 201 }, responses.map { it.status })
      val numbers = responses.map { api.json.readTree(it.contentAsString)["number"].asInt() }.sorted()
      assertEquals((1001..1008).toList(), numbers)
    } finally {
      pool.shutdown()
    }
  }

  @Test
  fun `TC-16 a status change racing an archive leaves one consistent outcome`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Initech")
    repeat(5) {
      val id = api.createId(owner.token, ws, customer)
      val pool = Executors.newFixedThreadPool(2)
      try {
        val pay =
          Callable {
            api
              .status(owner.token, ws, id, "PAID")
              .andReturn()
              .response.status
          }
        val archive =
          Callable {
            api
              .archive(owner.token, ws, id)
              .andReturn()
              .response.status
          }
        val (paid, archived) = pool.invokeAll(listOf(pay, archive)).map { it.get() }

        assertTrue(
          (paid == 200 && archived == 409) || (paid == 404 && archived == 204),
          "unexpected outcome: pay=$paid archive=$archived",
        )
      } finally {
        pool.shutdown()
      }
    }
  }
}
