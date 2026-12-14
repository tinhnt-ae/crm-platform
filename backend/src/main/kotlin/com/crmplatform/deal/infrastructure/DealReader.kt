package com.crmplatform.deal.infrastructure

import com.crmplatform.deal.domain.Deal
import com.crmplatform.deal.domain.DealFilter
import com.crmplatform.deal.domain.DealStage
import jakarta.persistence.EntityManager
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import java.time.Instant
import java.util.UUID

/** Query building and row mapping shared by the deal store's reads. */
@Component
class DealReader(
  private val em: EntityManager,
) {
  /** Workspace, not archived, plus the owner, customer and search filters (never the stage filter). */
  fun scoped(
    workspaceId: UUID,
    filter: DealFilter,
  ): Specification<DealEntity> {
    var spec =
      Specification<DealEntity> { root, _, cb ->
        cb.and(cb.equal(root.get<UUID>("workspaceId"), workspaceId), cb.isNull(root.get<Instant>("archivedAt")))
      }
    filter.ownerId?.let { owner -> spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>("ownerId"), owner) } }
    filter.customerId?.let { c -> spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>("customerId"), c) } }
    if (filter.unassigned) spec = spec.and { root, _, cb -> cb.isNull(root.get<UUID>("ownerId")) }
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

  fun hasStage(s: DealStage): Specification<DealEntity> = Specification { r, _, cb -> cb.equal(r.get<Any>("stage"), s) }

  /** Customer and contact names are read straight from their tables, scoped to the workspace, in two queries. */
  fun withNames(rows: List<DealEntity>): List<Deal> {
    if (rows.isEmpty()) return emptyList()
    val workspaceId = rows.first().workspaceId
    val customers = names("customers", workspaceId, rows.map { it.customerId }.toSet())
    val contacts = names("contacts", workspaceId, rows.mapNotNull { it.contactId }.toSet())
    return rows.map { it.toDomain(customers[it.customerId], it.contactId?.let(contacts::get)) }
  }

  private fun names(
    table: String,
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    @Suppress("UNCHECKED_CAST")
    val found =
      em
        .createNativeQuery("select id, name from $table where workspace_id = :w and id in (:ids)")
        .setParameter("w", workspaceId)
        .setParameter("ids", ids)
        .resultList as List<Array<Any>>
    return found.associate { it[0] as UUID to it[1] as String }
  }

  private fun DealEntity.toDomain(
    customerName: String?,
    contactName: String?,
  ) = Deal(
    id,
    workspaceId,
    title,
    customerId,
    contactId,
    leadId,
    ownerId,
    amount,
    expectedCloseDate,
    stage,
    wonAt,
    lostAt,
    createdAt,
    updatedAt,
    customerName,
    contactName,
  )
}
