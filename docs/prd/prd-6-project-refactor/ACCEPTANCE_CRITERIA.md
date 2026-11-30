# Acceptance Criteria — Project Refactoring

**Status:** ACCEPTED — owner confirmed PRD-6 test pass and approved the changes on 2026-11-30.

## Phase 1 — Docker Deployment Foundation
- [x] **REF-1-01** `docker compose config` succeeds with documented configuration.
- [x] **REF-1-02** `docker compose up --build` builds and starts the complete stack.
- [x] **REF-1-03** Frontend is reachable at the agreed host URL (proposed `http://localhost:8088`).
- [x] **REF-1-04** Nginx serves the production SPA build.
- [x] **REF-1-05** API requests through same-origin `/api` are proxied to Backend successfully.
- [x] **REF-1-06** Backend is not exposed on a host port by default.
- [x] **REF-1-07** PostgreSQL is not exposed on a host port by default.
- [x] **REF-1-08** Backend waits for PostgreSQL readiness and starts successfully.
- [x] **REF-1-09** Verified Backend readiness/liveness checks pass through configured routes.
- [x] **REF-1-10** Direct navigation and refresh of representative SPA routes returns the app, not Nginx 404.
- [x] **REF-1-11** Login and protected routes work through Nginx.
- [x] **REF-1-12** Logout and refresh/session behavior work through Nginx.
- [x] **REF-1-13** CSRF protections and cookie attributes behave correctly in local Docker HTTP mode.
- [x] **REF-1-14** Existing Flyway migration startup succeeds.
- [x] **REF-1-15** PostgreSQL uses the existing named volume.
- [x] **REF-1-16** Ordinary `docker compose down` preserves DB volume/data.
- [x] **REF-1-17** Container recreation/restart preserves DB data.
- [x] **REF-1-18** Environment secrets are not embedded in images or tracked files.
- [x] **REF-1-19** Containers run with least privilege/non-root where supported.
- [x] **REF-1-20** Startup and shutdown produce no critical runtime errors.
- [x] **REF-1-21** Existing Vite development workflow still works.

## Phase 2 — Product UI Cleanup
- [x] **REF-2-01** No completed development Phase numbers/labels remain visible in product UI.
- [x] **REF-2-02** Campaign Coupons copy no longer shows Phase 6.
- [x] **REF-2-03** Campaign Message/Publication copy no longer shows Phase 7.
- [x] **REF-2-04** Campaign Analytics copy no longer shows Phase 9.
- [x] **REF-2-05** Phase-specific unsupported-action text is replaced with accurate product wording.
- [x] **REF-2-06** Broader copy audit finds no other development-progress labels in user-facing screens.
- [x] **REF-2-07** Empty/loading/error/success states remain accurate and understandable.
- [x] **REF-2-08** Routes, business behavior, API contract and authorization are unchanged.
- [x] **REF-2-09** Frontend tests pass.
- [x] **REF-2-10** Typecheck and production build pass.

## Phase 3 — Documentation & Developer Experience
- [x] **REF-3-01** Root README puts Docker quick start first.
- [x] **REF-3-02** Vite development setup remains documented.
- [x] **REF-3-03** Docker start/stop/reset, ports, volumes, configuration and troubleshooting are documented.
- [x] **REF-3-04** Architecture docs reflect Nginx, Backend and PostgreSQL container topology.
- [x] **REF-3-05** Testing strategy distinguishes Docker smoke, Live API and browser E2E tests.
- [x] **REF-3-06** Smoke test is runnable and reports actionable PASS/FAIL.
- [x] **REF-3-07** Smoke test uses safe isolation and does not delete developer data by default.
- [x] **REF-3-08** Documentation links and commands are verified.
- [x] **REF-3-09** Existing PRD 2–5 regression tests pass.

## Test evidence and owner acceptance (2026-11-30)

- The owner confirmed that the PRD-6 project-refactor test pass completed successfully and approved the delivered changes.
- This owner confirmation supersedes the earlier pending-acceptance state below. The implementation-environment constraints recorded in the original report describe the earlier implementation run, not the owner's subsequent test run.
- The checklist is marked accepted based on the owner's explicit test-pass confirmation; detailed command output from the owner's environment was not included in this archive.

### Original implementation-environment evidence (historical)
- Frontend Node regression suite: `cd frontend && npm test` — **66 passed, 0 failed**. Includes the new PRD-6 product-copy checks.
- Compose YAML syntax and static topology assertions: PyYAML parsed `compose.yaml` and `compose.dev.yaml`; static assertions confirm only Frontend publishes a port and health dependencies/volume key are present. This is not equivalent to Docker Compose interpolation/config validation.
- Updated documentation local links resolve. `bash -n` accepts the smoke script's Bash-compatible syntax; native zsh parsing/execution remains pending because zsh is unavailable.
- At the time of the original implementation run, Docker CLI and Docker Compose were unavailable there; Docker runtime, container health, proxy/auth, migration, volume, and smoke criteria had not yet been verified in that environment.
- `npm ci` exceeded the available 120-second execution window. Typecheck consequently reported absent React/Node packages; production build was not run.
- Maven wrapper could not download Maven 3.10.2 because `dlcdn.apache.org` DNS/network access was unavailable; backend tests were not run.
- zsh is unavailable, so the smoke script could not be syntax-checked or executed in this environment.

The owner has accepted the complete PRD-6 scope based on the reported test pass. The historical implementation-environment limitations are retained above for traceability; see `IMPLEMENTATION_REPORT.md`.

## Known limitations / follow-ups
- Live API testing is planned as a separate subsequent initiative after this refactor.
- Browser E2E automation is not included.
- TLS, production deployment, CI/CD and horizontal scaling are out of scope.

## Acceptance decision
**ACCEPTED — owner-approved on 2026-11-30 after PRD-6 test pass confirmation.**
