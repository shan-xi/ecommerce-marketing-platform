# Acceptance Criteria — Project Refactoring

**Status:** Proposed checklist; not yet verified.

## Phase 1 — Docker Deployment Foundation
- [ ] **REF-1-01** `docker compose config` succeeds with documented configuration.
- [ ] **REF-1-02** `docker compose up --build` builds and starts the complete stack.
- [ ] **REF-1-03** Frontend is reachable at the agreed host URL (proposed `http://localhost:8088`).
- [ ] **REF-1-04** Nginx serves the production SPA build.
- [ ] **REF-1-05** API requests through same-origin `/api` are proxied to Backend successfully.
- [ ] **REF-1-06** Backend is not exposed on a host port by default.
- [ ] **REF-1-07** PostgreSQL is not exposed on a host port by default.
- [ ] **REF-1-08** Backend waits for PostgreSQL readiness and starts successfully.
- [ ] **REF-1-09** Verified Backend readiness/liveness checks pass through configured routes.
- [ ] **REF-1-10** Direct navigation and refresh of representative SPA routes returns the app, not Nginx 404.
- [ ] **REF-1-11** Login and protected routes work through Nginx.
- [ ] **REF-1-12** Logout and refresh/session behavior work through Nginx.
- [ ] **REF-1-13** CSRF protections and cookie attributes behave correctly in local Docker HTTP mode.
- [ ] **REF-1-14** Existing Flyway migration startup succeeds.
- [ ] **REF-1-15** PostgreSQL uses the existing named volume.
- [ ] **REF-1-16** Ordinary `docker compose down` preserves DB volume/data.
- [ ] **REF-1-17** Container recreation/restart preserves DB data.
- [ ] **REF-1-18** Environment secrets are not embedded in images or tracked files.
- [ ] **REF-1-19** Containers run with least privilege/non-root where supported.
- [ ] **REF-1-20** Startup and shutdown produce no critical runtime errors.
- [ ] **REF-1-21** Existing Vite development workflow still works.

## Phase 2 — Product UI Cleanup
- [ ] **REF-2-01** No completed development Phase numbers/labels remain visible in product UI.
- [ ] **REF-2-02** Campaign Coupons copy no longer shows Phase 6.
- [ ] **REF-2-03** Campaign Message/Publication copy no longer shows Phase 7.
- [ ] **REF-2-04** Campaign Analytics copy no longer shows Phase 9.
- [ ] **REF-2-05** Phase-specific unsupported-action text is replaced with accurate product wording.
- [ ] **REF-2-06** Broader copy audit finds no other development-progress labels in user-facing screens.
- [ ] **REF-2-07** Empty/loading/error/success states remain accurate and understandable.
- [ ] **REF-2-08** Routes, business behavior, API contract and authorization are unchanged.
- [ ] **REF-2-09** Frontend tests pass.
- [ ] **REF-2-10** Typecheck and production build pass.

## Phase 3 — Documentation & Developer Experience
- [ ] **REF-3-01** Root README puts Docker quick start first.
- [ ] **REF-3-02** Vite development setup remains documented.
- [ ] **REF-3-03** Docker start/stop/reset, ports, volumes, configuration and troubleshooting are documented.
- [ ] **REF-3-04** Architecture docs reflect Nginx, Backend and PostgreSQL container topology.
- [ ] **REF-3-05** Testing strategy distinguishes Docker smoke, Live API and browser E2E tests.
- [ ] **REF-3-06** Smoke test is runnable and reports actionable PASS/FAIL.
- [ ] **REF-3-07** Smoke test uses safe isolation and does not delete developer data by default.
- [ ] **REF-3-08** Documentation links and commands are verified.
- [ ] **REF-3-09** Existing PRD 2–5 regression tests pass.

## Test evidence
Evidence will be added after implementation: commands, result summaries, generated report locations, manual verification notes, and any limitations. No acceptance item is considered passed based solely on planned behavior.

## Known limitations / follow-ups
- Live API testing is planned as a separate subsequent initiative after this refactor.
- Browser E2E automation is not included.
- TLS, production deployment, CI/CD and horizontal scaling are out of scope.

## Acceptance decision
**Pending owner approval and implementation verification.**
