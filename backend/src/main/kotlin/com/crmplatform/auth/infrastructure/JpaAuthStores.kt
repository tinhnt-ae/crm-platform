package com.crmplatform.auth.infrastructure

import com.crmplatform.auth.domain.EmailAlreadyRegisteredException
import com.crmplatform.auth.domain.RefreshTokenRecord
import com.crmplatform.auth.domain.RefreshTokenStore
import com.crmplatform.auth.domain.ResetTokenRecord
import com.crmplatform.auth.domain.ResetTokenStore
import com.crmplatform.auth.domain.UserAccount
import com.crmplatform.auth.domain.UserStore
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Component
class JpaUserStore(
  private val users: UserRepository,
) : UserStore {
  @Transactional(readOnly = true)
  override fun find(id: UUID): UserAccount? = users.findById(id).map { it.toAccount() }.orElse(null)

  @Transactional(readOnly = true)
  override fun findByEmail(email: String): UserAccount? = users.findByEmail(email)?.toAccount()

  @Transactional(readOnly = true)
  override fun existsByEmail(email: String): Boolean = users.existsByEmail(email)

  @Transactional(readOnly = true)
  override fun emailsOf(ids: Collection<UUID>): Map<UUID, String> {
    val found = users.findAllById(ids)
    return found.associate { it.id to it.email }
  }

  @Transactional
  override fun insert(
    email: String,
    passwordHash: String,
  ): UserAccount =
    try {
      users.saveAndFlush(UserEntity(UUID.randomUUID(), email, passwordHash)).toAccount()
    } catch (_: DataIntegrityViolationException) {
      throw EmailAlreadyRegisteredException()
    }

  @Transactional
  override fun changePassword(
    id: UUID,
    passwordHash: String,
  ) {
    users.findById(id).ifPresent { it.passwordHash = passwordHash }
    users.flush()
  }

  private fun UserEntity.toAccount() = UserAccount(id, email, passwordHash, enabled)
}

@Component
class JpaRefreshTokenStore(
  private val tokens: RefreshTokenRepository,
) : RefreshTokenStore {
  @Transactional(readOnly = true)
  override fun findByHash(tokenHash: String): RefreshTokenRecord? =
    tokens.findByTokenHash(tokenHash)?.let {
      RefreshTokenRecord(it.id, it.userId, it.familyId, it.expiresAt, it.revokedAt)
    }

  @Transactional
  override fun insert(
    userId: UUID,
    familyId: UUID,
    tokenHash: String,
    expiresAt: Instant,
  ) {
    tokens.save(RefreshTokenEntity(UUID.randomUUID(), userId, familyId, tokenHash, expiresAt))
  }

  @Transactional
  override fun claim(
    id: UUID,
    now: Instant,
  ): Boolean = tokens.claim(id, now) > 0

  @Transactional
  override fun revokeFamily(
    familyId: UUID,
    now: Instant,
  ) {
    tokens.revokeFamily(familyId, now)
  }

  @Transactional
  override fun revokeAllForUser(
    userId: UUID,
    now: Instant,
  ) {
    tokens.revokeAllForUser(userId, now)
  }
}

@Component
class JpaResetTokenStore(
  private val tokens: PasswordResetTokenRepository,
) : ResetTokenStore {
  @Transactional(readOnly = true)
  override fun findByHash(tokenHash: String): ResetTokenRecord? =
    tokens.findByTokenHash(tokenHash)?.let { ResetTokenRecord(it.id, it.userId) }

  @Transactional
  override fun insert(
    userId: UUID,
    tokenHash: String,
    expiresAt: Instant,
  ) {
    tokens.save(PasswordResetTokenEntity(UUID.randomUUID(), userId, tokenHash, expiresAt))
  }

  @Transactional
  override fun claim(
    id: UUID,
    now: Instant,
  ): Boolean = tokens.claim(id, now) > 0

  @Transactional
  override fun invalidateUnused(
    userId: UUID,
    now: Instant,
  ) {
    tokens.invalidateUnused(userId, now)
  }
}
