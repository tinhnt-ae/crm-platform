package com.crmplatform.config

import com.crmplatform.auth.api.AuthRateLimitFilter
import com.crmplatform.auth.domain.AuthRateLimits
import com.crmplatform.common.api.ErrorBodyWriter
import com.crmplatform.workspace.api.ApiKeyAuthenticationFilter
import com.crmplatform.workspace.domain.ApiKeyService
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.security.config.Customizer
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.security.web.SecurityFilterChain
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource

/**
 * Stateless bearer-token security. Only the health probe and the auth endpoints under /api/auth are public.
 * Workspace data routes also accept a per-workspace integration key in `X-Api-Key`
 * (see docs/decisions/0011-integration-api-keys.md).
 *
 * CSRF protection is disabled on purpose: there are no session cookies, so credentials are never
 * attached by the browser automatically. If cookie-based auth is ever introduced, re-enable CSRF.
 * See docs/decisions/0001-authentication.md.
 */
@Configuration
class SecurityConfig {
  @Bean
  fun securityFilterChain(
    http: HttpSecurity,
    limits: AuthRateLimits,
    errorBody: ErrorBodyWriter,
    apiKeys: ApiKeyService,
  ): SecurityFilterChain =
    http
      .cors(Customizer.withDefaults())
      .csrf { it.disable() }
      // Rate limit before token authentication so malformed Authorization headers are counted too.
      .addFilterBefore(AuthRateLimitFilter(limits, errorBody), BearerTokenAuthenticationFilter::class.java)
      // Keys are checked before bearer tokens; a request carrying both is refused by this filter.
      .addFilterBefore(ApiKeyAuthenticationFilter(apiKeys, errorBody), BearerTokenAuthenticationFilter::class.java)
      .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
      .authorizeHttpRequests {
        it.requestMatchers("/actuator/health/**").permitAll()
        it.requestMatchers(HttpMethod.POST, "/api/auth/**").permitAll()
        it.anyRequest().authenticated()
      }.oauth2ResourceServer { rs ->
        rs.jwt(Customizer.withDefaults())
        rs.authenticationEntryPoint(jsonUnauthorized(errorBody))
      }.exceptionHandling { it.authenticationEntryPoint(jsonUnauthorized(errorBody)) }
      .build()

  @Bean
  fun corsConfigurationSource(
    @Value("\${app.cors.allowed-origins:}") allowedOrigins: List<String>,
  ): CorsConfigurationSource {
    val config =
      CorsConfiguration().apply {
        // Explicit allowlist only; an empty list means no cross-origin access.
        this.allowedOrigins = allowedOrigins.filter { it.isNotBlank() && it != "*" }
        allowedMethods = listOf("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
        allowedHeaders = listOf("Authorization", "Content-Type")
        maxAge = CORS_MAX_AGE_SECONDS
      }
    return UrlBasedCorsConfigurationSource().apply { registerCorsConfiguration("/**", config) }
  }

  private fun jsonUnauthorized(errorBody: ErrorBodyWriter) =
    AuthenticationEntryPoint { _, response, _ ->
      errorBody.write(response, HttpStatus.UNAUTHORIZED, "unauthorized", "auth.authenticationRequired")
    }

  private companion object {
    const val CORS_MAX_AGE_SECONDS = 3600L
  }
}
