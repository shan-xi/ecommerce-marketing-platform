# E-commerce Marketing Platform

This repository is a full-stack demonstration of an e-commerce marketing platform. It brings together campaign management, audience targeting, member experiences, coupon distribution, engagement tracking, and campaign analytics in one coherent product workflow.

The project began with a focused campaign-and-coupon engagement use case. As the product evolved, it grew into a more complete demonstration of the capabilities that surround a marketing campaign: member identity and lifecycle, an Admin Portal, a Member Storefront, asynchronous message delivery, optional marketing email, operational controls, security boundaries, and reporting. The result is presented as a coherent, standalone software project with an end-to-end product workflow.

## Product capabilities

The central product journey is:

**Define an audience → Create a campaign → Publish → Deliver messages → Engage with a landing page → Claim coupons → Review analytics**

### Admin Portal

Administrators can:

- Create and manage reusable audience segments using supported member attributes and rules.
- Create and maintain campaigns, configure campaign messages and coupons, and publish or pause campaigns.
- Review campaign delivery progress and retry eligible failed in-app delivery jobs.
- Manage member accounts, search and inspect member records, and enable or disable accounts.
- Review campaign and coupon analytics, including engagement and claim summaries.
- Configure optional campaign marketing email and review its independent delivery status.

### Member Storefront

Members and public visitors can:

- Browse public campaign landing pages.
- Register, sign in, recover a password, and manage their own profile.
- View campaign messages in a personal inbox.
- Browse available coupons and claim eligible coupons.
- Review their own coupon claims.
- Manage marketing-email preferences and unsubscribe from campaign marketing email.

### Campaign delivery channels

In-app Inbox delivery is the core campaign channel. Campaign marketing email is implemented as an optional, independently managed channel with explicit member consent, unsubscribe handling, separate delivery state, and provider-acceptance reporting.

Campaign email sending is **disabled by default** (`CAMPAIGN_EMAIL_SENDING_ENABLED=false`). Production sending is not implied by the existence of the feature: sender/provider configuration, legal and compliance review, retention policy, operational capacity, and other release gates must be completed before enabling it in a production environment. See the [PRD-4 implementation and release boundary](docs/prd/prd-4-email-push/README.md).

## Product requirements evolution

The project is documented as a sequence of product initiatives. Each PRD folder preserves the scope, decisions, implementation notes, and acceptance evidence for that stage; shared architecture, database, and API documents describe the current system.

| Initiative | What it added |
|---|---|
| [PRD-1 — MVP](docs/prd/prd-1-mvp/README.md) | Established the campaign-and-coupon foundation: identity, audience segmentation, campaign lifecycle, in-app messaging, coupon claims, engagement events, and analytics. |
| [PRD-2 — UI Refactor](docs/prd/prd-2-ui-refactor/README.md) | Evolved the single-page application into distinct Admin Portal and Member Storefront experiences, with navigation and usability refinements. |
| [PRD-3 — Member Management](docs/prd/prd-3-memebr-management/README.md) | Added member self-registration, password recovery, profile capabilities, and Admin member management. |
| [PRD-4 — Campaign Email Push](docs/prd/prd-4-email-push/README.md) | Added an optional campaign marketing-email channel alongside Inbox delivery, with consent, unsubscribe, independent delivery operations, and status reporting. Production sending remains gated. |
| [PRD-5 — Security & Reliability Refinement](docs/prd/prd-5-security-reliability-refinement/README.md) | Added focused protections and reliability work, including database-backed rate limiting, asynchronous password-reset email delivery, and campaign-email consent/send coordination. Automated test gate passed on 2026-11-30 (5 PASS, 0 FAIL, 0 BLOCKED, 1 optional Live API SKIP). |
| [PRD-6 — Project Refactoring](docs/prd/prd-6-project-refactor/README.md) | Consolidated the local runtime into Docker Compose with Nginx routing, preserved the Vite hot-reload workflow, improved project documentation, and added isolated Docker runtime smoke automation. Owner-approved and accepted. |

For the full history and status, see the [PRD index](docs/prd/README.md) and [Product Roadmap](docs/product/PRODUCT_ROADMAP.md).

## Architecture

The system uses a **modular monolith**: one Spring Boot backend deployment, organized into business modules with explicit responsibilities and application-level boundaries. It deliberately avoids introducing microservices or infrastructure that the current product does not need.

<details>
<summary>Logical architecture</summary>

```mermaid
flowchart TB
  subgraph Client[Browser — React + TypeScript SPA]
    Admin[Admin Portal]
    Member[Member Storefront]
    Public[Public Campaign Pages]
  end

  Admin -->|REST / cookies / CSRF| API[Spring Boot REST API]
  Member -->|REST / cookies / CSRF| API
  Public -->|REST| API

  subgraph App[Spring Boot Modular Monolith]
    Identity[Identity]
    MemberModule[Member]
    Audience[Audience]
    Campaign[Campaign]
    Message[In-app Messaging]
    Coupon[Coupon]
    Engagement[Engagement]
    Email[Campaign Email]
    Analytics[Analytics]
  end

  API --> Identity
  API --> MemberModule
  API --> Audience
  API --> Campaign
  API --> Message
  API --> Coupon
  API --> Engagement
  API --> Email
  API --> Analytics

  App --> DB[(PostgreSQL)]
  Workers[Database-backed workers] --> DB
  Workers --> Message
  Workers --> Email
```

</details>

### Notable engineering decisions

- **Clear module ownership:** identity, member, audience, campaign, message, coupon, engagement, email, and analytics have distinct responsibilities. Cross-module operations use application-level capabilities rather than reaching into another module's repositories.
- **PostgreSQL as the source of truth:** campaign state, audience snapshots, coupon inventory and claims, member preferences, delivery jobs, and analytics events are persisted in PostgreSQL. Constraints and transactions protect important invariants.
- **Transactional coupon claims:** inventory reservation and claim creation are coordinated in a database transaction. Idempotency keys and database uniqueness constraints protect against duplicate submissions and concurrent claims.
- **Immutable publication audience:** publication persists the audience snapshot used by campaign delivery, so later member attribute changes do not silently change the published recipient set.
- **Database-backed asynchronous work:** in-app delivery, campaign email, and password-reset email use persisted jobs/outbox-style processing rather than making the initiating HTTP request wait for all downstream work. Retry and recovery behavior is documented per workflow.
- **Cookie-based browser security:** access and refresh tokens are carried in `HttpOnly` cookies, refresh tokens rotate and can be revoked, and state-changing browser requests are protected by CSRF checks. Admin and Member authorization boundaries are enforced by the backend.
- **Consent-aware email:** campaign email is independent of Inbox delivery. Consent is checked before sending, unsubscribe is supported, and provider acceptance is not represented as proof of inbox delivery or reading.
- **Single deployable backend:** the current Compose topology runs one backend instance. Multi-instance worker coordination, Kubernetes, and production cloud deployment are not claimed as implemented capabilities.

For implementation detail, see [System Architecture](docs/architecture/ARCHITECTURE.md), [Backend Module Design](docs/architecture/MODULE_DESIGN.md), [Security Design](docs/architecture/SECURITY_DESIGN.md), [Database Design](docs/database/DATABASE_DESIGN.md), and the [ERD](docs/database/ERD.md).

## Technology stack

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Backend | Java 21, Spring Boot 4 |
| Database | PostgreSQL 18 |
| Database migrations | Flyway |
| Security | Spring Security, JWT access/refresh cookies, CSRF protection |
| Web serving / reverse proxy | Nginx |
| Local orchestration | Docker Engine and Docker Compose |
| Automated tests | Node.js `node:test`, JUnit, Spring Test, Testcontainers, shell-based API and runtime smoke suites |

## Development

### Prerequisites

For the local Vite + Spring Boot workflow:

- JDK 21
- Node.js 22.12 or newer
- npm
- Docker Engine and Docker Compose plugin (for the local PostgreSQL service)
- macOS users can run the repository's helper and test scripts with `zsh`

For the integrated Docker workflow, Docker Engine and Docker Compose plugin v2.20 or newer are required. The backend image and frontend image are built by Compose.

### Option A — Local development with Vite hot reload

This workflow runs PostgreSQL in Docker while running Spring Boot and Vite directly on the host. It is the recommended workflow for day-to-day development.

1. Create the local environment file:

   ```zsh
   cp .env.example .env
   ```

   `.env.example` contains disposable development defaults. Keep `.env` local and replace the example secrets if using anything beyond an isolated local environment.

2. Start PostgreSQL and publish it only to the local machine:

   ```zsh
   docker compose -f compose.yaml -f compose.dev.yaml up -d postgres
   ```

   PostgreSQL is available at `localhost:5432` by default (`POSTGRES_PORT` can change the host port).

3. In a terminal at the repository root, load `.env` and start Spring Boot:

   ```zsh
   set -a
   source .env
   set +a

   ./scripts/dev/run-backend.zsh
   ```

   The helper performs a clean Maven compile before starting the application. Backend URL: `http://localhost:8080`.

4. In a second terminal, install frontend dependencies and start Vite:

   ```zsh
   cd frontend
   npm ci
   npm run dev
   ```

   Open `http://localhost:5173`. Vite proxies `/api` and `/actuator` requests to the local backend at `http://localhost:8080`.

5. Useful local endpoints:

   | Service | URL |
   |---|---|
   | Vite frontend | `http://localhost:5173` |
   | Spring Boot backend | `http://localhost:8080` |
   | Backend readiness | `http://localhost:8080/readyz` |
   | Backend liveness | `http://localhost:8080/livez` |
   | Actuator health | `http://localhost:8080/actuator/health` |
   | API base path | `http://localhost:8080/api/v1` |
   | PostgreSQL | `localhost:5432` |

   Main UI routes are `/` (public storefront), `/admin` (Admin Portal), and `/member` (Member Storefront).

   Stop the host processes with `Ctrl-C`. Stop PostgreSQL with `docker compose stop postgres` when it is no longer needed.

### Option B — Run the complete system with Docker Compose

This workflow builds and runs Nginx, the React production build, Spring Boot, and PostgreSQL together. Only Nginx is published to the host.

1. Create `.env` if it does not exist:

   ```zsh
   cp .env.example .env
   ```

2. Build and start the complete stack:

   ```zsh
   docker compose up --build -d --wait
   docker compose ps
   ```

3. Open `http://localhost:8088`.

   | Component | Address | Host access |
   |---|---|---|
   | Nginx + React SPA | `http://localhost:8088` | Published as host port `8088` by default (`APP_PORT`) |
   | Spring Boot backend | `backend:8080` inside Compose | Internal only; proxied by Nginx |
   | PostgreSQL | `postgres:5432` inside Compose | Internal only by default |

   Nginx serves the SPA and proxies `/api/*`, `/readyz`, `/livez`, and `/actuator/health` to the backend. Browser API requests use the same origin, so cookies and CSRF headers stay on the application origin.

   Main UI routes: `http://localhost:8088/` (public storefront), `http://localhost:8088/admin` (Admin Portal), and `http://localhost:8088/member` (Member Storefront).

4. Check service health and logs:

   ```zsh
   docker compose ps
   curl --fail http://localhost:8088/readyz
   curl --fail http://localhost:8088/livez
   curl --fail http://localhost:8088/actuator/health
   docker compose logs --tail=200 frontend backend postgres
   ```

5. Stop the stack:

   ```zsh
   docker compose down
   ```

   `docker compose down` preserves the PostgreSQL named volume. **Do not use `docker compose down -v` unless you intentionally want to delete the local database and all its data.**

To connect a host-side database client while using the full Docker stack, use the development override to publish PostgreSQL on loopback only:

```zsh
docker compose -f compose.yaml -f compose.dev.yaml up -d postgres
```

See the [Docker Local Runtime Guide](docs/operations/DOCKER_LOCAL_RUNTIME.md) for configuration, health checks, troubleshooting, and the runtime topology.

### Configuration notes

- `.env.example` is the tracked local configuration template; `.env` is ignored by Git.
- `APP_PORT` controls the host port for the integrated Nginx entry point (default `8088`).
- `POSTGRES_PORT` controls the optional host-side PostgreSQL port in `compose.dev.yaml` (default `5432`).
- The host-run backend uses `SPRING_DATASOURCE_URL`; the Compose backend uses `SPRING_DATASOURCE_URL_DOCKER`, where the database host is the Compose service name `postgres`.
- When changing `APP_PORT`, keep `DOCKER_FRONTEND_ORIGIN`, `APP_PUBLIC_BASE_URL_DOCKER`, and `CAMPAIGN_PUBLIC_BASE_URL_DOCKER` aligned with the new browser origin.
- SMTP configuration is optional for local email testing. Campaign email sending remains disabled unless explicitly enabled.
- The example JWT key, database password, and demo credentials are for local development only. They must not be reused in a shared or production environment.

## Testing and verification

The project uses several complementary test layers. Source-level tests, integration tests, live API checks, and Docker runtime smoke tests cover different things; none should be mistaken for complete browser-based end-to-end coverage.

### Core checks

Run from the repository root unless noted otherwise:

| Command | Purpose |
|---|---|
| `cd frontend && npm test` | Runs frontend Node.js regression/contract tests. |
| `cd frontend && npm run typecheck` | Runs the TypeScript project typecheck. |
| `cd frontend && npm run build` | Creates the production Vite build (including TypeScript build checks). |
| `./mvnw -f backend/pom.xml clean verify` | Runs backend Maven tests and verification, including PostgreSQL/Testcontainers tests where configured; Docker is required for Testcontainers. |
| `zsh scripts/test/all.zsh` | Runs the project-wide automated test orchestration for the existing PRD-2 through PRD-5 suites. |
| `zsh scripts/test/project-refactor.zsh` | Builds and tests an isolated integrated Docker runtime, including health, SPA routing, API proxy, CSRF/authentication, refresh/logout, and PostgreSQL persistence checks. |

For focused regression runs, use `zsh scripts/test/prd-2.zsh`, `prd-3.zsh`, `prd-4.zsh`, or `prd-5.zsh`. These commands are orchestrators; review the output summary rather than assuming that a command with no visible failure ran every optional check.

### Live API verification

The curl-based suites under `scripts/api-tests/` verify selected HTTP workflows against a running local backend. For example:

```zsh
zsh scripts/api-tests/suites/phase3-auth-verification.zsh
zsh scripts/api-tests/suites/phase4-audience-verification.zsh
zsh scripts/api-tests/suites/phase5-campaign-verification.zsh
```

Some later suites require disposable campaign/member fixtures. Some suites create persistent verification records or change campaign lifecycle state. Read [`scripts/api-tests/README.md`](scripts/api-tests/README.md) and [`scripts/README.md`](scripts/README.md) before running fixture-dependent or destructive options. Never point these scripts at production data.

Test orchestration writes its summary and individual logs under `test-results/automation/`. Review `PASS`, `FAIL`, `BLOCKED`, and `SKIP` statuses; a run with no failures may still be incomplete if a step was blocked or intentionally skipped.

### Known verification boundaries

- Frontend Node tests are regression/contract tests, not real browser interaction tests.
- The Docker runtime smoke suite exercises HTTP behavior through Nginx, but it is not a browser E2E suite.
- PRD-4's recorded verification includes 62/62 frontend Node tests, but its backend integration tests, SMTP/provider end-to-end checks, and production release gates are not recorded as completed in the implementation report.
- SMTP/provider delivery, responsive visual QA, keyboard/accessibility review, and production readiness require separate manual or environment-specific verification.
- PRD-5 automated test gate passed on 2026-11-30: frontend Node tests, frontend typecheck/build, focused backend tests, backend Maven `clean verify`, and security log scan all passed. Optional Live API suites were skipped; live SMTP-provider deliverability and production readiness are not implied.
- Production campaign email remains gated and disabled by default.

See the [Automation Test Strategy](docs/testing/AUTOMATION_TEST_STRATEGY.md) for the full coverage matrix and limitations.

## Repository layout

```text
backend/                  Java/Spring Boot modular monolith, Flyway migrations, JUnit tests
frontend/                 React + TypeScript + Vite SPA and Node.js regression tests
compose.yaml              Integrated Nginx + Backend + PostgreSQL runtime
compose.dev.yaml          Optional loopback-only PostgreSQL host-port mapping
scripts/dev/              Local backend development helpers
scripts/test/             Test orchestration and isolated Docker runtime smoke test
scripts/api-tests/        Opt-in live HTTP/API verification suites
docs/
  product/                Product overview, roadmap, and change process
  prd/                    Historical product requirements and initiative records
  architecture/           Current architecture, module boundaries, and security design
  database/               Database design and ERD
  api/                    API specification and OpenAPI contract
  operations/              Local Docker runtime guide
  testing/                 Automation strategy and coverage boundaries
.env.example               Local development configuration template
```

## Documentation index

- Product: [Overview](docs/product/PRODUCT_OVERVIEW.md) · [Roadmap](docs/product/PRODUCT_ROADMAP.md) · [Change Process](docs/product/CHANGE_PROCESS.md)
- Architecture: [System Architecture](docs/architecture/ARCHITECTURE.md) · [Module Design](docs/architecture/MODULE_DESIGN.md) · [Security Design](docs/architecture/SECURITY_DESIGN.md)
- Data and API: [Database Design](docs/database/DATABASE_DESIGN.md) · [ERD](docs/database/ERD.md) · [API Specification](docs/api/API_SPECIFICATION.md) · [OpenAPI](docs/api/openapi.yaml) · [Error Codes](docs/api/ERROR_CODES.md)
- Operations and quality: [Docker Runtime](docs/operations/DOCKER_LOCAL_RUNTIME.md) · [Automation Test Strategy](docs/testing/AUTOMATION_TEST_STRATEGY.md) · [Project Scripts](scripts/README.md)
- Product history: [PRD Initiative Index](docs/prd/README.md) · [Architecture Decision Records](docs/adr/README.md)

---

This repository is a learning-oriented, end-to-end product demo. It demonstrates practical application design and engineering trade-offs while keeping its deployment footprint intentionally small. It is not presented as a production-hardened, horizontally scaled marketing platform.
