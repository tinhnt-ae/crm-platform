package com.crmplatform.workspace.domain

/** What the caller may do with one member row. Computed here so the UI never duplicates the rules. */
data class MemberPermissions(
  val canChangeRole: Boolean,
  val canRemove: Boolean,
  val assignableRoles: List<Role>,
)

/**
 * Who may grant, change and remove which roles. Pure: no I/O, so the whole matrix is unit-tested.
 * Owner manages everyone. Admin manages Sales, Support and Viewer only. Everyone else manages nobody
 * but may always leave. The last-Owner rule is a state check and lives in [MemberService].
 */
object MemberPolicy {
  private val adminCanAssign = listOf(Role.SALES, Role.SUPPORT, Role.VIEWER)

  /** The roles [actor] may give to someone. */
  fun assignable(actor: Role): List<Role> =
    when (actor) {
      Role.OWNER -> Role.entries
      Role.ADMIN -> adminCanAssign
      else -> emptyList()
    }

  /** Whether [actor] may change or remove a member who currently holds [target]. */
  fun canManage(
    actor: Role,
    target: Role,
  ): Boolean = target in assignable(actor)

  fun permissions(
    actor: Role,
    target: Role,
    isSelf: Boolean,
  ): MemberPermissions {
    val manage = canManage(actor, target)
    return MemberPermissions(manage, manage || isSelf, if (manage) assignable(actor) else emptyList())
  }
}
