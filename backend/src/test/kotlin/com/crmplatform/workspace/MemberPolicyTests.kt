package com.crmplatform.workspace

import com.crmplatform.workspace.domain.MemberPolicy
import com.crmplatform.workspace.domain.Role
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** AC-02, AC-03, AC-05, AC-06: the whole role matrix, without a database. */
class MemberPolicyTests {
  private val all = Role.entries
  private val staff = listOf(Role.SALES, Role.SUPPORT, Role.VIEWER)

  @Test
  fun `Owner may grant and manage every role`() {
    assertEquals(all, MemberPolicy.assignable(Role.OWNER))
    all.forEach { assertTrue(MemberPolicy.canManage(Role.OWNER, it)) }
  }

  @Test
  fun `Admin may grant and manage only Sales, Support and Viewer`() {
    assertEquals(staff, MemberPolicy.assignable(Role.ADMIN))
    staff.forEach { assertTrue(MemberPolicy.canManage(Role.ADMIN, it)) }
    assertFalse(MemberPolicy.canManage(Role.ADMIN, Role.ADMIN))
    assertFalse(MemberPolicy.canManage(Role.ADMIN, Role.OWNER))
  }

  @Test
  fun `Sales, Support and Viewer manage nobody`() {
    staff.forEach { actor ->
      assertEquals(emptyList(), MemberPolicy.assignable(actor))
      all.forEach { assertFalse(MemberPolicy.canManage(actor, it), "$actor must not manage $it") }
    }
  }

  @Test
  fun `leaving is always allowed on your own row, even when changing it is not`() {
    staff.forEach { actor ->
      val own = MemberPolicy.permissions(actor, actor, isSelf = true)
      assertTrue(own.canRemove)
      assertFalse(own.canChangeRole)
      assertEquals(emptyList(), own.assignableRoles)
    }
    val admin = MemberPolicy.permissions(Role.ADMIN, Role.ADMIN, isSelf = true)
    assertTrue(admin.canRemove)
    assertFalse(admin.canChangeRole)
  }

  @Test
  fun `permissions for another member follow the policy`() {
    val onOwner = MemberPolicy.permissions(Role.ADMIN, Role.OWNER, isSelf = false)
    assertFalse(onOwner.canChangeRole || onOwner.canRemove)
    assertEquals(emptyList(), onOwner.assignableRoles)
    val onSales = MemberPolicy.permissions(Role.ADMIN, Role.SALES, isSelf = false)
    assertTrue(onSales.canChangeRole && onSales.canRemove)
    assertEquals(staff, onSales.assignableRoles)
  }
}
