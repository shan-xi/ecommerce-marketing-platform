# Implementation Plan — Project Refactoring

**Status:** COMPLETE — implementation delivered, PRD-6 tests passed per owner confirmation, and changes owner-approved on 2026-11-30.

## Objective
Deliver an integrated Docker runtime, remove obsolete phase labels from the product UI, and align project documentation and automated checks.

## Prerequisites
- Owner authorization: satisfied by the explicit implementation request.
- Host app port: selected as 8088, configurable through `APP_PORT`.
- Docker Engine and Docker Compose are required for runtime verification; unavailable in the implementation environment.
- Backend Java/runtime version, profiles, health endpoints, cookie/CSRF settings, and migration startup behavior were inspected before image/config implementation.
- Existing Compose volume key and project name are preserved.

## Phases
| Phase | Scope | Deliverables | Verification | Exit criteria |
|---|---|---|---|---|
| **1 — Docker Deployment Foundation** | Frontend/Backend Dockerfiles, Nginx, Compose services, env example, internal network, health checks, persistence, startup/shutdown behavior | Full stack starts with one Compose command; Nginx serves SPA and proxies API; Docker runtime configuration | Compose config validation; image build; health checks; HTTP/frontend/API proxy; SPA direct-route refresh; login/session/CSRF; migration and persistence/restart tests | Docker runtime works end-to-end without manually starting local Frontend/Backend/DB; no regression to existing data volume; no critical startup/runtime errors |
| **2 — Product UI Cleanup** | Audit visible copy; remove phase/progress labels; refine relevant error, empty, loading, success, placeholder, button and navigation text | Updated UI copy and regression tests | Frontend tests, typecheck, build; manual screen review; search for remaining user-visible Phase labels | No completed implementation-phase labels remain in product UI; meaning remains accurate; behavior and routes unchanged |
| **3 — Documentation & Developer Experience** | README quick start; dev mode guide; Docker deployment/config guide; architecture; testing strategy; scripts docs; troubleshooting; Docker smoke automation | Updated docs and repeatable smoke script/report | Follow docs from clean setup; smoke script runs; all links and commands checked; existing suites pass | Documentation is internally consistent and a developer can use either mode; smoke suite provides clear PASS/FAIL and safe cleanup |

## Phase 1 detailed work
1. Verify POM/runtime and backend configuration.
2. Add Backend multi-stage Dockerfile and non-root runtime.
3. Add Frontend multi-stage Dockerfile (Node build + Nginx runtime).
4. Add Nginx config: SPA fallback, `/api` proxy, verified health route, headers and caching.
5. Extend Compose with services, internal network, health checks, dependencies and preserved DB volume.
6. Add `.env.example`, ensure `.env` ignored, externalize secrets and URLs.
7. Verify same-origin API use, proxy/cookie/CSRF/forwarded headers and auth flows.
8. Validate migrations, database persistence, restart, logs and graceful shutdown.
9. Implement a safe Docker smoke test; isolate disposable data and avoid destructive commands against user data.

## Phase 2 detailed work
1. Inventory product-facing Phase labels and development/progress text.
2. Review copy in campaign coupon, lifecycle, analytics and any additional screens found by a broader audit.
3. Rewrite phase-based error messages into accurate user-facing wording.
4. Distinguish UI strings from internal comments, storage keys, test fixtures and historical docs; retain the latter unless cleanup is justified.
5. Update/add tests to verify the new copy and preserve the existing behavior checks.
6. Run frontend tests, typecheck and production build.

## Phase 3 detailed work
1. Reorder README so Docker quick-start is primary, development setup is retained.
2. Add deployment guide for Docker local mode and configuration.
3. Document environment variable table and safe local defaults.
4. Update architecture diagram and runtime flows.
5. Update test strategy with unit/integration, Docker smoke, Live API and E2E distinctions.
6. Add smoke test entrypoint and report location/format.
7. Check all documentation links and instructions against actual scripts/config.

## Proposed commands
- Integrated runtime: `docker compose up --build`
- Stop without deleting data: `docker compose down`
- Destructive local reset: `docker compose down -v` (clearly warned)
- Frontend development: documented existing Vite command
- Refactor smoke suite: proposed `zsh scripts/test/project-refactor.zsh`

## Risks
- Cookie/CSRF/proxy behavior may differ from Vite origin.
- Vite environment variables are build-time; runtime config must not assume otherwise.
- Compose volume identity can cause apparent data loss if changed.
- Backend health endpoints or graceful-shutdown support may need adaptation.
- Smoke tests may be destructive if not isolated.
- UI strings are covered by tests or may be coupled to selectors; update tests carefully.

## Approval and delivery status
Owner authorization was explicitly provided with the implementation request. All three implementation scopes have been delivered. Final acceptance was granted by the owner on 2026-11-30 after the PRD-6 test pass was confirmed. The original implementation-environment limitations remain documented as historical context in `IMPLEMENTATION_REPORT.md`.
