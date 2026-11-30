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
- Multi-stage Maven build and Java 21 runtime (verify project POM version before implementation).
- Copy only packaged artifact and required runtime files.
- Run as a non-root user.
- Configure DB URL, credentials, profile, secrets, and operational settings via environment.
- Use verified application health/readiness endpoints.
- Graceful shutdown and bounded startup health-check timing.

### PostgreSQL
- Keep existing PostgreSQL image/version and named volume.
- Health check via `pg_isready`.
- Internal port only by default; optional developer override can be documented if needed.

### Compose
- `postgres`, `backend`, `frontend` services.
- Backend depends on PostgreSQL healthy. Frontend depends on Backend healthy if proxy startup semantics require it; Nginx can start before Backend, but smoke-test readiness should verify end-to-end.
- Restart policy suitable for local use.
- Health checks and dependency conditions.
- `.env.example` tracks non-secret keys and development-safe placeholders; `.env` is ignored.
- Use a stable Compose project/service naming approach without overriding user-supplied Compose project names unnecessarily.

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
- Cookie Secure behavior must be configurable by runtime environment: local HTTP Docker mode should work, while HTTPS deployments require Secure cookies. Do not weaken production settings.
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
- Docker smoke tests should prefer an isolated Compose project and disposable test data.
