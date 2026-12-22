package com.crmplatform.workspace

import com.crmplatform.IntegrationTest
import com.crmplatform.audit.AuditClient
import com.crmplatform.customer.CustomerClient
import com.crmplatform.deal.DealClient
import com.crmplatform.order.OrderClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** Integration API keys: management, authentication, refused routes, roles and audit. */
@IntegrationTest
@AutoConfigureMockMvc
class ApiKeyApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val deals = DealClient(mvc)
  private val audit = AuditClient(mvc)
  private val keys = ApiKeyClient(mvc)

  private fun ws(id: UUID) = "/api/workspaces/$id"

  @Test
  fun `create returns the secret once and list never returns it`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")

    val created =
      keys
        .create(owner.token, wsId, mapOf("name" to " Paper Piece ", "role" to "SALES"))
        .andExpect(status().isCreated)
        .andExpect(jsonPath("$.name").value("Paper Piece"))
        .andExpect(jsonPath("$.role").value("SALES"))
        .andExpect(jsonPath("$.createdAt").exists())
    val node = keys.read(created)
    val secret = node["key"].asString()
    assertTrue(secret.startsWith("crm_"))
    assertTrue(secret.startsWith(node["prefix"].asString()))
    assertEquals(12, node["prefix"].asString().length)

    val listed = keys.list(owner.token, wsId).andExpect(status().isOk).andExpect(jsonPath("$.length()").value(1))
    val raw = listed.andReturn().response.contentAsString
    assertFalse(raw.contains(secret), "list leaked the secret")
    assertFalse(raw.contains(secret.substring(12)), "list leaked part of the secret")
    val item = keys.read(listed)[0]
    val fields = setOf("id", "name", "role", "prefix", "createdAt", "lastUsedAt", "revokedAt")
    assertEquals(fields, item.propertyNames().toSet())
    assertTrue(item["revokedAt"].isNull)
  }

  @Test
  fun `create validates name and role after authorization`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    keys.create(owner.token, wsId, mapOf("name" to " ", "role" to "SALES")).andExpect(status().isBadRequest)
    keys.create(owner.token, wsId, mapOf("name" to "x".repeat(101), "role" to "SALES")).andExpect(status().isBadRequest)
    for (role in listOf("OWNER", "ADMIN", "BOSS", null)) {
      keys.create(owner.token, wsId, mapOf("name" to "k", "role" to role)).andExpect(status().isBadRequest)
    }
    for (role in listOf("SALES", "SUPPORT", "VIEWER")) {
      keys.create(owner.token, wsId, mapOf("name" to "k", "role" to role)).andExpect(status().isCreated)
    }
  }

  @Test
  fun `only Owner and Admin manage keys`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val admin = workspaces.newUser().also { workspaces.join(owner, wsId, it, "ADMIN") }
    val key = keys.issue(admin.token, wsId)
    keys.list(admin.token, wsId).andExpect(status().isOk)

    for (role in listOf("SALES", "SUPPORT", "VIEWER")) {
      val member = workspaces.newUser().also { workspaces.join(owner, wsId, it, role) }
      keys.list(member.token, wsId).andExpect(status().isForbidden)
      keys.create(member.token, wsId, mapOf("name" to "k", "role" to "VIEWER")).andExpect(status().isForbidden)
      keys.revoke(member.token, wsId, key.id).andExpect(status().isForbidden)
    }
    val outsider = workspaces.newUser()
    keys.list(outsider.token, wsId).andExpect(status().isNotFound)
    keys.create(outsider.token, wsId, mapOf("name" to "k", "role" to "VIEWER")).andExpect(status().isNotFound)
    keys.revoke(outsider.token, wsId, key.id).andExpect(status().isNotFound)
    keys.list(null, wsId).andExpect(status().isUnauthorized)

    keys.revoke(owner.token, wsId, key.id).andExpect(status().isNoContent)
    keys.revoke(owner.token, wsId, key.id).andExpect(status().isNoContent)
    keys.revoke(owner.token, wsId, UUID.randomUUID()).andExpect(status().isNotFound)
  }

  @Test
  fun `a Sales key does what the studio needs`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val key = keys.issue(owner.token, wsId).secret

    keys.call(key, "GET", ws(wsId)).andExpect(status().isOk).andExpect(jsonPath("$.role").value("SALES"))
    val customer =
      keys
        .read(
          keys
            .call(key, "POST", "${ws(wsId)}/customers", mapOf("name" to "Mai Tran", "email" to "mai@example.com"))
            .andExpect(status().isCreated),
        )["id"]
        .asString()
    keys.call(key, "GET", "${ws(wsId)}/customers/$customer").andExpect(status().isOk)
    keys.call(key, "GET", "${ws(wsId)}/customers?q=MAI@").andExpect(jsonPath("$.total").value(1))

    val orderBody = mapOf("customerId" to customer, "items" to listOf(OrderClient.item("Portrait A4")))
    val order =
      keys.read(keys.call(key, "POST", "${ws(wsId)}/orders", orderBody).andExpect(status().isCreated))["id"].asString()
    keys.call(key, "GET", "${ws(wsId)}/orders/$order").andExpect(status().isOk)
    val update = mapOf("customerId" to customer, "items" to listOf(OrderClient.item("Portrait A3", 2)))
    keys.call(key, "PUT", "${ws(wsId)}/orders/$order", update).andExpect(status().isOk)
    keys.call(key, "POST", "${ws(wsId)}/orders/$order/status", mapOf("status" to "PAID")).andExpect(status().isOk)

    val activity =
      mapOf("type" to "CALL", "title" to "Check in", "customerId" to customer, "dueAt" to "2030-01-01T09:00:00Z")
    keys.call(key, "POST", "${ws(wsId)}/activities", activity).andExpect(status().isCreated)

    val ticket =
      keys
        .read(
          keys
            .call(key, "POST", "${ws(wsId)}/tickets", mapOf("subject" to "Frame broken", "customerId" to customer))
            .andExpect(status().isCreated),
        )["id"]
        .asString()
    keys.call(key, "GET", "${ws(wsId)}/tickets/$ticket").andExpect(status().isOk)
    keys
      .call(key, "POST", "${ws(wsId)}/tickets/$ticket/messages", mapOf("body" to "Sending a new one"))
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.authorId").isEmpty)
  }

  @Test
  fun `a key moves a deal stage without an author`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val customer = customers.createId(owner.token, wsId, "C")
    val deal = deals.createId(owner.token, wsId, "D", customer)
    val key = keys.issue(owner.token, wsId).secret
    keys.call(key, "POST", "${ws(wsId)}/deals/$deal/stage", mapOf("stage" to "WON")).andExpect(status().isOk)
    deals.history(owner.token, wsId, deal).andExpect(status().isOk)
  }

  @Test
  fun `a bad, malformed or revoked key gets 401 and JWT keeps working`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val key = keys.issue(owner.token, wsId)

    keys.call("crm_not-a-real-key", "GET", ws(wsId)).andExpect(status().isUnauthorized)
    keys.call("garbage", "GET", ws(wsId)).andExpect(status().isUnauthorized)
    keys.call("", "GET", ws(wsId)).andExpect(status().isUnauthorized)
    keys.call(key.secret + "x", "GET", ws(wsId)).andExpect(status().isUnauthorized)
    keys.call(key.secret, "GET", ws(wsId)).andExpect(status().isOk)

    keys.revoke(owner.token, wsId, key.id).andExpect(status().isNoContent)
    keys
      .call(key.secret, "GET", "${ws(wsId)}/customers")
      .andExpect(status().isUnauthorized)
      .andExpect(jsonPath("$.error").value("invalid_api_key"))
    assertNotNull(keys.read(keys.list(owner.token, wsId))[0]["revokedAt"].asString())

    workspaces.get(owner.token, wsId.toString()).andExpect(status().isOk)
  }

  @Test
  fun `keys are refused outside workspace data routes`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val key = keys.issue(owner.token, wsId).secret
    val refused =
      listOf(
        "GET" to "/api/me",
        "GET" to "/api/workspaces",
        "POST" to "/api/workspaces",
        "POST" to "/api/auth/refresh",
        "GET" to "${ws(wsId)}/members",
        "POST" to "${ws(wsId)}/members",
        "GET" to "${ws(wsId)}/api-keys",
        "POST" to "${ws(wsId)}/api-keys",
        "DELETE" to "${ws(wsId)}/api-keys/${UUID.randomUUID()}",
        "GET" to "${ws(wsId)}/audit-logs",
        "GET" to "${ws(wsId)}/billing",
        "PUT" to ws(wsId),
      )
    for ((method, path) in refused) {
      keys
        .call(key, method, path, if (method == "GET") null else emptyMap<String, String>())
        .andExpect(status().isUnauthorized)
        .andExpect(jsonPath("$.error").value("api_key_not_allowed"))
    }
    keys
      .call(key, "GET", ws(wsId), bearerToken = owner.token)
      .andExpect(status().isUnauthorized)
      .andExpect(jsonPath("$.error").value("ambiguous_credentials"))
  }

  @Test
  fun `the key's role applies`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val customer = customers.createId(owner.token, wsId, "C")
    val viewer = keys.issue(owner.token, wsId, "VIEWER").secret
    val support = keys.issue(owner.token, wsId, "SUPPORT").secret

    keys.call(viewer, "GET", "${ws(wsId)}/customers").andExpect(status().isOk)
    keys.call(viewer, "POST", "${ws(wsId)}/customers", mapOf("name" to "X")).andExpect(status().isForbidden)
    keys
      .call(viewer, "POST", "${ws(wsId)}/tickets", mapOf("subject" to "S", "customerId" to customer.toString()))
      .andExpect(status().isForbidden)
    val orderBody = mapOf("customerId" to customer.toString(), "items" to listOf(OrderClient.item()))
    keys.call(support, "POST", "${ws(wsId)}/orders", orderBody).andExpect(status().isForbidden)
    keys
      .call(support, "POST", "${ws(wsId)}/tickets", mapOf("subject" to "S", "customerId" to customer.toString()))
      .andExpect(status().isCreated)
  }

  @Test
  fun `audit entries made with a key name the key and record key management`() {
    val owner = workspaces.newUser()
    val wsId = workspaces.createId(owner.token, "Studio")
    val key = keys.issue(owner.token, wsId, name = "Paper Piece")
    keys.call(key.secret, "POST", "${ws(wsId)}/customers", mapOf("name" to "Mai")).andExpect(status().isCreated)

    val entries = audit.items(owner.token, wsId)
    val byKey = entries.first { it["entityType"].asString() == "CUSTOMER" }
    assertEquals("API_KEY", byKey["actorType"].asString())
    assertEquals(key.id.toString(), byKey["actorUserId"].asString())
    assertEquals("Paper Piece", byKey["actorApiKeyName"].asString())
    assertTrue(byKey["actorEmail"].isNull)
    val created = entries.first { it["action"].asString() == "API_KEY_CREATED" }
    assertEquals("USER", created["actorType"].asString())
    assertEquals(owner.email, created["actorEmail"].asString())
    assertEquals(key.id.toString(), created["entityId"].asString())

    keys.revoke(owner.token, wsId, key.id).andExpect(status().isNoContent)
    val after = audit.items(owner.token, wsId)
    assertEquals("API_KEY_REVOKED", after[0]["action"].asString())
    // A revoked key is still named on what it did.
    assertEquals("Paper Piece", after.first { it["entityType"].asString() == "CUSTOMER" }["actorApiKeyName"].asString())
  }
}
