# Technical Design — Project Refactoring

## Context
The baseline is a React/Vite SPA, Spring Boot Backend, and PostgreSQL. Compose currently provides PostgreSQL only. This design adds a production-like local container topology without replacing the Vite developer workflow or changing application/business architecture.

## Proposed design

### Runtime topology
```text
Browser
  | http://localhost:8088 (proposed)
  v
Nginx / Frontend container (published port 8088:80)
  |-- static React build from /usr/share/nginx/html
  |-- SPA fallback to index.html
  |-- /api/* reverse proxy --> backend:8080
  |-- health/readiness proxy (only verified paths)
  v
Backend container (Spring Boot, internal 8080)
  | JDBC: jdbc:postgresql://postgres:5432/<database>
  v
PostgreSQL container (internal 5432, named volume)
```

All services share a Compose network. Only Nginx publishes the app port by default. Backend and PostgreSQL are internal services. The existing volume name `marketing-platform-postgres-data` is retained.

## Components and responsibilities
### Frontend image
- Multi-stage build: Node build stage, Nginx runtime stage.
- Run `npm ci` and production build; serve `dist`.
- Keep API calls same-origin where possible; build with empty API base if confirmed compatible.
- Nginx configuration supplies SPA fallback, API proxy, cache policy, security headers, and a container health endpoint.

### Backend image
- `backend/Dockerfile`: Maven + Java 21 build stage and Java 21 JRE runtime.
- Copy only packaged artifact and required runtime files.
- Run as UID/GID 10001 (non-root).
- Configure DB URL, credentials, profile, secrets, and operational settings via environment.
- Use verified application health/readiness endpoints.
- Graceful shutdown and bounded startup health-check timing.

### PostgreSQL
- Keep existing PostgreSQL image/version and named volume.
- Health check via `pg_isready`.
- Internal port only by default; optional developer override can be documented if needed.

### Compose
- `postgres`, `backend`, `frontend` services in `compose.yaml`.
- Backend depends on PostgreSQL healthy; Frontend depends on Backend healthy.
- Restart policy, health checks, bounded startup grace periods, and graceful stop periods.
- Only Frontend publishes `${APP_PORT:-8088}:8080`; Backend and PostgreSQL have no host port mappings.
- `compose.dev.yaml` is an explicit PostgreSQL loopback port override for the host-side Vite development workflow.
- `.env.example` tracks configuration keys and development-only placeholders; `.env` is ignored.
- Compose project name remains `ecommerce-marketing-platform`, preserving the existing project-scoped volume identity.

## Components and responsibilities
| Component | Responsibility | Network exposure |
|---|---|---|
| Nginx Frontend | Static SPA, history fallback, API reverse proxy | Published host port (proposed 8088) |
| Backend | API, application services, migrations, workers | Internal 8080 |
| PostgreSQL | Persistent data | Internal 5432 |

## Data model changes
None planned. Existing schema and Flyway migrations remain unchanged.

## API and integration changes
No API contract changes planned. Docker Nginx shall forward request paths, relevant headers, cookies, and CSRF headers correctly. All frontend API paths must be reviewed for same-origin compatibility.

## Security and failure handling
- Never bake credentials/secrets into images.
- `.env` must not be committed; `.env.example` must contain placeholders only.
- Local-only default credentials must be clearly marked and must not be presented as production-ready.
- Backend and DB are not published by default.
- Configure proxy headers only as trusted for the Compose network; verify Spring forwarded-header behavior.
- Review Nginx security headers and static asset caching. Avoid long-lived caching of `index.html`; hashed assets may use immutable caching.
- Cookie Secure behavior is controlled by the existing Spring profile: Compose defaults to the existing `local` profile for HTTP localhost; the base application setting remains Secure. Do not use the local profile for HTTPS/shared deployments.
- Verify SameSite, Path, CSRF, Origin, login, refresh, and logout through the Nginx origin.
- Health checks must distinguish process liveness from readiness if the app supports it. Do not invent endpoints; inspect current backend endpoints first.
- On shutdown, stop accepting requests and allow application-managed workers to terminate within a bounded grace period.

## UI copy design
- Remove phase numbers and completed-phase labels from product-facing UI.
- Replace phase-specific user error copy with concise product language preserving the underlying meaning.
- Review labels, empty/loading/error/success states, placeholders, navigation and button copy.
- Do not blindly replace Phase text in code, tests, docs, storage keys, or historical reports.
- Avoid business behavior, route, or state changes.

## Alternatives considered
1. **Keep local-only run instructions:** rejected as insufficient for one-command integrated runtime.
2. **Expose Backend directly and have Frontend call its host port:** rejected as the default because it adds cross-origin configuration and exposes a second entry point.
3. **Use Nginx same-origin proxy:** preferred for Docker mode; simpler origin, avoids CORS dependency, and resembles common production topology.
4. **Remove Vite:** rejected; Vite remains the developer hot-reload mode.
5. **Add Mailpit now:** optional and deferred unless owner explicitly includes it.

## Migration and rollout
- Preserve current Compose database volume and verify it is reused.
- Docker mode is additive; existing local dev mode remains.
- Initial startup runs existing migrations through the application startup mechanism.
- No destructive database commands are part of the default smoke test.
- Document `docker compose down` as preserving data and `down -v` as destructive.
- `scripts/test/project-refactor.zsh` uses an isolated Compose project and its own disposable volume, performs auth and DB restart checks, and cleans up only that isolated project.
