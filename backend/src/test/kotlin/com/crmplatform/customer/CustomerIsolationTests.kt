package com.crmplatform.customer

import com.crmplatform.IntegrationTest
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals

/** Workspace isolation for customers (TC-04, TC-05). */
@IntegrationTest
@AutoConfigureMockMvc
class CustomerIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val api = CustomerClient(mvc)

  @Test
  fun `TC-04 a customer id from another workspace is never read or changed through your own workspace`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val secret = api.createId(alice.token, aliceWs, "Alice-secret")
    api.createId(bob.token, bobWs, "Bob-own")

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, mapOf("name" to "Hijacked")).andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)

    val bobList =
      api
        .list(bob.token, bobWs)
        .andExpect(jsonPath("$.total").value(1))
        .andReturn()
        .response.contentAsString
    assertEquals(false, bobList.contains("Alice-secret"))

    api
      .get(alice.token, aliceWs, secret)
      .andExpect(jsonPath("$.name").value("Alice-secret"))
      .andExpect(jsonPath("$.status").value("ACTIVE"))
  }

  @Test
  fun `TC-05 a non-member and an unknown workspace get the same 404 on every endpoint`() {
    val alice = workspaces.newUser()
    val mallory = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val customer = api.createId(alice.token, aliceWs, "Alice-secret")
    val unknown = UUID.randomUUID()
    val body = mapOf("name" to "X")

    fun bodies(workspace: UUID): List<String> =
      listOf(
        api.list(mallory.token, workspace),
        api.get(mallory.token, workspace, customer),
        api.create(mallory.token, workspace, body),
        api.update(mallory.token, workspace, customer, body),
        api.archive(mallory.token, workspace, customer),
      ).map {
        it
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      }

    assertEquals(bodies(unknown), bodies(aliceWs))
    api.get(alice.token, aliceWs, customer).andExpect(jsonPath("$.name").value("Alice-secret"))
  }
}
