package com.crmplatform.support.infrastructure

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import java.util.UUID

interface TicketRepository :
  JpaRepository<TicketEntity, UUID>,
  JpaSpecificationExecutor<TicketEntity> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): TicketEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): TicketEntity?
}

interface TicketMessageRepository : JpaRepository<TicketMessageEntity, UUID> {
  fun findByWorkspaceIdAndTicketIdOrderByCreatedAtAscIdAsc(
    workspaceId: UUID,
    ticketId: UUID,
  ): List<TicketMessageEntity>
}
