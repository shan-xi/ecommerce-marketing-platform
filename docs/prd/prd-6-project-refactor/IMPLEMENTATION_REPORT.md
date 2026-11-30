# PRD-6 Implementation Report — Project Refactoring

**Status:** COMPLETE — owner confirmed PRD-6 test pass and approved changes (2026-11-30)  
**Date:** 2026-11-30  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-project-refactor-test-pass.zip`

## 1. Scope delivered

### Phase 1 — Docker Deployment Foundation

- Added `backend/Dockerfile`: Maven/Java 21 multi-stage build, minimal packaged JAR runtime, non-root UID/GID, bounded JVM memory, and graceful container stop allowance through Compose.
- Added `frontend/Dockerfile`: Node 22 production build and unprivileged Nginx runtime.
- Added `frontend/nginx/default.conf`: SPA history fallback, same-origin `/api/` proxy, verified `/readyz`, `/livez`, and `/actuator/health` proxy routes, health endpoint, and static asset caching.
- Extended `compose.yaml` to orchestrate PostgreSQL 18.7, Backend, and Nginx Frontend on a private bridge network. Only Frontend publishes a host port (`APP_PORT`, default `8088`); Backend and PostgreSQL are internal-only by default.
- Preserved Compose project name `ecommerce-marketing-platform`, the `marketing-platform-postgres-data` volume key, PostgreSQL 18.7 image, and its `/var/lib/postgresql` mount. Ordinary `down` does not remove the volume.
- Added opt-in `compose.dev.yaml` to publish PostgreSQL on loopback for Vite + host-Backend development.
- Added Docker environment overrides for container DNS, frontend origin, local profile, JWT, SMTP, campaign email, trusted proxy CIDRs, and local public URLs. The tracked `.env.example` contains development-only placeholders; `.env` remains ignored.
- Backend health check uses the existing Spring Boot readiness probe path `/readyz`; no new application endpoint or API contract was introduced.

### Phase 2 — Product UI Cleanup

- Removed the Phase 6 eyebrow label from Campaign Coupons.
- Renamed the Phase 7 lifecycle heading to “Message & Publication”.
- Replaced phase-specific unsupported-status copy with “Message and publication controls are unavailable for this campaign status.”
- Removed the Phase 9 eyebrow label from Campaign Analytics.
- Added frontend source regression tests for these user-facing strings. Historical phase references, session-storage keys, comments, tests and engineering documents remain intact.

### Phase 3 — Documentation & Developer Experience

- Reordered root README around integrated Docker quick start, runtime architecture, environment configuration, Vite development, tests, troubleshooting, and project references.
- Updated current architecture, testing strategy, documentation hub, PRD index, and PRD-6 planning/status documents.
- Added `scripts/test/project-refactor.zsh`, which uses a unique Compose project and disposable project-scoped volume. It validates Compose config/build/startup, service health, Nginx SPA serving and history fallback, API proxy, CSRF bootstrap and rejection of missing CSRF tokens, seeded admin login, CSRF/auth cookie attributes, authenticated `/me`, refresh-token rotation, CSRF-protected logout, PostgreSQL container-restart and ordinary `compose down`/`up` persistence, and backend readiness recovery. Cleanup removes only the smoke project's containers and volume.

## 2. Important implementation decisions

| Decision | Implementation |
|---|---|
| Host URL | `http://localhost:8088` by default; change with `APP_PORT` |
| Host port exposure | Nginx only; Backend and PostgreSQL are not published |
| PostgreSQL local tooling | Explicit `compose.dev.yaml` override, loopback-bound |
| Database persistence | Existing volume key and Compose project name retained |
| Docker browser origin | `http://localhost:8088` by default; configurable |
| Docker cookie mode | Existing `local` profile for localhost HTTP; Secure cookies remain enabled in the base profile and must be used for HTTPS deployment |
| Mailpit | Deferred; no additional service added |
| Smoke isolation | Unique Compose project and its own disposable volume; no use of developer DB volume |
| Backend scale | Single instance retained; no horizontal scaling or worker coordination changes |

## 3. Verification evidence

The implementation environment has Java 21, Node.js 22, and npm available, but **does not have the Docker CLI or Docker Compose plugin**. Therefore Docker-dependent acceptance criteria cannot honestly be marked passed here.

| Check | Result | Evidence / limitation |
|---|---|---|
| Source inspection of Java/runtime, profiles, health endpoints, cookie/CSRF and migration config | PASS | Existing POM is Java 21 / Spring Boot 4.2.0; `/readyz`, `/livez`, `/actuator/health`, local cookie profile and Flyway startup were inspected |
| Compose config / Docker image build / integrated startup | BLOCKED | `docker: command not found` in implementation environment |
| Docker HTTP, auth, CSRF, cookie and persistence smoke | BLOCKED | Run `zsh scripts/test/project-refactor.zsh` on a Docker-enabled machine |
| Frontend Node regression tests | PASS | `npm test`: 66 passed, 0 failed, including four new PRD-6 UI-copy regression checks |
| Compose YAML syntax and topology assertions | PASS (limited) | Both Compose YAML files parse with PyYAML; static checks confirm only Frontend publishes a port and health dependencies/volume key are present. This does not replace `docker compose config` |
| Changed documentation local links | PASS | Relative Markdown links in updated README, architecture, testing, operations, and PRD-6 documents resolve |
| Smoke script shell syntax | PASS (limited) | `bash -n` accepted its Bash-compatible syntax; zsh itself is unavailable, so a native zsh parse/run remains pending |
| Frontend dependency installation | BLOCKED | `npm ci --no-audit --no-fund` exceeded the 120-second execution window; the environment could not complete dependency installation |
| Frontend TypeScript / Vite production build | BLOCKED | `npm run typecheck` reports missing React/Node type modules because dependency installation did not complete; production build was not run |
| Backend Maven clean verify | BLOCKED | Maven wrapper was made executable but could not download Maven 3.10.2 because `dlcdn.apache.org` DNS/network access is unavailable |
| Docker CLI / Compose / smoke test | BLOCKED | Docker and zsh are not installed in the implementation environment |

No Docker startup, browser login, migration execution, persistence check, or container security check is represented as passed by this report.

## 4. Owner-run verification

On a machine with Docker Engine and Compose plugin:

```bash
cp .env.example .env
# Optional: set DEMO_SEED_PASSWORD in .env for manual demo login.
docker compose config
docker compose up --build -d --wait
docker compose ps
curl --fail http://localhost:8088/
curl --fail http://localhost:8088/readyz
curl --fail http://localhost:8088/api/v1/auth/csrf
zsh scripts/test/project-refactor.zsh
```

Then open `http://localhost:8088`, verify Admin and Member login, refresh a protected route, refresh the session, and logout. Use the same `localhost` hostname consistently so cookie origin behavior is not confused by switching to `127.0.0.1`.

To preserve normal local data:

```bash
docker compose down
```

Only for a deliberately disposable normal project database:

```bash
docker compose down -v
```

The smoke script's own isolated project is automatically removed with its own volume. Do not manually substitute the normal project name into its cleanup commands.

## 5. Known limitations

- Docker build/runtime and container-level least-privilege behavior still require verification on a Docker-enabled host.
- The smoke suite exercises the HTTP authentication lifecycle using a temporary demo seed password, but it is not a real browser E2E suite.
- The local profile is for HTTP localhost demonstration only. No TLS, production secret provisioning, or production deployment configuration is included.
- Existing single-Backend operational constraints remain unchanged.
- Live API Testing expansion remains outside this initiative.

### Docker build-context correction (2026-11-30)

The backend image build now matches the Compose build context (`./backend`). The Dockerfile uses the Maven executable supplied by the `maven:3.9.9-eclipse-temurin-21` builder image and copies `pom.xml` and `src/` from that context. It no longer attempts to copy the root-level `.mvn/` directory or `mvnw`, which are outside the backend build context.

Validation: Dockerfile and Compose paths were inspected and aligned. A Docker image build still needs to be run in an environment with Docker Engine and registry access.


## 6. Subsequent owner verification and acceptance (2026-11-30)

After the implementation report above was prepared, the owner tested the `prd-6-project-refactor` delivery, confirmed **test pass**, and explicitly approved the changes. This subsequent owner confirmation closes the PRD-6 acceptance gate and supersedes the earlier pending-acceptance status.

The implementation environment's original limitations in Section 3 are retained as historical evidence: Docker, zsh, dependency installation, and Maven verification were unavailable or blocked in that environment at the time. The owner-confirmed test pass was performed subsequently; detailed terminal output was not supplied with this documentation update, so no additional command-by-command results are fabricated here.

**Final decision:** PRD-6 Project Refactoring is **OWNER-APPROVED / ACCEPTED / COMPLETE** as of 2026-11-30.
