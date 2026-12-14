package com.crmplatform.audit.infrastructure

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import java.util.UUID

interface AuditRepository :
  JpaRepository<AuditEntity, UUID>,
  JpaSpecificationExecutor<AuditEntity>
