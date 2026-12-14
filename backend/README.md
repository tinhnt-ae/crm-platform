# Backend

Kotlin + Spring Boot (Gradle Kotlin DSL, Java 21 toolchain), PostgreSQL, Flyway, springdoc OpenAPI.
Base package: `com.crmplatform`, one package per CRM module (`api/`, `domain/`, `infrastructure/`).

## Run (two ways)

Copy `.env.example` to `.env` at the repo root if you want non-default DB settings.

**A. Everything in Docker** (DB + backend):

```bash
docker compose --profile full up --build      # from repo root; stop with: docker compose --profile full down
```

**B. DB in Docker, backend local** (for development):

```bash
docker compose up -d db                       # from repo root
cd backend && ./gradlew bootRun               # uses the `local` Spring profile
```

Either way: health `http://localhost:8080/actuator/health`, Swagger UI `http://localhost:8080/swagger-ui.html` (public only in the `local` profile).

## Commands (run in `backend/`)

```bash
./gradlew build                               # compile + tests + lint
./gradlew test                                # tests (needs Docker for Testcontainers)
./gradlew test --tests 'com.crmplatform.CrmApplicationTests'   # a single test class
./gradlew ktlintFormat                        # auto-format
./gradlew ktlintCheck detekt                  # lint
```

## Notes

- Schema changes: add a new `src/main/resources/db/migration/V<n>__<name>.sql`; never edit an applied one.
- ktlint is pinned to 1.8.0 and its Kotlin to 2.2.21 in `build.gradle.kts` (see the comment there); keep both when upgrading.
- Security is deny-by-default. Public: `/actuator/health/**`, the auth endpoints (register, login, password reset) and, in the `local` profile only, Swagger UI and `/v3/api-docs`.
