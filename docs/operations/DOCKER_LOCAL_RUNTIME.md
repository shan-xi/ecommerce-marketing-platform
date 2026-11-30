# Docker Local Runtime Guide

This guide describes the integrated local runtime delivered by PRD-6. It is intended for repeatable development demos and smoke verification, not production deployment.

## Topology and published ports

```text
Browser -- http://localhost:8088 --> Nginx / Frontend
                                         |-- React SPA + history fallback
                                         `-- /api/*, /readyz, /livez, /actuator/health
                                                  |
                                                  v
                                      Spring Boot Backend :8080
                                                  |
                                                  v
                                      PostgreSQL :5432
```

All services use a private Compose bridge network. Only Nginx publishes a host port. Backend port `8080` and PostgreSQL port `5432` are not published in the default configuration. The Backend remains a single instance, consistent with the existing worker-recovery model.

## Start and stop

```bash
cp .env.example .env
docker compose config
docker compose up --build -d --wait
docker compose ps
```

Open `http://localhost:8088` and verify readiness:

```bash
curl --fail http://localhost:8088/
curl --fail http://localhost:8088/readyz
curl --fail http://localhost:8088/livez
curl --fail http://localhost:8088/actuator/health
curl --fail http://localhost:8088/api/v1/auth/csrf
```

Stop without deleting data:

```bash
docker compose down
```

`docker compose down -v` is destructive: it removes the Compose-managed PostgreSQL volume. Use it only when the database is intentionally disposable.

## Environment configuration

`.env.example` is the tracked template; `.env` is ignored. Defaults are for local development only and are not production secrets.

| Variable | Default | Description |
|---|---|---|
| `APP_PORT` | `8088` | Nginx host port |
| `POSTGRES_DB` | `marketing_platform` | Database name |
| `POSTGRES_USER` | `marketing_app` | Database user |
| `POSTGRES_PASSWORD` | local placeholder | Database password |
| `SPRING_DATASOURCE_URL_DOCKER` | `jdbc:postgresql://postgres:5432/marketing_platform` | Backend-to-Postgres URL inside Compose |
| `DOCKER_SPRING_PROFILES_ACTIVE` | `local` | Spring profile for HTTP localhost use |
| `DOCKER_FRONTEND_ORIGIN` | `http://localhost:8088` | Allowed browser origin |
| `JWT_SECRET_BASE64` | development placeholder | Local JWT signing key; replace outside disposable local development |
| `DEMO_SEED_PASSWORD` | empty | Optional password for four fictional seeded accounts |
| `TRUSTED_PROXY_CIDRS` | `172.16.0.0/12` | Docker bridge CIDR trusted for Nginx forwarded client IPs |
| `APP_PUBLIC_BASE_URL_DOCKER` | `http://localhost:8088` | Password-reset URL origin in Docker mode |
| `CAMPAIGN_PUBLIC_BASE_URL_DOCKER` | `http://localhost:8088` | Campaign landing URL origin in Docker mode |
| `CAMPAIGN_EMAIL_SENDING_ENABLED` | `false` | Campaign email sending remains disabled by default |

If changing `APP_PORT`, update `DOCKER_FRONTEND_ORIGIN`, `APP_PUBLIC_BASE_URL_DOCKER`, and `CAMPAIGN_PUBLIC_BASE_URL_DOCKER` to the same origin. Keep the browser hostname consistent; do not alternate between `localhost` and `127.0.0.1` when testing cookies.

Compose uses `SPRING_DATASOURCE_URL_DOCKER` because `localhost` inside Backend refers to the Backend container, not PostgreSQL. The plain `SPRING_DATASOURCE_URL` remains for a Backend started directly on the host.

## PostgreSQL access for local Vite development

The default Compose file intentionally does not publish PostgreSQL. To run Vite and Backend on the host while using the Compose database, opt into the loopback-only override:

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d postgres
```

The override publishes PostgreSQL on `127.0.0.1:${POSTGRES_PORT:-5432}` only. Load `.env` before starting the local Backend:

```bash
set -a; . ./.env; set +a
./scripts/dev/run-backend.zsh
```

Then run Vite in another terminal:

```bash
cd frontend
npm ci
npm run dev
```

The existing Vite `/api` and `/actuator` proxy remains configured in `frontend/vite.config.ts`.

## Health checks and logs

- PostgreSQL health: `pg_isready` using the configured database/user.
- Backend health: existing Spring Boot readiness endpoint `/readyz`; liveness endpoint `/livez` remains available.
- Frontend health: Nginx's internal `/_nginx_health` endpoint.
- Compose startup waits for PostgreSQL and Backend health before considering the next service ready.

```bash
docker compose ps
docker compose logs --tail=200 postgres backend frontend
```

## Authentication and cookie behavior

Docker mode serves the SPA and API from the same origin. Nginx forwards API paths, request cookies, CSRF headers, host, scheme, and client-address headers. Spring forwarded-header processing is enabled for the private proxy topology. The configured `TRUSTED_PROXY_CIDRS` must match the Docker bridge subnet; adjust it if the Docker daemon uses a different subnet.

The default Compose profile is `local`, which disables the Secure cookie attribute for plain-HTTP localhost. This is strictly a local development setting. HTTPS/shared deployments must use a separately reviewed secure profile, Secure cookies, trusted origins, and externally managed secrets.

## Runtime smoke test

```bash
zsh scripts/test/project-refactor.zsh
```

The script uses a unique Compose project, its own disposable volume, and a temporary demo password. It checks Compose configuration/build/startup, service health, internal-only Backend/DB ports, Nginx SPA/history fallback, API proxy, liveness/readiness/health, CSRF bootstrap and rejection, admin login, cookie attributes, authenticated session, refresh-token rotation, logout, PostgreSQL restart persistence, ordinary `compose down`/`up` persistence, and Backend readiness recovery. It prints `PASS` for completed checks and stops at the first `FAIL`; the summary is printed to the terminal.

Cleanup removes only the isolated smoke project and its volume. The script defaults to host port `18088`; set `PROJECT_REFRACTOR_SMOKE_PORT` to use another free port. It requires Docker Engine, Docker Compose plugin v2.20 or newer, zsh, curl, and Node.js. It is not a browser E2E test and does not run against the developer's normal Compose project/database.

## Troubleshooting

- **Host port conflict:** change `APP_PORT` and keep the three Docker origin/base-URL variables aligned.
- **Backend unhealthy:** inspect `docker compose logs backend postgres`; verify the Docker JDBC URL, DB credentials, available resources, and Flyway startup logs.
- **Nginx 502:** Backend must be healthy; inspect Backend startup and Nginx logs.
- **Login or CSRF problems:** use the exact configured origin, clear stale cookies, and verify the local profile is active.
- **Rate limits see all users as one client:** verify `TRUSTED_PROXY_CIDRS` includes the Nginx peer's Docker subnet.
- **Host Backend cannot reach DB:** start PostgreSQL with `compose.dev.yaml`; the default runtime does not expose it.
- **Data appears missing:** keep the Compose project name `ecommerce-marketing-platform` to reuse its existing project-scoped volume. Do not run `down -v` unless intentionally deleting data.
