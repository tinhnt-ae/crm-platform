package com.crmplatform.auth.domain

import java.time.Instant
import java.util.UUID

/** Issues signed access tokens. Implemented in infrastructure so the domain stays JWT-library free. */
interface AccessTokenIssuer {
  fun issue(
    userId: UUID,
    email: String,
  ): IssuedAccessToken
}

data class IssuedAccessToken(
  val token: String,
  val expiresAt: Instant,
)

/** Delivers password reset links. Real email delivery is deferred; see docs/decisions/0001-authentication.md. */
interface MailSender {
  fun sendPasswordReset(
    email: String,
    resetToken: String,
  )
}

/** A registered user as the auth rules see it. Not a data class, so the hash never ends up in a log line. */
class UserAccount(
  val id: UUID,
  val email: String,
  val passwordHash: String,
  val enabled: Boolean,
)

/** Persistence port for users. Emails are passed in normalized (trimmed, lowercase). */
interface UserStore {
  fun find(id: UUID): UserAccount?

  fun findByEmail(email: String): UserAccount?

  fun existsByEmail(email: String): Boolean

  /** Emails by user id; unknown ids are left out. */
  fun emailsOf(ids: Collection<UUID>): Map<UUID, String>

  /** Creates an enabled user. Throws [EmailAlreadyRegisteredException] when a concurrent request took the email. */
  fun insert(
    email: String,
    passwordHash: String,
  ): UserAccount

  fun changePassword(
    id: UUID,
    passwordHash: String,
  )
}

data class RefreshTokenRecord(
  val id: UUID,
  val userId: UUID,
  val familyId: UUID,
  val expiresAt: Instant,
  val revokedAt: Instant?,
)

/** Persistence port for refresh tokens. Only token hashes are stored. */
interface RefreshTokenStore {
  fun findByHash(tokenHash: String): RefreshTokenRecord?

  fun insert(
    userId: UUID,
    familyId: UUID,
    tokenHash: String,
    expiresAt: Instant,
  )

  /** Atomically marks the token used; false when another request already claimed it. */
  fun claim(
    id: UUID,
    now: Instant,
  ): Boolean

  fun revokeFamily(
    familyId: UUID,
    now: Instant,
  )

  fun revokeAllForUser(
    userId: UUID,
    now: Instant,
  )
}

data class ResetTokenRecord(
  val id: UUID,
  val userId: UUID,
)

/** Persistence port for password reset tokens. Only token hashes are stored. */
interface ResetTokenStore {
  fun findByHash(tokenHash: String): ResetTokenRecord?

  fun insert(
    userId: UUID,
    tokenHash: String,
    expiresAt: Instant,
  )

  /** Atomically marks an unused, unexpired token as used; false when it was already used or expired. */
  fun claim(
    id: UUID,
    now: Instant,
  ): Boolean

  /** Invalidates every still-unused reset token of a user. */
  fun invalidateUnused(
    userId: UUID,
    now: Instant,
  )
}

/** One-way password hashing. Implemented in infrastructure so the domain does not know the algorithm. */
interface PasswordHasher {
  fun hash(password: String): String

  fun matches(
    password: String,
    hash: String,
  ): Boolean
}
