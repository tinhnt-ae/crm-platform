package com.crmplatform.activity.infrastructure

import com.crmplatform.activity.domain.Activity
import com.crmplatform.activity.domain.ActivityFields
import com.crmplatform.activity.domain.ActivityFilter
import com.crmplatform.activity.domain.ActivityPage
import com.crmplatform.activity.domain.ActivityReferences
import com.crmplatform.activity.domain.ActivityService
import com.crmplatform.activity.domain.ActivityStatus
import com.crmplatform.activity.domain.ActivityStore
import com.crmplatform.activity.domain.ActivityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.deal.domain.DealStore
import com.crmplatform.lead.domain.LeadStore
import com.crmplatform.workspace.domain.MemberStore
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

private val OPEN_ORDER =
  Sort.by(Sort.Order.asc("dueAt").nullsLast(), Sort.Order.desc("createdAt"), Sort.Order.asc("id"))
private val COMPLETED_ORDER = Sort.by(Sort.Order.desc("completedAt"), Sort.Order.asc("id"))

@Component
class JpaActivityStore(
  private val activities: ActivityRepository,
  private val reader: ActivityReader,
) : ActivityStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: ActivityFields,
  ): Activity {
    val now = Instant.now(DB_CLOCK)
    val row =
      ActivityEntity(
        UUID.randomUUID(),
        workspaceId,
        fields.type,
        fields.title,
        fields.notes,
        fields.dueAt,
        fields.customerId,
        fields.contactId,
        fields.leadId,
        fields.dealId,
        fields.assigneeId,
        null,
        null,
        now,
        now,
      )
    return reader.withNames(listOf(activities.saveAndFlush(row))).single()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Activity? = active(workspaceId, id)?.let { reader.withNames(listOf(it)).single() }

  @Transactional
  override fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Activity? =
    activities
      .findForUpdateByWorkspaceIdAndId(workspaceId, id)
      ?.takeIf { it.archivedAt == null }
      ?.let { reader.withNames(listOf(it)).single() }

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: ActivityFields,
  ): Activity? {
    val row = active(workspaceId, id) ?: return null
    row.type = fields.type
    row.title = fields.title
    row.notes = fields.notes
    row.dueAt = fields.dueAt
    row.customerId = fields.customerId
    row.contactId = fields.contactId
    row.leadId = fields.leadId
    row.dealId = fields.dealId
    row.assigneeId = fields.assigneeId
    row.updatedAt = Instant.now(DB_CLOCK)
    return reader.withNames(listOf(activities.saveAndFlush(row))).single()
  }

  @Transactional
  override fun setCompletedAt(
    workspaceId: UUID,
    id: UUID,
    completedAt: Instant?,
  ): Activity? {
    val row = active(workspaceId, id) ?: return null
    row.completedAt = completedAt
    row.updatedAt = Instant.now(DB_CLOCK)
    return reader.withNames(listOf(activities.saveAndFlush(row))).single()
  }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    val row = activities.findByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.archivedAt == null) {
      row.archivedAt = Instant.now(DB_CLOCK)
      activities.save(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    filter: ActivityFilter,
    page: Int,
    size: Int,
  ): ActivityPage {
    val base = reader.scoped(workspaceId, filter)
    val order = if (filter.status == ActivityStatus.COMPLETED) COMPLETED_ORDER else OPEN_ORDER
    val withType = filter.type?.let { base.and(reader.hasType(it)) } ?: base
    val result = activities.findAll(withType, PageRequest.of(page, size, order))
    val counts = ActivityType.entries.associateWith { activities.count(base.and(reader.hasType(it))) }
    return ActivityPage(reader.withNames(result.content), page, size, result.totalElements, counts)
  }

  private fun active(
    workspaceId: UUID,
    id: UUID,
  ): ActivityEntity? = activities.findByWorkspaceIdAndId(workspaceId, id)?.takeIf { it.archivedAt == null }
}

@Configuration
class ActivityBeans {
  @Bean
  fun activityService(
    activities: ActivityStore,
    customers: CustomerStore,
    contacts: ContactStore,
    leads: LeadStore,
    deals: DealStore,
    members: MemberStore,
    users: UserDirectory,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = ActivityService(
    activities,
    ActivityReferences(customers, contacts, leads, deals, members),
    users,
    access,
    DB_CLOCK,
    audit,
  )
}
