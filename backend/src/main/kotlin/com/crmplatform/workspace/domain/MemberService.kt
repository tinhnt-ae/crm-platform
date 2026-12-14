package com.crmplatform.workspace.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

const val EMAIL_MAX = 254
private val EMAIL_SHAPE = Regex("^[^@\\s]+@[^@\\s]+$")

data class MemberEntry(
  val userId: UUID,
  val email: String,
  val role: Role,
  val joinedAt: Instant,
  val permissions: MemberPermissions,
)

/**
 * Membership changes. Every mutation takes the workspace lock first and then reads the caller's role, so the
 * role it checks is the one that is still true when it writes, and the Owner count cannot be raced to zero.
 */
@Transactional
class MemberService(
  private val workspaces: WorkspaceStore,
  private val members: MemberStore,
  private val users: UserDirectory,
  private val access: WorkspaceAccess,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
  ): List<MemberEntry> {
    val me = access.require(workspaceId, actorId)
    val records = members.list(workspaceId)
    val emails = users.emailsOf(records.map { it.userId })
    return records.map { entry(it, emails[it.userId].orEmpty(), me.role, actorId) }
  }

  fun add(
    actorId: UUID,
    workspaceId: UUID,
    email: String?,
    role: Role?,
  ): MemberEntry {
    val me = lockedAccess(workspaceId, actorId, Role.ADMIN)
    val grant = requireRole(role)
    val key = normalizedEmail(email)
    requireAssignable(me.role, grant)
    val user = users.findActiveByEmail(key) ?: throw UserNotFoundException()
    if (members.find(workspaceId, user.id) != null) throw AlreadyMemberException()
    val added = members.add(workspaceId, user.id, grant)
    audit.record(workspaceId, actorId, AuditEntityType.MEMBER, user.id, AuditAction.MEMBER_ADDED, listOf("role"))
    return entry(added, user.email, me.role, actorId)
  }

  fun changeRole(
    actorId: UUID,
    workspaceId: UUID,
    targetId: UUID,
    role: Role?,
  ): MemberEntry {
    val me = lockedAccess(workspaceId, actorId, Role.ADMIN)
    val newRole = requireRole(role)
    val target = requireMember(workspaceId, targetId)
    requireManage(me.role, target.role)
    requireAssignable(me.role, newRole)
    if (newRole != target.role) {
      requireNotLastOwner(workspaceId, target.role)
      members.changeRole(workspaceId, targetId, newRole)
      val action = AuditAction.MEMBER_ROLE_CHANGED
      audit.record(workspaceId, actorId, AuditEntityType.MEMBER, targetId, action, listOf("role"))
    }
    val email = users.emailsOf(listOf(targetId))[targetId].orEmpty()
    return entry(target.copy(role = newRole), email, me.role, actorId)
  }

  /** Removing yourself is leaving: allowed for every role. Removing someone else needs the policy. */
  fun remove(
    actorId: UUID,
    workspaceId: UUID,
    targetId: UUID,
  ) {
    val me = lockedAccess(workspaceId, actorId, Role.VIEWER)
    val target =
      if (targetId == actorId) {
        requireMember(workspaceId, targetId)
      } else {
        managedTarget(workspaceId, me, targetId)
      }
    requireNotLastOwner(workspaceId, target.role)
    members.remove(workspaceId, targetId)
    audit.record(workspaceId, actorId, AuditEntityType.MEMBER, targetId, AuditAction.MEMBER_REMOVED)
  }

  private fun managedTarget(
    workspaceId: UUID,
    me: WorkspaceView,
    targetId: UUID,
  ): MemberRecord {
    if (!me.role.satisfies(Role.ADMIN)) throw InsufficientRoleException()
    return requireMember(workspaceId, targetId).also { requireManage(me.role, it.role) }
  }

  private fun lockedAccess(
    workspaceId: UUID,
    actorId: UUID,
    minimum: Role,
  ): WorkspaceView {
    if (!workspaces.lock(workspaceId)) throw WorkspaceNotFoundException()
    return access.require(workspaceId, actorId, minimum)
  }

  private fun requireMember(
    workspaceId: UUID,
    userId: UUID,
  ) = members.find(workspaceId, userId) ?: throw MemberNotFoundException()

  private fun requireNotLastOwner(
    workspaceId: UUID,
    targetRole: Role,
  ) {
    if (targetRole == Role.OWNER && members.countOwners(workspaceId) <= 1) throw LastOwnerException()
  }

  private fun entry(
    record: MemberRecord,
    email: String,
    actorRole: Role,
    actorId: UUID,
  ) = MemberEntry(
    record.userId,
    email,
    record.role,
    record.joinedAt,
    MemberPolicy.permissions(actorRole, record.role, record.userId == actorId),
  )
}

private fun requireManage(
  actor: Role,
  target: Role,
) {
  if (!MemberPolicy.canManage(actor, target)) throw InsufficientRoleException()
}

private fun requireAssignable(
  actor: Role,
  granted: Role,
) {
  if (granted !in MemberPolicy.assignable(actor)) throw InsufficientRoleException()
}

private fun requireRole(role: Role?) = role ?: throw InvalidMemberInputException("member.validation.roleInvalid")

private fun normalizedEmail(email: String?): String {
  val key = email?.trim()?.lowercase().orEmpty()
  if (key.length > EMAIL_MAX || !EMAIL_SHAPE.matches(key)) {
    throw InvalidMemberInputException("member.validation.emailInvalid")
  }
  return key
}
