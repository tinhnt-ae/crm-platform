package com.crmplatform.activity.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.Instant
import java.util.UUID

const val ACTIVITY_TITLE_MAX = 200
const val ACTIVITY_NOTES_MAX = 5000
const val ACTIVITY_SEARCH_MAX = 100
const val ACTIVITY_PAGE_SIZE_MAX = 100

/**
 * Activity rules. Everyone in a workspace may read; Owner, Admin, Sales and Support may write; Viewer may not.
 * An activity is a task, call, meeting or note, optionally linked to a customer, a contact (of that customer),
 * a lead and a deal of the same workspace, and optionally assigned to a member. Notes have no due time and
 * cannot be completed. Unchanged references are not re-checked on update, so activities stay editable after
 * a customer is archived or an assignee leaves.
 */
@Transactional
class ActivityService(
  private val activities: ActivityStore,
  private val references: ActivityReferences,
  private val users: UserDirectory,
  private val access: WorkspaceAccess,
  private val clock: Clock,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    filter: ActivityFilter,
    page: Int,
    size: Int,
  ): ActivityPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    val problem =
      when {
        page < 0 || size < 1 || size > ACTIVITY_PAGE_SIZE_MAX -> {
          InvalidActivityInputException("common.validation.invalidPaging", listOf(ACTIVITY_PAGE_SIZE_MAX))
        }

        filter.unassigned && filter.assigneeId != null -> {
          InvalidActivityInputException("activity.validation.assigneeUnassignedConflict")
        }

        (filter.search?.length ?: 0) > ACTIVITY_SEARCH_MAX -> {
          InvalidActivityInputException("common.validation.maxLength", listOf("search", ACTIVITY_SEARCH_MAX))
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    val result = activities.list(workspaceId, filter, page, size)
    return result.copy(items = enrich(result.items))
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Activity {
    access.require(workspaceId, actorId, Role.VIEWER)
    val activity = activities.find(workspaceId, id) ?: throw ActivityNotFoundException()
    return enrich(listOf(activity)).single()
  }

  /** Throws unless the caller may write activities: not found for an outsider, forbidden for a lower role. */
  @Transactional(readOnly = true)
  fun requireWriter(
    actorId: UUID,
    workspaceId: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: ActivityInput,
  ): Activity {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    references.requireLinks(workspaceId, fields)
    references.requireAssignee(workspaceId, fields.assigneeId)
    val created = activities.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.ACTIVITY, created.id, AuditAction.CREATED)
    return enrich(listOf(created)).single()
  }

  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: ActivityInput,
  ): Activity {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    val current = activities.findForUpdate(workspaceId, id) ?: throw ActivityNotFoundException()
    requireNotCompletedNote(fields, current)
    val linksChanged =
      fields.customerId != current.customerId ||
        fields.contactId != current.contactId ||
        fields.leadId != current.leadId ||
        fields.dealId != current.dealId
    if (linksChanged) references.requireLinks(workspaceId, fields)
    if (fields.assigneeId != current.assigneeId) references.requireAssignee(workspaceId, fields.assigneeId)
    val updated = activities.update(workspaceId, id, fields) ?: throw ActivityNotFoundException()
    val changed =
      changedFields(
        Triple("type", current.type, fields.type),
        Triple("title", current.title, fields.title),
        Triple("notes", current.notes, fields.notes),
        Triple("dueAt", current.dueAt, fields.dueAt),
        Triple("customerId", current.customerId, fields.customerId),
        Triple("contactId", current.contactId, fields.contactId),
        Triple("leadId", current.leadId, fields.leadId),
        Triple("dealId", current.dealId, fields.dealId),
        Triple("assigneeId", current.assigneeId, fields.assigneeId),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.ACTIVITY, id, changed)
    return enrich(listOf(updated)).single()
  }

  /** Marks a task, call or meeting done (keeping an earlier completion time) or open again. */
  fun setCompleted(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    completed: Boolean,
  ): Activity {
    access.require(workspaceId, actorId, Role.SALES)
    val current = activities.findForUpdate(workspaceId, id) ?: throw ActivityNotFoundException()
    if (current.type == ActivityType.NOTE) throw InvalidActivityInputException("activity.validation.noteCannotComplete")
    if ((current.completedAt != null) == completed) return enrich(listOf(current)).single()
    val at = if (completed) Instant.now(clock) else null
    val saved = checkNotNull(activities.setCompletedAt(workspaceId, id, at)) { "locked activity vanished" }
    audit.record(workspaceId, actorId, AuditEntityType.ACTIVITY, id, AuditAction.STATUS_CHANGED, listOf("completed"))
    return enrich(listOf(saved)).single()
  }

  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
    // Archiving twice is a success but changes nothing, so only the first call is recorded.
    val wasActive = activities.find(workspaceId, id) != null
    if (!activities.archive(workspaceId, id)) throw ActivityNotFoundException()
    if (wasActive) audit.record(workspaceId, actorId, AuditEntityType.ACTIVITY, id, AuditAction.ARCHIVED)
  }

  private fun requireNotCompletedNote(
    fields: ActivityFields,
    current: Activity,
  ) {
    if (fields.type == ActivityType.NOTE && current.completedAt != null) {
      throw InvalidActivityInputException("activity.validation.completedCannotBecomeNote")
    }
  }

  private fun enrich(items: List<Activity>): List<Activity> {
    val ids = items.mapNotNull { it.assigneeId }.toSet()
    val emails = if (ids.isEmpty()) emptyMap() else users.emailsOf(ids)
    val now = Instant.now(clock)
    return items.map { a ->
      a.copy(
        assigneeEmail = a.assigneeId?.let(emails::get),
        overdue = a.completedAt == null && a.dueAt?.isBefore(now) == true,
      )
    }
  }

  private fun validate(input: ActivityInput): ActivityFields {
    val type = input.type
    val title = input.title?.trim().orEmpty()
    val notes = input.notes?.trim()?.takeIf { it.isNotEmpty() }
    val problem =
      when {
        type == null -> {
          InvalidActivityInputException("common.validation.required", listOf("type"))
        }

        title.isEmpty() -> {
          InvalidActivityInputException("common.validation.required", listOf("title"))
        }

        title.length > ACTIVITY_TITLE_MAX -> {
          InvalidActivityInputException(
            "common.validation.maxLength",
            listOf("title", ACTIVITY_TITLE_MAX),
          )
        }

        (notes?.length ?: 0) > ACTIVITY_NOTES_MAX -> {
          InvalidActivityInputException(
            "activity.validation.notesMax",
            listOf(ACTIVITY_NOTES_MAX),
          )
        }

        type == ActivityType.NOTE && input.dueAt != null -> {
          InvalidActivityInputException("activity.validation.noteHasNoDueTime")
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    return ActivityFields(
      checkNotNull(type),
      title,
      notes,
      input.dueAt,
      input.customerId,
      input.contactId,
      input.leadId,
      input.dealId,
      input.assigneeId,
    )
  }
}

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class ActivityInput(
  val type: ActivityType?,
  val title: String?,
  val notes: String?,
  val dueAt: Instant?,
  val customerId: UUID?,
  val contactId: UUID?,
  val leadId: UUID?,
  val dealId: UUID?,
  val assigneeId: UUID?,
)
