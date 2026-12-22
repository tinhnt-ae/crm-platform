package com.crmplatform.workspace

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.order.OrderClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status

/** Workspace isolation for integration keys: a key acts in its own workspace only. */
@IntegrationTest
@AutoConfigureMockMvc
class ApiKeyIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val orders = OrderClient(mvc)
  private val keys = ApiKeyClient(mvc)

  @Test
  fun `a key used on another workspace gets 404 like a non-member`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val bobCustomer = customers.createId(bob.token, bobWs, "Bob's customer")
    val bobOrder = orders.createId(bob.token, bobWs, bobCustomer)
    val aliceKey = keys.issue(alice.token, aliceWs).secret
    val bobWsPath = "/api/workspaces/$bobWs"

    keys.call(aliceKey, "GET", bobWsPath).andExpect(status().isNotFound)
    keys.call(aliceKey, "GET", "$bobWsPath/customers").andExpect(status().isNotFound)
    keys.call(aliceKey, "GET", "$bobWsPath/customers/$bobCustomer").andExpect(status().isNotFound)
    keys.call(aliceKey, "POST", "$bobWsPath/customers", mapOf("name" to "Intruder")).andExpect(status().isNotFound)
    keys.call(aliceKey, "GET", "$bobWsPath/orders/$bobOrder").andExpect(status().isNotFound)
    keys
      .call(aliceKey, "POST", "$bobWsPath/orders/$bobOrder/status", mapOf("status" to "CANCELLED"))
      .andExpect(status().isNotFound)

    customers.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1))
    orders.get(bob.token, bobWs, bobOrder).andExpect(jsonPath("$.status").value("DRAFT"))
  }

  @Test
  fun `a key never reads another workspace's records through its own workspace`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val bobCustomer = customers.createId(bob.token, bobWs, "Same name")
    customers.createId(alice.token, aliceWs, "Same name")
    val aliceKey = keys.issue(alice.token, aliceWs).secret

    keys.call(aliceKey, "GET", "/api/workspaces/$aliceWs/customers/$bobCustomer").andExpect(status().isNotFound)
    keys.call(aliceKey, "GET", "/api/workspaces/$aliceWs/customers?q=same").andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `keys are listed and revoked only in their own workspace`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceKey = keys.issue(alice.token, aliceWs)
    keys.issue(bob.token, bobWs)

    keys.list(bob.token, bobWs).andExpect(jsonPath("$.length()").value(1))
    keys.revoke(bob.token, bobWs, aliceKey.id).andExpect(status().isNotFound)
    keys.call(aliceKey.secret, "GET", "/api/workspaces/$aliceWs").andExpect(status().isOk)
  }
}
