package com.crmplatform.auth.api

import com.crmplatform.auth.domain.AuthRateLimits
import com.crmplatform.auth.domain.ClientAddress
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.util.UrlPathHelper

/**
 * Limits requests to the unauthenticated auth endpoints per client address.
 *
 * Registered inside the Spring Security chain (see SecurityConfig) ahead of bearer-token authentication, so requests
 * are counted even when they carry a malformed Authorization header. It is deliberately not a `@Component`, which
 * would register it a second time as a plain servlet filter.
 *
 * The path is decoded and stripped of `;` parameters before matching, so `/api/%61uth/...` cannot dodge the limit.
 * The client address is the socket address, not X-Forwarded-For (spoofable); behind a reverse proxy configure
 * `server.forward-headers-strategy` so the container resolves the real client address.
 */
class AuthRateLimitFilter(
  private val limits: AuthRateLimits,
) : OncePerRequestFilter() {
  private val pathHelper = UrlPathHelper()

  override fun shouldNotFilter(request: HttpServletRequest): Boolean {
    val path = pathHelper.getPathWithinApplication(request)
    return path != AUTH_PREFIX && !path.startsWith("$AUTH_PREFIX/")
  }

  override fun doFilterInternal(
    request: HttpServletRequest,
    response: HttpServletResponse,
    chain: FilterChain,
  ) {
    if (limits.perIp.tryAcquire(ClientAddress.key(request.remoteAddr))) {
      chain.doFilter(request, response)
    } else {
      response.status = HttpStatus.TOO_MANY_REQUESTS.value()
      response.contentType = MediaType.APPLICATION_JSON_VALUE
      response.setHeader("Retry-After", RETRY_AFTER_SECONDS)
      response.writer.write("""{"error":"too_many_attempts","message":"Too many requests, try again later"}""")
    }
  }

  private companion object {
    const val AUTH_PREFIX = "/api/auth"
    const val RETRY_AFTER_SECONDS = "60"
  }
}
