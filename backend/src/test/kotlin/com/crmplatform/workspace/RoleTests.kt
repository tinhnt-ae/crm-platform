package com.crmplatform.workspace

import com.crmplatform.workspace.domain.Role
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals

/** AC-09: role order Owner > Admin > Sales = Support > Viewer. */
class RoleTests {
  private val expectedAtLeast =
    mapOf(
      Role.OWNER to setOf(Role.OWNER, Role.ADMIN, Role.SALES, Role.SUPPORT, Role.VIEWER),
      Role.ADMIN to setOf(Role.ADMIN, Role.SALES, Role.SUPPORT, Role.VIEWER),
      Role.SALES to setOf(Role.SALES, Role.SUPPORT, Role.VIEWER),
      Role.SUPPORT to setOf(Role.SALES, Role.SUPPORT, Role.VIEWER),
      Role.VIEWER to setOf(Role.VIEWER),
    )

  @Test
  fun `TC-AC09 full role by minimum matrix`() {
    for (role in Role.entries) {
      val satisfied = Role.entries.filter { role.satisfies(it) }.toSet()
      assertEquals(expectedAtLeast.getValue(role), satisfied, "role $role")
    }
  }
}
