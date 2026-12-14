package com.crmplatform.activity.infrastructure

import com.crmplatform.activity.domain.Activity
import com.crmplatform.activity.domain.ActivityFilter
import com.crmplatform.activity.domain.ActivityStatus
import com.crmplatform.activity.domain.ActivityType
import jakarta.persistence.EntityManager
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import java.time.Instant
import java.util.UUID

/** Query building and row mapping shared by the activity store's reads. */
@Component
class ActivityReader(
  private val em: EntityManager,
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

  /** Related names are read straight from their tables, scoped to the workspace. */
  fun withNames(rows: List<ActivityEntity>): List<Activity> {
    if (rows.isEmpty()) return emptyList()
    val workspaceId = rows.first().workspaceId
    val contacts = names("contacts", "name", workspaceId, rows.mapNotNull { it.contactId }.toSet())
    val customers = names("customers", "name", workspaceId, rows.mapNotNull { it.customerId }.toSet())
    val leads = names("leads", "name", workspaceId, rows.mapNotNull { it.leadId }.toSet())
    val deals = names("deals", "title", workspaceId, rows.mapNotNull { it.dealId }.toSet())
    return rows.map { row ->
      val related =
        row.contactId?.let(contacts::get)
          ?: row.customerId?.let(customers::get)
          ?: row.leadId?.let(leads::get)
          ?: row.dealId?.let(deals::get)
      row.toDomain(related)
    }
  }

  private fun names(
    table: String,
    column: String,
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    @Suppress("UNCHECKED_CAST")
    val found =
      em
        .createNativeQuery("select id, $column from $table where workspace_id = :w and id in (:ids)")
        .setParameter("w", workspaceId)
        .setParameter("ids", ids)
        .resultList as List<Array<Any>>
    return found.associate { it[0] as UUID to it[1] as String }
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
