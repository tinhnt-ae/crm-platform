package com.crmplatform.auth.infrastructure

import com.crmplatform.auth.domain.AccessTokenIssuer
import com.crmplatform.auth.domain.IssuedAccessToken
import com.crmplatform.auth.domain.MailSender
import com.crmplatform.common.domain.DB_CLOCK
import com.nimbusds.jose.jwk.source.ImmutableSecret
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import org.springframework.security.oauth2.jwt.JwtValidators
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder
import org.springframework.stereotype.Component
import java.time.Clock
import java.time.Duration
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.Executor
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import javax.crypto.spec.SecretKeySpec

private val DEFAULT_ACCESS_TTL: Duration = Duration.ofMinutes(15)

@ConfigurationProperties("app.jwt")
data class JwtProperties(
  /** HMAC secret, at least 32 bytes. Supplied through the JWT_SECRET environment variable. */
  val secret: String,
  val issuer: String = "crm-platform",
  val accessTokenTtl: Duration = DEFAULT_ACCESS_TTL,
)

@Configuration
class AuthBeans(
  private val props: JwtProperties,
) {
  init {
    require(props.secret.toByteArray(Charsets.UTF_8).size >= MIN_SECRET_BYTES) {
      "app.jwt.secret must be at least $MIN_SECRET_BYTES bytes"
    }
  }

  private val key get() = SecretKeySpec(props.secret.toByteArray(Charsets.UTF_8), "HmacSHA256")

  @Bean
  fun clock(): Clock = DB_CLOCK

  /** Runs reset-link work off the request thread; `app.auth.async-mail=false` makes it synchronous (tests). */
  @Bean("authTaskExecutor")
  fun authTaskExecutor(
    @Value("\${app.auth.async-mail:true}") async: Boolean,
  ): Executor =
    if (async) {
      ThreadPoolExecutor(1, MAX_THREADS, KEEP_ALIVE_SECONDS, TimeUnit.SECONDS, ArrayBlockingQueue(RESET_QUEUE_SIZE))
    } else {
      Executor { it.run() }
    }

  @Bean
  fun passwordEncoder(): PasswordEncoder = BCryptPasswordEncoder()

  @Bean
  fun jwtEncoder(): JwtEncoder = NimbusJwtEncoder(ImmutableSecret(key))

  @Bean
  fun jwtDecoder(): JwtDecoder =
    NimbusJwtDecoder
      .withSecretKey(key)
      .macAlgorithm(MacAlgorithm.HS256)
      .build()
      .apply { setJwtValidator(JwtValidators.createDefaultWithIssuer(props.issuer)) }

  companion object {
    const val MIN_SECRET_BYTES = 32
    private const val RESET_QUEUE_SIZE = 100
    private const val MAX_THREADS = 2
    private const val KEEP_ALIVE_SECONDS = 30L
  }
}

@Component
class JwtAccessTokenIssuer(
  private val encoder: JwtEncoder,
  private val props: JwtProperties,
  private val clock: Clock,
) : AccessTokenIssuer {
  override fun issue(
    userId: java.util.UUID,
    email: String,
  ): IssuedAccessToken {
    val now = clock.instant()
    val expires = now.plus(props.accessTokenTtl)
    val claims =
      JwtClaimsSet
        .builder()
        .issuer(props.issuer)
        .subject(userId.toString())
        .claim("email", email)
        .issuedAt(now)
        .expiresAt(expires)
        .build()
    val header = JwsHeader.with(MacAlgorithm.HS256).build()
    val token = encoder.encode(JwtEncoderParameters.from(header, claims)).tokenValue
    return IssuedAccessToken(token, expires)
  }
}

/** Local-development mail sender: logs the reset token instead of sending email. */
@Component
@Profile("local")
class LoggingMailSender(
  @Value("\${app.frontend-url:http://localhost:3000}") private val frontendUrl: String,
) : MailSender {
  private val log = LoggerFactory.getLogger(javaClass)

  override fun sendPasswordReset(
    email: String,
    resetToken: String,
  ) {
    // Logs the link only; never log it outside local development.
    log.info("Password reset requested for {}: {}/reset-password?token={}", email, frontendUrl, resetToken)
  }
}

/** Placeholder until real email delivery exists: records that a reset was requested, never the token. */
@Component
@Profile("!local")
class NoopMailSender : MailSender {
  private val log = LoggerFactory.getLogger(javaClass)

  override fun sendPasswordReset(
    email: String,
    resetToken: String,
  ) {
    log.warn("Password reset requested but no mail delivery is configured")
  }
}
