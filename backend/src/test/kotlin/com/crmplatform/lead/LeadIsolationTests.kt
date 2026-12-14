package com.crmplatform.lead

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

/** Workspace isolation for leads (TC-07, TC-12). */
@IntegrationTest
@AutoConfigureMockMvc
class LeadIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val api = LeadClient(mvc)

  @Test
  fun `TC-12 a lead from another workspace is never read, changed, archived, counted or owned`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val secret = api.createId(alice.token, aliceWs, "Alice-secret")
    api.createId(bob.token, bobWs, "Bob-own")
    val hijack = mapOf<String, String?>("name" to "Hijacked", "source" to "WEBSITE")

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, hijack).andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)

    val bobList =
      api
        .list(bob.token, bobWs)
        .andExpect(jsonPath("$.total").value(1))
        .andExpect(jsonPath("$.counts.all").value(1))
        .andReturn()
        .response.contentAsString
    assertEquals(false, bobList.contains("Alice-secret"))

    // Alice is not a member of Bob's workspace, so she cannot be made owner of Bob's lead.
    api
      .create(bob.token, bobWs, hijack + ("ownerId" to alice.id.toString()))
      .andExpect(status().isNotFound)
    api.get(alice.token, aliceWs, secret).andExpect(jsonPath("$.name").value("Alice-secret"))
  }

  @Test
  fun `TC-07 a non-member and an unknown workspace get the same 404 on every endpoint`() {
    val alice = workspaces.newUser()
    val mallory = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val lead = api.createId(alice.token, aliceWs, "Alice-secret")
    val unknown = UUID.randomUUID()
    val body = mapOf<String, String?>("name" to "X", "source" to "WEBSITE")

    fun bodies(workspace: UUID): List<String> =
      listOf(
        api.list(mallory.token, workspace),
        api.get(mallory.token, workspace, lead),
        api.create(mallory.token, workspace, body),
        api.update(mallory.token, workspace, lead, body),
        api.archive(mallory.token, workspace, lead),
      ).map {
        it
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      }

    assertEquals(bodies(unknown), bodies(aliceWs))
    api.get(alice.token, aliceWs, lead).andExpect(jsonPath("$.name").value("Alice-secret"))
  }
}
