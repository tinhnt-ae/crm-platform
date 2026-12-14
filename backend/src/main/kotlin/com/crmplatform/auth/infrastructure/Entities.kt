package com.crmplatform.auth.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "users")
class UserEntity(
  @Id
  var id: UUID,
  @Column(nullable = false, unique = true)
  var email: String,
  @Column(name = "password_hash", nullable = false)
  var passwordHash: String,
  @Column(nullable = false)
  var enabled: Boolean = true,
  @Column(name = "created_at", nullable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
)

@Entity
@Table(name = "refresh_tokens")
class RefreshTokenEntity(
  @Id
  var id: UUID,
  @Column(name = "user_id", nullable = false)
  var userId: UUID,
  @Column(name = "family_id", nullable = false)
  var familyId: UUID,
  @Column(name = "token_hash", nullable = false, unique = true)
  var tokenHash: String,
  @Column(name = "expires_at", nullable = false)
  var expiresAt: Instant,
  @Column(name = "revoked_at")
  var revokedAt: Instant? = null,
  @Column(name = "created_at", nullable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
)

@Entity
@Table(name = "password_reset_tokens")
class PasswordResetTokenEntity(
  @Id
  var id: UUID,
  @Column(name = "user_id", nullable = false)
  var userId: UUID,
  @Column(name = "token_hash", nullable = false, unique = true)
  var tokenHash: String,
  @Column(name = "expires_at", nullable = false)
  var expiresAt: Instant,
  @Column(name = "used_at")
  var usedAt: Instant? = null,
  @Column(name = "created_at", nullable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
)
