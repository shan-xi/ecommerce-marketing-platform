# System Automation Test Strategy

## Principles

1. Current repository behavior is the source of truth. Older PRD scenarios are included only if they still exist in the current application.
2. Separate tests by layer: frontend source/logic tests, backend unit/integration tests, HTTP/API regression tests, build gates, and manual/browser/provider checks.
3. API scripts are not the whole automation suite. The default suite runs frontend Node tests and backend Maven tests; build and live API checks are separate gates with prerequisite reporting.
4. No suite should target production. API helpers refuse non-local hosts unless deliberately overridden.
5. Fixture-changing tests are opt-in and documented. In particular, publication API tests require disposable campaigns.

## Entry points

```bash
zsh scripts/test/all.zsh
zsh scripts/test/prd-2.zsh
zsh scripts/test/prd-3.zsh
zsh scripts/test/prd-4.zsh
zsh scripts/test/prd-5.zsh
zsh scripts/test/project-refactor.zsh
```

Add `--api` to run available safe live API suites. Use `--destructive-api` and/or `--fixture-api` only with test fixtures and after reviewing the warnings. Reports are written to `test-results/automation/`.

## PRD coverage map

| Current feature area | Automated coverage | Entry point / evidence | Remaining gap |
|---|---|---|---|
| PRD-2 routing, authentication, admin/member UI regression | Frontend Node regression tests; backend auth/security/refresh and relevant feature integration tests; live auth/audience/campaign API suites optional | `scripts/test/prd-2.zsh`; `scripts/api-tests/suites/phase3-auth-verification.zsh`, phase4, phase5 | No real-browser UI automation; responsive, focus, visual and keyboard acceptance remains manual |
| PRD-2 Audience and Campaign operations | Backend API/integration tests plus live API suites | PRD-2 scope; optional `--api` | API suites create persistent verification records where endpoints lack cleanup |
| PRD-3 Registration, profile, member management | Frontend member tests; backend registration/profile/auth tests | `scripts/test/prd-3.zsh` | Live registration/reset and admin-management workflows lack a dedicated HTTP suite; browser and SMTP verification manual |
| PRD-4 Email authoring, publication, delivery, member experience, analytics | Frontend email/analytics tests; backend campaign email, publication/delivery, experience and analytics integration tests; Phase 8 live API optional | `scripts/test/prd-4.zsh`; optional Phase 8 | SMTP provider E2E, restart recovery, deterministic provider failure injection and full browser journey require further dedicated tests |
| PRD-5 Security and reliability | Frontend Node tests and typecheck/build; PostgreSQL/Testcontainers rate-limit concurrency across independent service instances; fail-closed unit test; normalized reset-key and generic-response API tests; fake SMTP success/transient/permanent/ambiguous/restart matrix; reset-token/session regressions; consent concurrency/skip/recovery tests; metrics with bounded labels; full backend verification; privacy scan | `scripts/test/prd-5.zsh` | **Automated gate passed 2026-11-30** (5 PASS, 0 FAIL, 0 BLOCKED, 1 optional Live API SKIP). Live SMTP provider deliverability, production proxy topology and production failover are not simulated by these tests |
| Cross-system regression | Frontend Node suite; Maven `clean verify`; TypeScript/Vite build when dependencies installed | `scripts/test/all.zsh` | Browser-based end-to-end across UI and backend is not yet implemented |
| PRD-6 integrated Docker runtime | Isolated Compose build/start, container health, Nginx SPA/history fallback, `/api` proxy, CSRF, seeded admin login, auth cookie attributes, authenticated `/me`, refresh-token rotation, logout, and PostgreSQL restart plus ordinary `compose down`/`up` persistence | `zsh scripts/test/project-refactor.zsh` | Requires Docker Compose, curl, and Node.js; this is a runtime smoke suite, not browser E2E or the later PRD-5 Live API suite |

## PRD-6 acceptance status

The owner confirmed the PRD-6 project-refactor test pass and approved the delivered changes on 2026-11-30. The initiative's acceptance record is in [`docs/prd/prd-6-project-refactor/ACCEPTANCE_CRITERIA.md`](../prd/prd-6-project-refactor/ACCEPTANCE_CRITERIA.md). This approval does not imply that browser E2E automation or out-of-scope production deployment checks exist.

## Test layers

- **Frontend tests:** existing Node `node:test` scripts; these are primarily source/contract/regression checks, not browser interaction tests.
- **Backend unit tests:** JUnit tests for services, validators, token and rate-limit logic.
- **Backend integration tests:** Spring/Testcontainers integration tests against PostgreSQL, including database constraints and concurrency where implemented.
- **Live API tests:** curl-based suites that exercise a running local backend and cookie/CSRF/auth boundaries.
- **Build gates:** TypeScript and Vite production build, Maven clean verify.
- **Docker runtime smoke:** `scripts/test/project-refactor.zsh` creates a unique Compose project and its own disposable named volume, overrides the demo password, checks integrated HTTP/auth behavior and DB restart plus ordinary `compose down`/`up` persistence, then removes only that isolated project. It defaults to host port `18088`; set `PROJECT_REFRACTOR_SMOKE_PORT` if needed. It does not use the developer's persistent Compose project/volume.
- **Manual/browser/provider QA:** UI layout/responsive/accessibility, actual SMTP/Gmail delivery, external provider behavior, and any release/compliance checks. Docker smoke is not a substitute for browser E2E.

## Report semantics

- `PASS`: command completed successfully.
- `FAIL`: command/test failed.
- `BLOCKED`: prerequisite unavailable (e.g., Java or frontend dependencies).
- `SKIP`: intentionally not run (e.g., API tests not opted in or fixture IDs absent).

A run with no failures may still be incomplete if it has BLOCKED/SKIP items. Review the summary and logs before declaring a PRD accepted.
