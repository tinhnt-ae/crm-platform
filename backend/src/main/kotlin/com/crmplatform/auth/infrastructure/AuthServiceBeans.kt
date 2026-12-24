package com.crmplatform.auth.infrastructure

import com.crmplatform.auth.domain.AccessTokenIssuer
import com.crmplatform.auth.domain.AuthRateLimits
import com.crmplatform.auth.domain.AuthService
import com.crmplatform.auth.domain.MailSender
import com.crmplatform.auth.domain.PasswordHasher
import com.crmplatform.auth.domain.RefreshTokenStore
import com.crmplatform.auth.domain.ResetLinkIssuer
import com.crmplatform.auth.domain.ResetTokenStore
import com.crmplatform.auth.domain.UserStore
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Component
import java.time.Clock
import java.time.Duration
import java.util.concurrent.Executor

@Component
class SpringPasswordHasher(
  private val encoder: PasswordEncoder,
) : PasswordHasher {
  override fun hash(password: String): String = encoder.encode(password)!!

  override fun matches(
    password: String,
    hash: String,
  ): Boolean = encoder.matches(password, hash)
}

/** Builds the framework-free auth domain classes from their ports and settings. */
@Configuration
class AuthServiceBeans(
  private val users: UserStore,
  private val refreshTokens: RefreshTokenStore,
  private val resetTokens: ResetTokenStore,
  private val clock: Clock,
) {
  @Bean
  fun authRateLimits(
    @Value("\${app.rate-limit.ip-requests-per-minute:60}") ipPerMinute: Int,
    @Value("\${app.rate-limit.login-attempts-per-email-ip:5}") loginPairAttempts: Int,
    @Value("\${app.rate-limit.login-ip-budget:20}") loginIpBudget: Int,
    @Value("\${app.rate-limit.login-email-ceiling:50}") loginEmailCeiling: Int,
    @Value("\${app.rate-limit.reset-attempts-per-email-ip:3}") resetPairAttempts: Int,
    @Value("\${app.rate-limit.reset-email-ceiling:10}") resetEmailCeiling: Int,
  ) = AuthRateLimits(
    clock,
    ipPerMinute,
    loginPairAttempts,
    loginIpBudget,
    loginEmailCeiling,
    resetPairAttempts,
    resetEmailCeiling,
  )

  @Bean
  fun resetLinkIssuer(
    mailSender: MailSender,
    @Value("\${app.auth.reset-token-ttl:PT1H}") resetTtl: Duration,
  ) = ResetLinkIssuer(resetTokens, mailSender, clock, resetTtl)

  @Bean
  fun authService(
    resetLinkIssuer: ResetLinkIssuer,
    @Qualifier("authTaskExecutor") authExecutor: Executor,
    passwords: PasswordHasher,
    accessTokens: AccessTokenIssuer,
    limits: AuthRateLimits,
    @Value("\${app.auth.refresh-token-ttl:P14D}") refreshTtl: Duration,
  ) = AuthService(
    users,
    refreshTokens,
    resetTokens,
    resetLinkIssuer,
    authExecutor,
    passwords,
    accessTokens,
    limits,
    clock,
    refreshTtl,
  )
}
