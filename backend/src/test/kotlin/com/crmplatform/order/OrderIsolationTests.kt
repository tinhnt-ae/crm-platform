package com.crmplatform.order

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.deal.DealClient
import com.crmplatform.order.OrderClient.Companion.item
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status

/** Workspace isolation for orders (TC-14). */
@IntegrationTest
@AutoConfigureMockMvc
class OrderIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val deals = DealClient(mvc)
  private val api = OrderClient(mvc)

  @Test
  fun `TC-14 an order from another workspace is never read, changed, archived, counted or numbered together`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")
    val secret = api.createId(alice.token, aliceWs, aliceCustomer)
    api.createId(bob.token, bobWs, bobCustomer)
    val hijack = mapOf<String, Any?>("customerId" to bobCustomer.toString(), "items" to listOf(item()))

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, hijack).andExpect(status().isNotFound)
    api.status(bob.token, bobWs, secret, "PAID").andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.get(bob.token, aliceWs, secret).andExpect(status().isNotFound)

    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.counts.all").value(1))
    api.list(bob.token, bobWs, "?customerId=$aliceCustomer").andExpect(jsonPath("$.total").value(0))
    api.summary(bob.token, bobWs).andExpect(jsonPath("$.awaitingPayment").value(10.0))
    api.list(bob.token, bobWs).andExpect(jsonPath("$.items[0].number").value(1001))
    api
      .get(alice.token, aliceWs, secret)
      .andExpect(jsonPath("$.status").value("DRAFT"))
      .andExpect(jsonPath("$.number").value(1001))
  }

  @Test
  fun `TC-14 a customer or deal of another workspace is refused`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")
    val aliceDeal = deals.createId(alice.token, aliceWs, "A-deal", aliceCustomer)
    deals.stage(alice.token, aliceWs, aliceDeal, "WON").andExpect(status().isOk)
    val mine = api.createId(bob.token, bobWs, bobCustomer)

    api
      .create(bob.token, bobWs, mapOf("customerId" to aliceCustomer.toString(), "items" to listOf(item())))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("customer_not_found"))
    api
      .create(bob.token, bobWs, mapOf("dealId" to aliceDeal.toString(), "items" to listOf(item())))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("deal_not_found"))
    api
      .update(bob.token, bobWs, mine, mapOf("customerId" to aliceCustomer.toString(), "items" to listOf(item())))
      .andExpect(status().isNotFound)
    api.list(alice.token, aliceWs).andExpect(jsonPath("$.total").value(0))
  }
}
