package com.crmplatform.workspace

import com.crmplatform.IntegrationTest
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceNotFoundException
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse

/** AC-11: workspace isolation. One user can never read or change another user's workspace. */
@IntegrationTest
@AutoConfigureMockMvc
class WorkspaceIsolationTests(
  @Autowired mvc: MockMvc,
  @Autowired private val access: WorkspaceAccess,
) {
  private val api = WorkspaceClient(mvc)

  @Test
  fun `a second user cannot see, read or change the first users workspaces`() {
    val alice = api.newUser()
    val bob = api.newUser()
    val secret = api.createId(alice.token, "Alice-secret-name")
    api.createId(bob.token, "Bob-own")

    val bobList =
      api
        .list(bob.token)
        .andExpect(status().isOk)
        .andReturn()
        .response.contentAsString
    assertFalse(bobList.contains("Alice-secret-name"))
    assertFalse(bobList.contains(secret.toString()))
    assertEquals(1, api.json.readTree(bobList).size())

    api.get(bob.token, secret.toString()).andExpect(status().isNotFound)
    api.rename(bob.token, secret.toString(), "Taken").andExpect(status().isNotFound)
    api.get(alice.token, secret.toString()).andExpect(status().isOk)
  }

  @Test
  fun `the reusable check refuses another users workspace`() {
    val alice = api.newUser()
    val bob = api.newUser()
    val aliceWorkspace = api.createId(alice.token, "Alice")
    assertFailsWith<WorkspaceNotFoundException> { access.require(aliceWorkspace, bob.id) }
    assertEquals("Alice", access.require(aliceWorkspace, alice.id).name)
  }
}
