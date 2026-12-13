package com.crmplatform.workspace

import com.crmplatform.IntegrationTest
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.infrastructure.WorkspaceMemberEntity
import com.crmplatform.workspace.infrastructure.WorkspaceMemberRepository
import com.crmplatform.workspace.infrastructure.WorkspaceRepository
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.Instant
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

@IntegrationTest
@AutoConfigureMockMvc
class WorkspaceApiTests(
  @Autowired mvc: MockMvc,
  @Autowired private val members: WorkspaceMemberRepository,
  @Autowired private val workspaces: WorkspaceRepository,
  @Autowired private val jdbc: JdbcTemplate,
  @Autowired private val jwtEncoder: JwtEncoder,
) {
  private val api = WorkspaceClient(mvc)

  private fun addMember(
    workspaceId: UUID,
    user: TestUser,
    role: Role,
  ) {
    members.saveAndFlush(WorkspaceMemberEntity(UUID.randomUUID(), workspaceId, user.id, role))
  }

  private fun nameOf(id: UUID) = workspaces.findById(id).get().name

  private val validationFailed = jsonPath("$.error").value("validation_failed")

  @Test
  fun `TC-01 create trims the name and makes the caller the only Owner`() {
    val user = api.newUser()
    val result =
      api
        .create(user.token, "  Acme  ")
        .andExpect(status().isCreated)
        .andExpect(jsonPath("$.name").value("Acme"))
        .andExpect(jsonPath("$.role").value("OWNER"))
        .andReturn()
    val id = UUID.fromString(api.json.readTree(result.response.contentAsString)["id"].asString())
    val rows = members.findAll().filter { it.workspaceId == id }
    assertEquals(1, rows.size)
    assertEquals(user.id, rows.single().userId)
    assertEquals(Role.OWNER, rows.single().role)
    assertEquals("Acme", nameOf(id))
  }

  @Test
  fun `TC-02 list returns only the callers memberships with their role`() {
    val a = api.newUser()
    val b = api.newUser()
    val w1 = api.createId(a.token, "W1")
    val w2 = api.createId(b.token, "W2")
    api.createId(b.token, "W3-other")
    addMember(w2, a, Role.VIEWER)
    val body =
      api
        .list(a.token)
        .andExpect(status().isOk)
        .andReturn()
        .response.contentAsString
    val items = api.json.readTree(body)
    assertEquals(2, items.size())
    val byId = items.associate { it["id"].asString() to it["role"].asString() }
    assertEquals("OWNER", byId[w1.toString()])
    assertEquals("VIEWER", byId[w2.toString()])
    api.list(api.newUser().token).andExpect(status().isOk).andExpect(jsonPath("$.length()").value(0))
  }

  @Test
  fun `TC-03 every role can view the workspace and sees its own role`() {
    val owner = api.newUser()
    val id = api.createId(owner.token, "Shared")
    for (role in Role.entries.filter { it != Role.OWNER }) {
      val user = api.newUser()
      addMember(id, user, role)
      api
        .get(user.token, id.toString())
        .andExpect(status().isOk)
        .andExpect(jsonPath("$.role").value(role.name))
        .andExpect(jsonPath("$.name").value("Shared"))
    }
    api.get(owner.token, id.toString()).andExpect(status().isOk).andExpect(jsonPath("$.role").value("OWNER"))
  }

  @Test
  fun `TC-04 Owner and Admin can rename and the new name is returned and stored`() {
    val owner = api.newUser()
    val admin = api.newUser()
    val id = api.createId(owner.token, "Old")
    addMember(id, admin, Role.ADMIN)
    api.rename(owner.token, id.toString(), " New ").andExpect(status().isOk).andExpect(jsonPath("$.name").value("New"))
    api.rename(admin.token, id.toString(), "Newer").andExpect(status().isOk)
    api.get(owner.token, id.toString()).andExpect(jsonPath("$.name").value("Newer"))
    assertEquals("Newer", nameOf(id))
  }

  @Test
  fun `TC-05 Sales Support and Viewer cannot rename but can still view`() {
    val owner = api.newUser()
    val id = api.createId(owner.token, "Fixed")
    for (role in listOf(Role.SALES, Role.SUPPORT, Role.VIEWER)) {
      val user = api.newUser()
      addMember(id, user, role)
      api
        .rename(user.token, id.toString(), "Hacked")
        .andExpect(status().isForbidden)
        .andExpect(jsonPath("$.error").value("forbidden"))
      api.get(user.token, id.toString()).andExpect(status().isOk)
    }
    assertEquals("Fixed", nameOf(id))
  }

  @Test
  fun `TC-06 non-member and unknown id get identical 404 responses and nothing changes`() {
    val owner = api.newUser()
    val outsider = api.newUser()
    val id = api.createId(owner.token, "Private")
    val unknown = UUID.randomUUID().toString()

    fun body(r: org.springframework.test.web.servlet.ResultActions) =
      r
        .andExpect(status().isNotFound)
        .andReturn()
        .response.contentAsString
    val existing = body(api.get(outsider.token, id.toString()))
    assertEquals(existing, body(api.get(outsider.token, unknown)))
    assertEquals(existing, body(api.rename(outsider.token, id.toString(), "Mine")))
    assertEquals(existing, body(api.rename(outsider.token, unknown, "Mine")))
    assertTrue(!existing.contains("Private"))
    assertEquals("Private", nameOf(id))
  }

  @Test
  fun `TC-07 every endpoint rejects missing, garbage, tampered and expired tokens with 401`() {
    val user = api.newUser()
    val id = api.createId(user.token, "Auth").toString()
    val tampered = user.token.dropLast(3) + if (user.token.endsWith("AAA")) "BBB" else "AAA"
    val now = Instant.now()
    val expired =
      jwtEncoder
        .encode(
          JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(),
            JwtClaimsSet
              .builder()
              .issuer("crm-platform")
              .subject(user.id.toString())
              .issuedAt(now.minusSeconds(7200))
              .expiresAt(now.minusSeconds(3600))
              .build(),
          ),
        ).tokenValue
    for (token in listOf(null, "garbage", tampered, expired)) {
      api.create(token, "X").andExpect(status().isUnauthorized)
      api.list(token).andExpect(status().isUnauthorized)
      api.get(token, id).andExpect(status().isUnauthorized)
      api.rename(token, id, "X").andExpect(status().isUnauthorized)
    }
  }

  @Test
  fun `TC-07 malformed id is 400 with the project error shape after authentication`() {
    val user = api.newUser()
    api.get(user.token, "not-a-uuid").andExpect(status().isBadRequest).andExpect(validationFailed)
    api.rename(user.token, "not-a-uuid", "X").andExpect(status().isBadRequest).andExpect(validationFailed)
    api.get(null, "not-a-uuid").andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-08 name boundaries on create and rename`() {
    val user = api.newUser()
    val id = api.createId(user.token, "Start")
    val accepted = listOf("a", "x".repeat(100), " " + "y".repeat(100) + " ", "two  spaces")
    val rejected = listOf("", "   ", "z".repeat(101))
    for (name in accepted) {
      api.create(user.token, name).andExpect(status().isCreated)
      api.rename(user.token, id.toString(), name).andExpect(status().isOk)
    }
    assertEquals("two  spaces", nameOf(id))
    for (name in rejected) {
      api.create(user.token, name).andExpect(status().isBadRequest).andExpect(validationFailed)
      api.rename(user.token, id.toString(), name).andExpect(status().isBadRequest)
    }
    api.create(user.token, null).andExpect(status().isBadRequest)
    api.rename(user.token, id.toString(), null).andExpect(status().isBadRequest)
    assertEquals("two  spaces", nameOf(id))
  }

  @Test
  fun `TC-08 duplicate names are allowed`() {
    val user = api.newUser()
    api.createId(user.token, "Same")
    api.createId(user.token, "Same")
    api.list(user.token).andExpect(jsonPath("$.length()").value(2))
  }

  @Test
  fun `TC-09 a failure after the workspace insert rolls back both rows`() {
    val user = api.newUser()
    val name = "Rollback-${UUID.randomUUID()}"
    jdbc.execute(
      "CREATE FUNCTION fail_member_insert() RETURNS trigger AS \$\$ " +
        "BEGIN RAISE EXCEPTION 'injected'; END \$\$ LANGUAGE plpgsql",
    )
    jdbc.execute(
      "CREATE TRIGGER fail_member_insert BEFORE INSERT ON workspace_members " +
        "FOR EACH ROW EXECUTE FUNCTION fail_member_insert()",
    )
    try {
      api
        .create(user.token, name)
        .andExpect(status().isInternalServerError)
        .andExpect(jsonPath("$.error").value("internal_error"))
        .andExpect(jsonPath("$.message").value("Unexpected error"))
    } finally {
      jdbc.execute("DROP TRIGGER fail_member_insert ON workspace_members")
      jdbc.execute("DROP FUNCTION fail_member_insert()")
    }
    assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM workspaces WHERE name = ?", Int::class.java, name))
    assertEquals(0, members.findAll().count { it.userId == user.id })
  }

  @Test
  fun `TC-11 concurrent renames both succeed and one name wins`() {
    val a = api.newUser()
    val b = api.newUser()
    val id = api.createId(a.token, "Start")
    addMember(id, b, Role.OWNER)
    val pool = Executors.newFixedThreadPool(2)
    try {
      val results =
        pool
          .invokeAll(
            listOf(
              Callable {
                api
                  .rename(a.token, id.toString(), "From-A")
                  .andReturn()
                  .response.status
              },
              Callable {
                api
                  .rename(b.token, id.toString(), "From-B")
                  .andReturn()
                  .response.status
              },
            ),
          ).map { it.get() }
      assertEquals(listOf(200, 200), results)
    } finally {
      pool.shutdown()
    }
    assertTrue(nameOf(id) in setOf("From-A", "From-B"))
  }

  @Test
  fun `TC-12 a role changed in the database applies on the next request`() {
    val owner = api.newUser()
    val id = api.createId(owner.token, "Live")
    api.rename(owner.token, id.toString(), "Live-1").andExpect(status().isOk)
    jdbc.update("UPDATE workspace_members SET role = 'VIEWER' WHERE workspace_id = ? AND user_id = ?", id, owner.id)
    api.rename(owner.token, id.toString(), "Live-2").andExpect(status().isForbidden)
    jdbc.update("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?", id, owner.id)
    api.get(owner.token, id.toString()).andExpect(status().isNotFound)
  }

  @Test
  fun `AC-12 constraints reject duplicate membership and invalid roles`() {
    val user = api.newUser()
    val id = api.createId(user.token, "Constraints")
    assertFailsWith<org.springframework.dao.DataIntegrityViolationException> {
      jdbc.update(
        "INSERT INTO workspace_members (id, workspace_id, user_id, role) VALUES (?, ?, ?, 'ADMIN')",
        UUID.randomUUID(),
        id,
        user.id,
      )
    }
    val other = api.newUser()
    assertFailsWith<org.springframework.dao.DataIntegrityViolationException> {
      jdbc.update(
        "INSERT INTO workspace_members (id, workspace_id, user_id, role) VALUES (?, ?, ?, 'GOD')",
        UUID.randomUUID(),
        id,
        other.id,
      )
    }
  }
}
