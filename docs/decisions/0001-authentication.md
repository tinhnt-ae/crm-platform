# 0001 — Authentication: stateless JWT access token + rotating refresh token

Status: accepted (2026-12-12)

## Context

The backend needs user authentication before workspaces, roles and CRM modules. The frontend calls the
backend through a generated OpenAPI client from a different origin (`localhost:3000` -> `localhost:8080`).

## Decision

- Email + password accounts. Passwords are hashed with BCrypt (12–72 characters; 72 is bcrypt's limit).
- **Access token**: short-lived (15 min) HS256 JWT validated by Spring Security's resource server. The signing secret comes from
  `JWT_SECRET` (min 32 bytes); there is no default outside the `local` profile, so the app refuses to start without it.
- **Refresh token**: opaque random token, stored only as a SHA-256 hash. It rotates on every use. Presenting an already-rotated
  token revokes the whole token family (theft detection). Logout and password reset revoke sessions.
- **Password reset**: single-use, 1 h tokens stored hashed; the response to a reset request is always 202.
- **CSRF is disabled** because no cookies carry credentials; the browser never attaches tokens automatically.
  Re-enable CSRF if cookie-based auth is ever introduced.
- CORS uses an explicit origin allowlist (`app.cors.allowed-origins`), never `*`.
- Failed logins are throttled in memory per email (5 failures / 15 min). This is per-instance; revisit if the backend scales out.
- Springdoc/Swagger is disabled by default and enabled only in the `local` profile.

## Known limitations / follow-ups

- The frontend persists tokens in `localStorage` so a reload keeps the session; it ends only on logout or when refresh answers 401
  (14-day refresh TTL). Cross-tab refreshes are serialised with the Web Locks API and skipped when another tab already rotated the
  tokens, so reuse detection does not log the user out. Risk: XSS can read the tokens, including the long-lived refresh token, so keep a strict
  Content-Security-Policy in view. Browsers without Web Locks refresh unserialised, so a cross-tab refresh-token reuse can still end the session there.
  If storage is blocked or full the tokens stay in memory for that tab only; the store is client-only. A logout during an in-flight refresh wins (the late
  response is dropped). Follow-up: a Next.js BFF that stores the
  refresh token in an HttpOnly cookie.
- Email delivery is not implemented. In `local` the reset link is logged; other profiles log only that a reset was requested.
- Registering a duplicate email returns 409 (reveals that the email exists, and skips the bcrypt work, so timing differs too). Accepted for now; revisit with email verification.
- Access tokens stay valid until they expire (15 min) after logout, password reset or disabling the user. `/api/me` re-checks that the user exists, not that it is enabled. Refresh tokens are revoked immediately.
- Rate limits (in memory, single instance, `auth/domain/RateLimiter` on Caffeine bounded to 10k keys per limiter;
  `AuthRateLimits` holds the policy). Nothing is keyed by email alone, so one address cannot use up another user's allowance:
  - every `/api/auth/**` request per client address (default 60/min, 429 + `Retry-After`), in a filter inside the Spring Security
    chain before bearer authentication, matching the decoded path;
  - login: per email+address 5 / 15 min (cleared on success), per address 20 / 15 min across all emails (a success gives back only
    its own attempt, so logging in to your own account never refills the budget), and a per-email ceiling of 50 / 15 min across all
    addresses to cap distributed guessing. All three are reserved before the password check, so concurrent guesses cannot exceed them;
  - password reset requests: per email+address 3 / hour and a per-email ceiling of 10 / hour; excess is silently ignored (202).
    Limits are configurable under `app.rate-limit.*`. Client addresses are the socket address (IPv6 keyed by /64); behind a proxy set
    `server.forward-headers-strategy` rather than trusting `X-Forwarded-For`.
    Residual risks (accepted for now):
  - The per-email ceilings can still be used to block an account. After about 10 addresses spend the login ceiling (5 per address,
    50 total) the account's logins return 429 for 15 minutes; about 4 addresses spend the reset ceiling (3 per address, 10 total) and
    that account's reset requests are silently dropped for an hour. If both are hit the user has no recovery path until the window passes.
  - IPv6 clients are keyed by /64, but one host with a routed /48 or /56 has thousands of /64s and can reach the ceilings alone.
  - Users behind one shared address (NAT) share a bucket.
  - Counters are bounded to 10k keys per limiter. Spraying more than that many one-off keys can evict counters, which resets those
    limits (more guesses for the attacker, no lockout). The per-address request limit makes this costly but not impossible.
  - A release is not tied to the window it reserved in: a window rollover during the password check gives at most one extra attempt.
    Reservations are not atomic across limiters, so concurrent requests can rarely get a spurious 429 (fails closed).
    Follow-up that closes the ceiling lockout: remember addresses (or a signed device token) with a prior successful login and exempt
    them from the ceilings, or require a CAPTCHA / proof-of-work after failures.
- Reset-link creation and mail sending run on a small executor after the response decision, so response time does not reveal whether
  an account exists (`app.auth.async-mail=false` makes it synchronous, used by tests). If the queue is full the request is dropped silently.
- The frontend clears its session only when the refresh endpoint answers 401; network errors, 429 and 5xx keep the tokens.
- Only the newest password reset link is valid; requesting a new one or completing a reset invalidates the others.
- With cookie/BFF refresh storage, concurrent refreshes from several tabs would be treated as reuse and log the user out; handle that when the BFF lands.
- Expired and revoked token rows are not purged yet.
- No email verification, MFA or social login. Workspace and role claims are added with the workspace milestone.
