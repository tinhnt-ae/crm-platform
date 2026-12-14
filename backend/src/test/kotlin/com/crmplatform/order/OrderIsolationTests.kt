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

  @Test
  fun `TC-14 a non-member gets 404 on every endpoint of a foreign workspace and nothing leaks`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val order = api.createId(alice.token, aliceWs, aliceCustomer)
    val body = mapOf<String, Any?>("customerId" to aliceCustomer.toString(), "items" to listOf(item()))

    api.list(bob.token, aliceWs).andExpect(status().isNotFound)
    api.summary(bob.token, aliceWs).andExpect(status().isNotFound)
    api.get(bob.token, aliceWs, order).andExpect(status().isNotFound)
    api.create(bob.token, aliceWs, body).andExpect(status().isNotFound)
    api.update(bob.token, aliceWs, order, body).andExpect(status().isNotFound)
    api.status(bob.token, aliceWs, order, "PAID").andExpect(status().isNotFound)
    api.archive(bob.token, aliceWs, order).andExpect(status().isNotFound)
    api.list(null, aliceWs).andExpect(status().isUnauthorized)

    // Nothing above changed Alice's order.
    api
      .get(alice.token, aliceWs, order)
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.status").value("DRAFT"))
    api.list(alice.token, aliceWs).andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `TC-14 a member of two workspaces cannot cross over, and roles do not carry between them`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    workspaces.join(alice, aliceWs, bob, "VIEWER")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")
    val aliceOrder = api.createId(alice.token, aliceWs, aliceCustomer)
    val bobOrder = api.createId(bob.token, bobWs, bobCustomer)

    // Bob owns his workspace and is only a Viewer in Alice's: he reads there but cannot write.
    api.get(bob.token, aliceWs, aliceOrder).andExpect(status().isOk)
    api.status(bob.token, aliceWs, aliceOrder, "PAID").andExpect(status().isForbidden)
    api.archive(bob.token, aliceWs, aliceOrder).andExpect(status().isForbidden)
    api.status(bob.token, bobWs, bobOrder, "PAID").andExpect(status().isOk)

    // An id is only valid in the workspace that owns it, even for a member of both.
    api.get(bob.token, bobWs, aliceOrder).andExpect(status().isNotFound)
    api.get(bob.token, aliceWs, bobOrder).andExpect(status().isNotFound)
    api.status(bob.token, bobWs, aliceOrder, "PAID").andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, aliceOrder).andExpect(status().isNotFound)
    api
      .create(bob.token, bobWs, mapOf("customerId" to aliceCustomer.toString(), "items" to listOf(item())))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("customer_not_found"))

    api.get(alice.token, aliceWs, aliceOrder).andExpect(jsonPath("$.status").value("DRAFT"))
  }

  @Test
  fun `TC-14 order numbers and the one-order-per-deal rule are scoped to the workspace`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")
    val aliceDeal = deals.createId(alice.token, aliceWs, "A-deal", aliceCustomer)
    val bobDeal = deals.createId(bob.token, bobWs, "B-deal", bobCustomer)
    deals.stage(alice.token, aliceWs, aliceDeal, "WON").andExpect(status().isOk)
    deals.stage(bob.token, bobWs, bobDeal, "WON").andExpect(status().isOk)

    // Same position in each workspace's sequence; a live order in one does not block a deal in the other.
    val first = api.createId(alice.token, aliceWs, null, "dealId" to aliceDeal.toString())
    val second = api.createId(bob.token, bobWs, null, "dealId" to bobDeal.toString())
    api.get(alice.token, aliceWs, first).andExpect(jsonPath("$.number").value(1001))
    api.get(bob.token, bobWs, second).andExpect(jsonPath("$.number").value(1001))

    // The deal of another workspace stays unreachable even after it has an order.
    api
      .create(bob.token, bobWs, mapOf("dealId" to aliceDeal.toString(), "items" to listOf(item())))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("deal_not_found"))
    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1))
  }
}
