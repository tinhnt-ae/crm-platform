package com.crmplatform.activity.infrastructure

import com.crmplatform.activity.domain.Activity
import com.crmplatform.activity.domain.ActivityFilter
import com.crmplatform.activity.domain.ActivityStatus
import com.crmplatform.activity.domain.ActivityType
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.deal.domain.DealStore
import com.crmplatform.lead.domain.LeadStore
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import java.time.Instant
import java.util.UUID

/** Query building and row mapping shared by the activity store's reads. */
@Component
class ActivityReader(
  private val contactStore: ContactStore,
  private val customerStore: CustomerStore,
  private val leadStore: LeadStore,
  private val dealStore: DealStore,
) {
  /** Workspace, not archived, plus every filter except the type. */
  fun scoped(
    workspaceId: UUID,
    filter: ActivityFilter,
  ): Specification<ActivityEntity> {
    var spec =
      Specification<ActivityEntity> { root, _, cb ->
        cb.and(cb.equal(root.get<UUID>("workspaceId"), workspaceId), cb.isNull(root.get<Instant>("archivedAt")))
      }

    fun eq(
      attribute: String,
      value: UUID?,
    ) {
      if (value != null) spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>(attribute), value) }
    }
    eq("assigneeId", filter.assigneeId)
    eq("customerId", filter.customerId)
    eq("contactId", filter.contactId)
    eq("leadId", filter.leadId)
    eq("dealId", filter.dealId)
    if (filter.unassigned) spec = spec.and { root, _, cb -> cb.isNull(root.get<UUID>("assigneeId")) }
    when (filter.status) {
      ActivityStatus.OPEN -> spec = spec.and { root, _, cb -> cb.isNull(root.get<Instant>("completedAt")) }
      ActivityStatus.COMPLETED -> spec = spec.and { root, _, cb -> cb.isNotNull(root.get<Instant>("completedAt")) }
      null -> Unit
    }
    filter.search?.takeIf { it.isNotEmpty() }?.let { text ->
      val pattern =
        "%" +
          text
            .lowercase()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_") + "%"
      spec = spec.and { root, _, cb -> cb.like(cb.lower(root.get<String>("title")), pattern, '\\') }
    }
    return spec
  }

  fun hasType(type: ActivityType) =
    Specification<ActivityEntity> { root, _, cb ->
      cb.equal(root.get<Any>("type"), type)
    }

  /** Related names come from the owning modules' stores, scoped to the workspace. */
  fun withNames(rows: List<ActivityEntity>): List<Activity> {
    if (rows.isEmpty()) return emptyList()
    val workspaceId = rows.first().workspaceId
    val contacts = contactStore.names(workspaceId, rows.mapNotNull { it.contactId }.toSet())
    val customers = customerStore.names(workspaceId, rows.mapNotNull { it.customerId }.toSet())
    val leads = leadStore.names(workspaceId, rows.mapNotNull { it.leadId }.toSet())
    val deals = dealStore.names(workspaceId, rows.mapNotNull { it.dealId }.toSet())
    return rows.map { row ->
      val related =
        row.contactId?.let(contacts::get)
          ?: row.customerId?.let(customers::get)
          ?: row.leadId?.let(leads::get)
          ?: row.dealId?.let(deals::get)
      row.toDomain(related)
    }
  }

  private fun ActivityEntity.toDomain(relatedName: String?) =
    Activity(
      id,
      workspaceId,
      type,
      title,
      notes,
      dueAt,
      customerId,
      contactId,
      leadId,
      dealId,
      assigneeId,
      completedAt,
      createdAt,
      updatedAt,
      relatedName,
    )
}
