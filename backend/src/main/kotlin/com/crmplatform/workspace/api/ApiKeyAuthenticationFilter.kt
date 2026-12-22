package com.crmplatform.workspace.api

import com.crmplatform.common.api.ErrorBodyWriter
import com.crmplatform.workspace.domain.ApiKey
import com.crmplatform.workspace.domain.ApiKeyService
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.util.UrlPathHelper
import java.time.Duration
import java.time.Instant

const val API_KEY_HEADER = "X-Api-Key"

/** The claim that marks an authentication built from an API key rather than a signed access token. */
const val API_KEY_CLAIM = "api_key"

private const val UUID_PATTERN = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"

/** `GET /api/workspaces/{id}`: the one call on the workspace itself a key may make. */
private val WORKSPACE_ROOT = Regex("^/api/workspaces/$UUID_PATTERN$")

/** The workspace data routes a key may call. Everything else (members, audit, api-keys, billing, ...) is refused. */
private val DATA_ROUTES =
  Regex("^/api/workspaces/$UUID_PATTERN/(customers|contacts|leads|deals|activities|tickets|orders)(/.*)?$")

/**
 * Authenticates `X-Api-Key` requests. Registered in the security chain ahead of bearer-token authentication (see
 * SecurityConfig), and deliberately not a `@Component`, which would register it a second time as a servlet filter.
 *
 * A valid key becomes a [JwtAuthenticationToken] built in memory (never signed or sent anywhere) whose subject is the
 * key id, so every controller reads its caller the same way. `WorkspaceAccess` then resolves that id to the key's
 * role in its own workspace only; another workspace answers 404 as for a non-member.
 *
 * 401 when: the route is not one a key may call, an Authorization header is sent as well, or the key is unknown or
 * revoked. Requests without the header pass through untouched. See docs/decisions/0011-integration-api-keys.md.
 */
class ApiKeyAuthenticationFilter(
  private val keys: ApiKeyService,
  private val errorBody: ErrorBodyWriter,
) : OncePerRequestFilter() {
  private val pathHelper = UrlPathHelper()

  override fun shouldNotFilter(request: HttpServletRequest): Boolean = request.getHeader(API_KEY_HEADER) == null

  override fun doFilterInternal(
    request: HttpServletRequest,
    response: HttpServletResponse,
    chain: FilterChain,
  ) {
    val secret = request.getHeader(API_KEY_HEADER).trim()
    when {
      !allowed(request) -> {
        errorBody.write(response, HttpStatus.UNAUTHORIZED, "api_key_not_allowed", "auth.apiKeyNotAllowed")
      }

      request.getHeader(HttpHeaders.AUTHORIZATION) != null -> {
        errorBody.write(response, HttpStatus.UNAUTHORIZED, "ambiguous_credentials", "auth.ambiguousCredentials")
      }

      else -> {
        val key = keys.authenticate(secret)
        if (key == null) {
          errorBody.write(response, HttpStatus.UNAUTHORIZED, "invalid_api_key", "auth.invalidApiKey")
        } else {
          val context = SecurityContextHolder.createEmptyContext()
          context.authentication = authentication(key)
          SecurityContextHolder.setContext(context)
          try {
            chain.doFilter(request, response)
          } finally {
            SecurityContextHolder.clearContext()
          }
        }
      }
    }
  }

  private fun allowed(request: HttpServletRequest): Boolean {
    val path = pathHelper.getPathWithinApplication(request)
    if (DATA_ROUTES.matches(path)) return true
    return request.method == HttpMethod.GET.name() && WORKSPACE_ROOT.matches(path)
  }

  private fun authentication(key: ApiKey): JwtAuthenticationToken {
    val now = Instant.now()
    val jwt =
      Jwt
        .withTokenValue("api-key:${key.prefix}")
        .header("alg", "none")
        .subject(key.id.toString())
        .claim(API_KEY_CLAIM, true)
        .claim("workspace_id", key.workspaceId.toString())
        .issuedAt(now)
        .expiresAt(now.plus(REQUEST_LIFETIME))
        .build()
    return JwtAuthenticationToken(jwt, emptyList(), "api-key:${key.id}")
  }

  private companion object {
    /** The in-memory token lives only for this request; the expiry is a formality. */
    val REQUEST_LIFETIME: Duration = Duration.ofMinutes(5)
  }
}
