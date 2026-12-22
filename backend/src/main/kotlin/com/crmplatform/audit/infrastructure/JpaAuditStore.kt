package com.crmplatform.audit.infrastructure

import com.crmplatform.audit.domain.AuditEntry
import com.crmplatform.audit.domain.AuditFilter
import com.crmplatform.audit.domain.AuditPage
import com.crmplatform.audit.domain.AuditService
import com.crmplatform.audit.domain.AuditStore
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.workspace.domain.ApiKeyDirectory
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

private val ORDER = Sort.by(Sort.Order.desc("occurredAt"), Sort.Order.desc("id"))

@Component
class JpaAuditStore(
  private val entries: AuditRepository,
) : AuditStore {
  @Transactional
  override fun insert(entry: AuditEntry) {
    entries.saveAndFlush(
      AuditEntity(
        entry.id,
        entry.workspaceId,
        entry.actorUserId,
        entry.occurredAt,
        entry.entityType,
        entry.entityId,
        entry.action,
        entry.changedFields.joinToString(","),
      ),
    )
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    filter: AuditFilter,
    page: Int,
    size: Int,
  ): AuditPage {
    val spec = matching(workspaceId, filter)
    val result = entries.findAll(spec, PageRequest.of(page, size, ORDER))
    return AuditPage(result.content.map { it.toDomain() }, page, size, result.totalElements)
  }

  private fun matching(
    workspaceId: UUID,
    filter: AuditFilter,
  ) = Specification<AuditEntity> { root, _, cb ->
    val all =
      listOfNotNull(
        cb.equal(root.get<UUID>("workspaceId"), workspaceId),
        filter.entityType?.let { cb.equal(root.get<Any>("entityType"), it) },
        filter.entityId?.let { cb.equal(root.get<UUID>("entityId"), it) },
        filter.actorUserId?.let { cb.equal(root.get<UUID>("actorUserId"), it) },
        filter.action?.let { cb.equal(root.get<Any>("action"), it) },
        filter.occurredFrom?.let { cb.greaterThanOrEqualTo(root.get("occurredAt"), it) },
        filter.occurredTo?.let { cb.lessThanOrEqualTo(root.get("occurredAt"), it) },
      )
    cb.and(*all.toTypedArray())
  }
}

private fun AuditEntity.toDomain() =
  AuditEntry(
    id,
    workspaceId,
    actorUserId,
    occurredAt,
    entityType,
    entityId,
    action,
    changedFields.split(',').filter { it.isNotEmpty() },
  )

@Configuration
class AuditBeans {
  @Bean
  fun auditTrail(store: AuditStore) = AuditTrail(store, DB_CLOCK)

  @Bean
  fun auditService(
    store: AuditStore,
    users: UserDirectory,
    access: WorkspaceAccess,
    apiKeys: ApiKeyDirectory,
  ) = AuditService(store, users, access, apiKeys)
}
