package com.crmplatform.auth.infrastructure

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import java.time.Instant
import java.util.UUID

interface UserRepository : JpaRepository<UserEntity, UUID> {
  fun findByEmail(email: String): UserEntity?

  fun existsByEmail(email: String): Boolean
}

// The @Query methods below stay: each is one atomic UPDATE (compare-and-set) that entity mutation cannot guarantee.
interface RefreshTokenRepository : JpaRepository<RefreshTokenEntity, UUID> {
  fun findByTokenHash(tokenHash: String): RefreshTokenEntity?

  /** Atomically marks the token used; returns 0 when another request already claimed it. */
  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query("update RefreshTokenEntity t set t.revokedAt = :now where t.id = :id and t.revokedAt is null")
  fun claim(
    id: UUID,
    now: Instant,
  ): Int

  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query("update RefreshTokenEntity t set t.revokedAt = :now where t.familyId = :familyId and t.revokedAt is null")
  fun revokeFamily(
    familyId: UUID,
    now: Instant,
  ): Int

  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query("update RefreshTokenEntity t set t.revokedAt = :now where t.userId = :userId and t.revokedAt is null")
  fun revokeAllForUser(
    userId: UUID,
    now: Instant,
  ): Int
}

interface PasswordResetTokenRepository : JpaRepository<PasswordResetTokenEntity, UUID> {
  fun findByTokenHash(tokenHash: String): PasswordResetTokenEntity?

  /** Atomically marks an unused, unexpired token as used; returns 0 if it was already used or expired. */
  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query(
    "update PasswordResetTokenEntity t set t.usedAt = :now " +
      "where t.id = :id and t.usedAt is null and t.expiresAt > :now",
  )
  fun claim(
    id: UUID,
    now: Instant,
  ): Int

  /** Invalidates every still-unused reset token of a user (on new request and after a successful reset). */
  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query("update PasswordResetTokenEntity t set t.usedAt = :now where t.userId = :userId and t.usedAt is null")
  fun invalidateUnused(
    userId: UUID,
    now: Instant,
  ): Int
}
