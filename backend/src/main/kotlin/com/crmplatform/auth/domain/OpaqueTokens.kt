package com.crmplatform.auth.domain

import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64

/** Random opaque tokens (refresh, password reset). Only the SHA-256 hash is ever stored. */
object OpaqueTokens {
  private const val TOKEN_BYTES = 32
  private val random = SecureRandom()

  fun generate(): String {
    val bytes = ByteArray(TOKEN_BYTES)
    random.nextBytes(bytes)
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
  }

  fun hash(raw: String): String =
    MessageDigest
      .getInstance("SHA-256")
      .digest(raw.toByteArray(Charsets.UTF_8))
      .joinToString("") { "%02x".format(it) }
}
