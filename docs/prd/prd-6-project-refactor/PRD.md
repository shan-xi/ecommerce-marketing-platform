# Product Requirements Document — Project Refactoring

**Status:** OWNER-APPROVED — implementation and PRD-6 verification accepted (2026-11-30)  
**Version:** 0.1.0  
**Owner:** Product Owner  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-prd-project-refactor-test-pass.zip`

## Problem and context
The project currently runs the PostgreSQL service in Docker Compose, while the React/Vite frontend and Spring Boot backend are started separately in local development. This is useful for development but does not provide a single-command, production-like local runtime. The product UI also contains a few completed implementation phase labels and phase-specific wording that are no longer meaningful to end users.

## Goals
- Provide a Docker Compose runtime that starts Nginx-served Frontend, Backend, and PostgreSQL together.
- Keep Vite local development available and documented.
- Use Nginx as the sole published application entry point in Docker mode; proxy API traffic to Backend.
- Make the Docker runtime suitable for repeatable smoke checks and subsequent PRD-5 Live API Testing.
- Remove development-phase labels from user-facing UI and review related copy for product clarity.
- Update documentation so setup, testing, and architecture instructions match the resulting project.

## Non-goals
- Implement PRD-5 Live API Testing or a browser E2E framework in this initiative.
- Add Kubernetes, cloud deployment, CI/CD, production domain/TLS provisioning, Redis, or microservices.
- Scale Backend horizontally; retain the current single-instance operational assumption.
- Change business logic, API contracts, database schema, campaign delivery semantics, authentication design, or existing feature behavior.
- Remove historical Phase references from PRDs, implementation reports, test names, migration history, or other engineering records.

## Users and use cases
- **Developer:** starts the whole platform locally with Docker Compose and can still use Vite hot reload for day-to-day UI work.
- **Tester / product owner:** uses one stable URL to manually verify the integrated application and run smoke tests.
- **Demo user:** opens the app without separately starting Frontend, Backend, or Database.

## Functional requirements
### FR-1 Docker runtime
The project shall provide Dockerfiles for Frontend and Backend and a Compose configuration that orchestrates Frontend (Nginx), Backend (Spring Boot), and PostgreSQL.

### FR-2 One-command startup
A documented command shall build and start the complete stack. The proposed command is `docker compose up --build`. The app shall be reachable at the configured host port, proposed as `http://localhost:8088`.

### FR-3 Nginx serving and routing
Nginx shall serve the production frontend build, support SPA history fallback, and reverse-proxy API requests to the Backend service over the internal Docker network.

### FR-4 Service isolation
In Docker mode, Backend and PostgreSQL shall not publish host ports by default. Nginx shall be the only published application entry point. A developer may explicitly opt into local diagnostic port mappings if a documented need exists; this is not the default.

### FR-5 Health and readiness
Compose shall use service health checks and startup dependencies so Backend waits for healthy PostgreSQL and Frontend is not considered ready until its serving container is running. Backend health/readiness shall be checked using supported application endpoints, after verifying those endpoints exist in the baseline.

### FR-6 Persistence
PostgreSQL shall use the existing named volume `marketing-platform-postgres-data` to preserve data across ordinary container recreation. `docker compose down` shall not remove the volume; `docker compose down -v` shall be documented as destructive.

### FR-7 Configuration and secrets
Runtime configuration shall be externalized through environment variables and an `.env` file derived from a tracked `.env.example`. Secrets shall not be embedded in images or committed. Local defaults must be clearly marked development-only.

### FR-8 Authentication compatibility
Docker mode shall preserve login, logout, refresh/session behavior, CSRF protections, protected routes, and cookies. Cookie and forwarded-header behavior must be tested through the Nginx origin.

### FR-9 Development mode
The current Vite dev server workflow and local Backend workflow shall remain supported, with clear setup documentation and no forced migration to Docker for frontend development.

### FR-10 UI copy cleanup
Remove user-facing Phase numbering and obsolete development-progress labels. Review relevant error, empty, loading, success, button, navigation, and placeholder copy. Keep text that conveys meaningful user state or guidance.

### FR-11 Behavior preservation
UI cleanup shall not change business rules, route structure, API payloads, database behavior, or functional access controls.

### FR-12 Documentation
README and supporting project documents shall describe Docker quick start, Vite development, configuration, tests, runtime architecture, and troubleshooting consistently.

### FR-13 Runtime smoke automation
Provide a repeatable smoke test that validates Compose configuration/build/startup, health, frontend serving, SPA routing, API proxy, a minimal authentication flow, and persistence/restart behavior to the extent safe for a disposable test environment.

## Constraints and dependencies
- Existing React, TypeScript, Vite, Spring Boot, Java, Maven, and PostgreSQL versions are retained unless implementation reveals a justified compatibility issue requiring owner review.
- The current PostgreSQL named volume must be preserved.
- Backend runtime configuration, migration execution, health endpoints, cookie settings, CSRF, and proxy headers must be reviewed before finalizing Compose.
- Docker availability is required to run container-based acceptance tests.
- The baseline project is a single Backend instance; this initiative does not introduce multi-instance worker coordination.

## Acceptance criteria
See [Acceptance Criteria](ACCEPTANCE_CRITERIA.md).

## Open questions
1. Confirm host application port `8088` (proposed) or select another port.
2. Decide whether PostgreSQL host-port exposure is disabled by default (recommended) with an optional override for local tooling.
3. Confirm whether a local SMTP test service such as Mailpit is wanted now or deferred; it is not required for this proposal.
4. Confirm whether the smoke suite should use a disposable Compose project/database or the developer's local Compose volume. A disposable isolated environment is recommended for destructive tests.


## Approval and completion

The owner confirmed PRD-6 project-refactor tests passed and approved the delivered changes on 2026-11-30. The initiative is complete and accepted. See `ACCEPTANCE_CRITERIA.md` and `IMPLEMENTATION_REPORT.md` for the acceptance record and verification history.
