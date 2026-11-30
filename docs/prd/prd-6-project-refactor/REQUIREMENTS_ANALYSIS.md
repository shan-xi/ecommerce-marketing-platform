# Requirements Analysis — Project Refactoring

## Current behavior
- Root `compose.yaml` runs PostgreSQL 18.7 only. It publishes the database port using `POSTGRES_PORT` (default 5432) and uses the named volume `marketing-platform-postgres-data`.
- Frontend is a React 19 / TypeScript / Vite application. `npm run dev` starts Vite; `npm run build` performs TypeScript build and Vite production build.
- Backend is a Spring Boot application built with Maven; the current local workflow starts it separately.
- The frontend API client supports an empty `VITE_API_BASE_URL` fallback, which makes same-origin API proxying a plausible Docker production strategy. This must be confirmed across all API call sites during implementation.
- Current README is heavily organized by historical phases and local setup instructions. It should retain project history but put Docker quick-start and current workflows first.
- User-facing phase labels exist in at least Campaign Coupons, Campaign Lifecycle, and Campaign Analytics. Phase-related internal comments and storage-key names also exist; these are not automatically user-facing and require separate assessment.

## Problem analysis
1. Starting the integrated application requires separate setup/start steps and does not represent a production-like deployment topology.
2. Frontend production build is not currently served by a project Nginx container.
3. API connectivity and browser origin behavior differ between Vite development and production serving unless deliberately configured.
4. Compose lacks Backend and Frontend services, service health dependencies, and integrated runtime checks.
5. Some UI copy reveals internal implementation chronology rather than product terminology.
6. Existing instructions need a clear distinction between developer hot-reload mode and integrated Docker mode.

## Requirements
- Add multi-stage container builds for frontend and backend with small runtime images and non-root execution where feasible.
- Configure Nginx static serving, SPA fallback, `/api/` reverse proxy, appropriate headers, and cache policy.
- Compose services shall use internal DNS/service names, health checks, dependency conditions, persistent PostgreSQL storage, and environment-based configuration.
- Preserve the current Vite workflow.
- Audit visible copy and remove phase/progress text; retain historical documentation and internal references when they have engineering value.
- Add Docker runtime smoke verification and update documentation.

## Scope and non-scope
### In scope
Dockerfiles, Nginx, Compose, environment example, health checks, runtime config, copy review, Docker smoke test, documentation updates, and regression verification.

### Out of scope
Live API testing expansion, browser E2E, business-feature changes, schema changes, scaling, cloud/TLS/CI deployment, and introducing additional infrastructure services.

## Impact analysis
- **Frontend:** production build, same-origin API configuration, direct route refresh, authentication cookie/CSRF, copy and tests.
- **Backend:** container runtime, externalized settings, DB service URL, health/readiness, proxy headers, shutdown behavior.
- **Database:** preserve current named volume and migrations; avoid accidental data reset.
- **Security:** internal-only Backend/DB ports, secrets externalization, cookie flags, Nginx headers, and logging.
- **Testing:** Docker runtime smoke tests plus existing Frontend/Backend suites.
- **Documentation:** root README, PRD index, architecture, testing strategy, and deployment guides.

## Risks and assumptions
- Docker Compose and Docker Engine are available to the developer/tester.
- Existing health endpoints may differ from the proposed paths; implementation must use verified endpoints, not invent routes.
- Cookie Secure/SameSite/CSRF and reverse-proxy headers can cause authentication regressions.
- Frontend build-time variables are not runtime variables; prefer same-origin `/api` proxy configuration.
- Database volume naming must remain stable to avoid appearing to lose local data.
- UI phase strings may be referenced by tests; tests should be updated to assert product copy, not remove coverage.
- Smoke-test data cleanup must not run against a developer's persistent database without explicit safeguards.
