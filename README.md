# E-commerce Campaign & Coupon Engagement Platform

A modular-monolith marketing platform built with **React 19 + TypeScript + Vite**, **Java 21 + Spring Boot 4**, and **PostgreSQL 18**. The browser application is a single SPA with Admin, Member, and public campaign experiences. PostgreSQL is the source of truth for identity, campaigns, audience snapshots, coupon inventory, claims, delivery, and analytics.

## Quick start — integrated Docker runtime

The recommended demo/smoke runtime starts Nginx, the Spring Boot backend, and PostgreSQL together. Only Nginx is published to the host.

Prerequisites: Docker Engine and Docker Compose plugin v2.20 or newer.

```bash
cp .env.example .env
# Optional: set a private password for the four fictional demo accounts in .env:
# DEMO_SEED_PASSWORD=your-local-only-password

docker compose up --build
```

Open **http://localhost:8088**. The first build downloads Maven/npm dependencies and may take several minutes. Spring Boot runs the existing Flyway migrations automatically at startup.

```bash
docker compose ps                 # service health
curl --fail http://localhost:8088/ # Nginx + SPA
curl --fail http://localhost:8088/readyz
curl --fail http://localhost:8088/api/v1/auth/csrf

docker compose down               # stop containers; preserve PostgreSQL data
```

**Data warning:** `docker compose down -v` deletes the Compose-managed PostgreSQL volume and all local database data. Do not run it unless you intentionally want a destructive reset. The default Compose configuration does not publish PostgreSQL or the Backend to host ports.

### Runtime architecture

```text
Browser: http://localhost:8088
          |
          v
  Frontend container (Nginx :8080; host :8088)
    |-- serves the Vite production build
    |-- SPA history fallback
    `-- /api/*, /readyz, /livez, /actuator/health
          |
          v  private Compose network
  Backend container (Spring Boot :8080; not host-published)
          |
          v
  PostgreSQL 18.7 (5432; not host-published)
          `-- marketing-platform-postgres-data named volume
```

The Backend remains a single instance, consistent with the existing database-backed worker/recovery model. Docker mode uses same-origin `/api` requests through Nginx, so browser cookies and CSRF tokens remain on one origin. The default local Docker profile uses non-Secure cookies for HTTP localhost; this is a development-only setting, not a production TLS configuration.

## Configuration

Copy `.env.example` to `.env`. `.env` is ignored by Git. The example contains development-only credentials and a development-only JWT key; replace them before using any shared environment.

| Variable | Default | Purpose |
|---|---|---|
| `APP_PORT` | `8088` | Host port published by Nginx |
| `POSTGRES_DB` | `marketing_platform` | PostgreSQL database |
| `POSTGRES_USER` | `marketing_app` | PostgreSQL application user |
| `POSTGRES_PASSWORD` | `local_dev_only_change_me` | Local database password |
| `JWT_SECRET_BASE64` | Development key in example | JWT signing key; replace outside local development |
| `DOCKER_SPRING_PROFILES_ACTIVE` | `local` | Spring profile used by Compose Backend |
| `DOCKER_FRONTEND_ORIGIN` | `http://localhost:8088` | Allowed browser origin for Docker mode |
| `DEMO_SEED_PASSWORD` | empty | Optional password for the fictional seeded demo accounts |
| `MAIL_*` | empty / disabled | Optional SMTP configuration |
| `CAMPAIGN_EMAIL_SENDING_ENABLED` | `false` | Keeps campaign email sending disabled by default |

`SPRING_DATASOURCE_URL` is for a Backend running on the host (`localhost`). Compose uses `SPRING_DATASOURCE_URL_DOCKER` (`postgres` service DNS). Do not change the Docker URL to `localhost` from inside a container. If you change `APP_PORT`, also update `DOCKER_FRONTEND_ORIGIN`, `APP_PUBLIC_BASE_URL_DOCKER`, and `CAMPAIGN_PUBLIC_BASE_URL_DOCKER` to the same browser origin.

### Optional PostgreSQL host port

The default runtime intentionally keeps PostgreSQL private. If a local database GUI or host-side Backend needs direct access, use the development override explicitly:

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d postgres
```

This publishes PostgreSQL only on `127.0.0.1:${POSTGRES_PORT:-5432}`. Do not use this override for the normal integrated Docker runtime.

## Local development — Vite hot reload

The Vite workflow remains supported and is preferred for day-to-day frontend development.

1. Start PostgreSQL with the optional host-port override:

   ```bash
   docker compose -f compose.yaml -f compose.dev.yaml up -d postgres
   ```

2. Copy `.env.example` to `.env`, then load the local values and start Backend:

   ```bash
   set -a; . ./.env; set +a
   ./scripts/dev/run-backend.zsh
   ```

   Backend runs at `http://localhost:8080`; health endpoints are `/actuator/health`, `/livez`, and `/readyz`.

3. In another terminal, start Vite:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

   Open **http://localhost:5173**. The `.env.example` local profile and `FRONTEND_ORIGIN` are configured for this origin. `VITE_API_BASE_URL` may remain unset/empty so API requests use the same-origin API base expected by the existing local Vite proxy/configuration.

4. Frontend production build and checks:

   ```bash
   cd frontend
   npm test
   npm run typecheck
   npm run build
   ```

5. Backend verification from the repository root:

   ```bash
   ./mvnw -f backend/pom.xml clean verify
   ```

## Testing

The repository has layered checks; do not treat a source-level test as proof of a live Docker/authentication workflow.

| Test layer | Command | What it verifies |
|---|---|---|
| Frontend source/regression tests | `cd frontend && npm test` | Node tests for routes, UI contracts, and feature behavior |
| Frontend typecheck/build | `cd frontend && npm run typecheck && npm run build` | TypeScript and production Vite build |
| Backend unit/integration tests | `./mvnw -f backend/pom.xml clean verify` | JUnit and PostgreSQL/Testcontainers integration coverage (Docker required for Testcontainers) |
| Existing project regression orchestration | `zsh scripts/test/all.zsh` | Existing PRD-2–5 automated suites |
| Project-refactor Docker smoke | `zsh scripts/test/project-refactor.zsh` | Isolated Compose build/start, health, SPA fallback, API proxy, CSRF/login/session/logout, and PostgreSQL restart persistence |
| Live API suites | See `docs/testing/AUTOMATION_TEST_STRATEGY.md` | Explicit opt-in API verification; some suites mutate fixtures |
| Browser E2E | Not included in this initiative | Manual browser verification remains necessary |

The project-refactor smoke test creates a unique Compose project and disposable volume, seeds a temporary demo password, and removes only that isolated project/volume on exit. It uses host port `18088` by default; set `PROJECT_REFRACTOR_SMOKE_PORT` to change it. It requires Docker Engine, Docker Compose plugin v2.20 or newer, zsh, curl, and Node.js. It does not connect to or delete the developer's normal Compose volume.

## Troubleshooting

- **Port 8088 is already in use:** set `APP_PORT` in `.env` to an unused host port and reopen that URL.
- **Backend remains unhealthy:** run `docker compose logs --tail=200 backend postgres`; check PostgreSQL credentials, Docker datasource URL, migration errors, and available memory.
- **Frontend returns 502 for API calls:** check `docker compose ps` and `docker compose logs frontend backend`; Backend must become healthy before Nginx starts.
- **Login/CSRF fails:** use the same origin consistently (`localhost`, not a mixture of `localhost` and `127.0.0.1`), clear stale cookies, and verify `DOCKER_FRONTEND_ORIGIN` matches the browser origin. Local Docker profile is HTTP-only and uses non-Secure cookies.
- **Host-side Backend cannot connect to PostgreSQL:** start PostgreSQL with `compose.dev.yaml`; the default Compose file does not expose the database port.
- **Database appears empty after changing Compose project name:** named volumes are scoped by Compose project. Keep the default project name (`ecommerce-marketing-platform`) to reuse its existing volume.
- **Need a clean database:** only after confirming the data is disposable, run `docker compose down -v`; this is destructive.

## Project structure

```text
backend/                 Spring Boot modular monolith, Flyway migrations, JUnit tests
frontend/                React + TypeScript + Vite SPA and Node regression tests
scripts/dev/             Local development launch helpers
scripts/test/            Automated test orchestration and Docker smoke test
scripts/api-tests/       Opt-in live API verification suites
compose.yaml              Integrated Nginx + Backend + PostgreSQL runtime
compose.dev.yaml          Optional host-only PostgreSQL port mapping
.env.example              Tracked development configuration template
docs/                     PRDs, architecture, database, API and testing documentation
```

## Product and engineering documentation

- [Product overview](docs/product/PRODUCT_OVERVIEW.md) and [roadmap](docs/product/PRODUCT_ROADMAP.md)
- [Docker local runtime guide](docs/operations/DOCKER_LOCAL_RUNTIME.md)
- [Current architecture](docs/architecture/ARCHITECTURE.md), [module design](docs/architecture/MODULE_DESIGN.md), and [security design](docs/architecture/SECURITY_DESIGN.md)
- [Database design](docs/database/DATABASE_DESIGN.md) and [ERD](docs/database/ERD.md)
- [API specification](docs/api/API_SPECIFICATION.md) and [OpenAPI](docs/api/openapi.yaml)
- [Automation test strategy](docs/testing/AUTOMATION_TEST_STRATEGY.md)
- [PRD initiative index](docs/prd/README.md)
- [PRD-6 Project Refactoring](docs/prd/prd-6-project-refactor/README.md) — owner-approved and accepted after the PRD-6 test pass (2026-11-30); see its [implementation report](docs/prd/prd-6-project-refactor/IMPLEMENTATION_REPORT.md)

Historical Phase 0–10 implementation records remain under `docs/prd/prd-1-mvp/development/`; they are engineering history, not product-facing UI copy. The platform remains a single-backend modular monolith. Kubernetes, cloud deployment, TLS provisioning, CI/CD, horizontal scaling, Live API Testing expansion, and browser E2E automation are outside PRD-6 scope.
