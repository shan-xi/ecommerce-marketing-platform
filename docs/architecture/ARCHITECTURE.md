# System Architecture

**Status:** Current architecture — implemented application capabilities and PRD-6 integrated local Docker runtime  
**Applies to:** PRD-1 through PRD-6, including member management, optional campaign email, security/reliability refinements, and the integrated local runtime.  
**Verification note:** PRD-6 is owner-approved and accepted. PRD-5 is closed with its automated test gate passed (2026-11-30); see the PRD-5 implementation report for the 5 PASS / 0 FAIL / 0 BLOCKED / 1 optional SKIP result and remaining environment-specific boundaries. Earlier MVP and member-management environment-dependent follow-ups remain documented in their historical acceptance records.

## 1. Goals

- Deliver the complete campaign-to-coupon-claim journey with a small operational footprint.
- Keep business rules independent of Spring, persistence, and UI frameworks.
- Provide explicit boundaries between Admin and Member capabilities.
- Protect coupon inventory and claim uniqueness under concurrent requests.
- Make message delivery and event ingestion retryable and idempotent.
- Support distinct in-app and optional campaign-email delivery channels without introducing a generic plugin framework.

## 2. Architecture decisions

| Concern            | MVP decision                                                    | Rationale                                                                                               |
|--------------------|-----------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| Architecture style | Modular monolith using Clean Architecture principles            | One deployable backend, clear module boundaries, low operational complexity                             |
| Backend            | Java 21 + Spring Boot                                           | Fits the Java backend project and supports Spring Security, validation, transactions, and observability |
| Frontend           | One React + TypeScript SPA                                      | Two route-level experiences without maintaining two separate frontend builds                            |
| Database           | PostgreSQL                                                      | Transactions, unique constraints, conditional updates, JSONB rules, and relational reporting            |
| Authentication     | Spring Security + JWT access/refresh tokens in HttpOnly cookies | Browser-oriented authentication with refresh/revocation support                                         |
| Message delivery   | Database-backed asynchronous worker/outbox pattern              | Retryable delivery without requiring Kafka for the MVP                                                  |
| Campaign email     | Independent database-backed delivery and consent lifecycle      | Email delivery must not block or change Inbox delivery; sending remains opt-in and release-gated          |
| Event ingestion    | REST endpoint + PostgreSQL persistence                          | Sufficient for MVP volume; idempotency enforced in DB                                                   |
| Deployment         | Nginx-served React SPA + one Spring Boot Backend + PostgreSQL in Docker Compose; Vite remains available for development | One-origin integrated local runtime without changing the modular-monolith or single-Backend model |

## 3. High-level component view

```mermaid
flowchart TB
  subgraph Browser[Browser]
    Admin[Admin routes<br/>React + TypeScript]
    Member[Member routes<br/>React + TypeScript]
    Landing[Campaign landing route<br/>React + TypeScript]
  end
  Admin -->|HTTPS REST + cookies| API[Spring Boot REST API]
  Member -->|HTTPS REST + cookies| API
  Landing -->|HTTPS REST + cookies| API
  subgraph Backend[Modular Monolith]
    Identity[Identity]
    BackendMember[Member Management]
    Campaign[Campaign]
    Audience[Audience]
    Messaging[Messaging]
    Coupon[Coupon]
    Engagement[Engagement]
    Email[Campaign Email]
    Analytics[Analytics]
  end
  API --> Identity
  API --> BackendMember
  API --> Campaign
  API --> Audience
  API --> Messaging
  API --> Coupon
  API --> Engagement
  API --> Email
  API --> Analytics
  Identity --> DB[(PostgreSQL)]
  Campaign --> DB
  Audience --> DB
  Messaging --> DB
  Coupon --> DB
  Engagement --> DB
  Email --> DB
  Analytics --> DB
  Worker[Database-backed workers] --> DB
  Worker -->|creates inbox rows in batches| Messaging
  Worker -->|processes independent email jobs| Email
```

The diagram above is logical, not a deployment topology. Modules share one application process and one PostgreSQL database,
but must not bypass one another's public application interfaces to manipulate another module's tables. Campaign email has
its own consent, unsubscribe, delivery, and provider-outcome lifecycle; it is independent of the member Inbox channel.

### 3.1 Integrated local Docker runtime

```mermaid
flowchart TB
  Browser[Browser : http://localhost:8088]
  subgraph Compose[Docker Compose private network]
    Nginx[Nginx / Frontend :8080
React production build + SPA fallback]
    Backend[Spring Boot Backend :8080
Single application instance]
    DB[(PostgreSQL 18.7
Named persistent volume)]
    Nginx -->|/api/*, /readyz, /livez| Backend
    Backend -->|JDBC| DB
  end
  Browser -->|Only published host port| Nginx
```

Nginx is the only host-published application entry point (default host port `8088`). Backend and PostgreSQL are
reachable only on the Compose network; the Backend exposes internal port `8080` and PostgreSQL internal port `5432`.
The Compose project retains the `marketing-platform-postgres-data` volume key and project name so ordinary container
recreation and `docker compose down` preserve database data. `docker compose down -v` is destructive.

The integrated runtime uses the same-origin `/api` path, forwards cookies and CSRF headers, and proxies verified
Actuator readiness/liveness routes. The default `local` Spring profile is used for HTTP localhost demonstrations and
sets non-Secure cookies; an HTTPS deployment must use a separately configured secure profile and secrets. Vite remains
the supported hot-reload workflow and uses its existing `/api` proxy to the host Backend.

## 4. Runtime flows

### 4.1 Campaign publication and immediate message delivery

1. Admin calls the publish endpoint.
2. Application validates the draft campaign, its date range, `starts_at <= now < ends_at`, exactly one configured
   message, at least one coupon with positive inventory, and audience definition. Future-dated scheduled publication is
   rejected.
3. In one publication transaction, the application resolves the effective audience with a set-based query, inserts the
   complete member snapshot, changes campaign status, and writes one delivery job/outbox record. The MVP assumes this
   single snapshot transaction is practical for the initial/demo audience size.
4. One delivery worker processes the committed job in bounded batches; Pause does not cancel it, even if it remains
   `PENDING` until the worker picks it up. Exactly one backend instance/replica is supported because startup recovery
   resets all `PROCESSING` jobs. Multi-instance worker leases and `FOR UPDATE SKIP LOCKED` are deferred. Recovery
   failure aborts application startup rather than allowing the service to run with potentially stranded jobs.
5. For each snapshot member, it creates a member inbox record using a unique campaign/member key. Re-running a batch is
   safe.
6. Inbox inserts and the last processed member cursor are committed in the same batch transaction. Batches contain 100
   snapshot members. On batch failure the transaction rolls back and the cursor remains unchanged. The initial attempt
   plus three automatic retries are allowed; retry delays are 1s, 2s, and 4s. `attempt_count` counts automatic retries
   already consumed (0–3); a fourth total failure at the same cursor makes the job `FAILED`. Successful batches reset
   the counter. Admin may manually retry only `FAILED`, preserving cursor and resetting attempt count. On restart,
   interrupted `PROCESSING` is reset to `PENDING`. An empty snapshot has a `COMPLETED` job at publication.

The publish HTTP request must not synchronously create every inbox record. “Immediate” means the delivery job is
committed with publication and the single worker begins processing promptly; actual inbox materialization completes
asynchronously. Snapshot resolution itself remains part of the publication transaction in this simplified MVP. A
separate snapshot job/state machine is a future scale-driven option, not part of the current design.

### 4.2 Member registration, password reset, and account status

1. A guest submits registration with display name, email, and password. The backend trims/lowercases email, validates the password, and transactionally creates an ACTIVE `MEMBER` identity plus a `STANDARD` profile; the client cannot choose role/status/IDs.
2. Password-reset requests always return the same generic response. For an eligible ACTIVE MEMBER, the backend stores a hashed one-time token and enqueues a durable password-reset email job; the token payload is encrypted for asynchronous delivery and cleared on terminal job status. Known transient SMTP rejections have bounded retries; ambiguous submission outcomes and interrupted `PROCESSING` jobs become `UNKNOWN` and are not automatically resent. SMTP configuration is required for actual email delivery.
3. Reset confirmation validates the token hash and expiry, updates the password, consumes/revokes reset tokens, increments `token_version`, and revokes refresh sessions.
4. Admin member-management APIs list/search/filter/detail only MEMBER accounts. Disabling increments `token_version` and revokes refresh sessions; access-token checks reject disabled or stale-version tokens. Re-enabling does not restore old sessions.

PRD-5 adds database-backed fixed-window rate limits for login, registration, and password-reset endpoints. Rate-limit storage failure is fail-closed; forwarded client IP information is trusted only from configured proxy ranges. PRD-5 implementation and expanded automated coverage are recorded in its implementation report; execution of the new PostgreSQL/Testcontainers suite remains an environment-dependent verification gate.

### 4.3 Coupon claim

1. Member submits a claim request with an authenticated session and an idempotency key.
2. Application first checks for an existing successful result by `(member_id, idempotency_key)` and returns it (or an
   idempotency conflict) before evaluating current eligibility. If no result exists, the claim transaction locks the
   campaign row with `SELECT ... FOR SHARE`, re-checks the idempotency key to cover concurrent requests, then checks
   campaign status/window, audience snapshot membership, and coupon window.
3. The transaction conditionally increments claimed quantity only if inventory remains, then inserts the claim record.
   The campaign row lock is held through commit and is acquired before the coupon inventory row lock.
4. The unique claim constraint prevents a duplicate member/coupon claim.
5. Any failure to insert the claim rolls back the inventory update.
6. The response is derived from the committed claim record. Analytics events are not the source of truth for ownership.

### 4.4 Engagement event

1. Client generates a UUID event ID and submits an impression, click, or landing-page-view event.
2. Backend derives member identity from authentication and validates the campaign/message relationship. Impression/click
   is accepted only if the member has the corresponding `member_messages` inbox row; landing-page views may be recorded
   for any authenticated visitor.
3. Database unique key `(member_id, event_id)` deduplicates client event retries. Claim-attempt audit events are
   server-generated per authenticated claim request; successful audit is in the claim transaction and failed audit is
   written after rollback in a separate short transaction.
4. Analytics reads persisted events and business claim records.

### 4.5 Campaign marketing email

1. Admin configures campaign-specific email content and explicitly enables the optional channel for a campaign.
2. Publication creates an independent email-delivery job alongside the in-app delivery job, using the same persisted publication-time audience snapshot.
3. Before each provider submission, the email workflow checks the member's current affirmative marketing consent. Unsubscribed or otherwise ineligible members are skipped.
4. Email delivery records its own progress and provider outcomes. Inbox delivery continues independently; email failure does not roll back publication, Inbox delivery, or coupon claims.
5. Provider acceptance is reported as acceptance by the provider, not proof of inbox delivery or that the member opened the message. Ambiguous provider outcomes require the documented reconciliation path rather than blind automatic resend.

Campaign email sending is disabled by default. Production sending remains subject to the legal, sender, retention, provider, capacity, and operational release gates documented in PRD-4.

## 5. Backend layering

- **Presentation:** REST controllers, request/response DTOs, validation, cookie/CSRF handling.
- **Application:** use cases, orchestration, transaction boundaries, ports, authorization checks.
- **Domain:** campaign lifecycle, audience semantics, coupon eligibility, inventory/claim invariants.
- **Infrastructure:** JPA/JDBC repositories, PostgreSQL adapters, JWT implementation, delivery worker, clock, logging.

Dependencies point inward. Domain code must not import Spring MVC, Spring Data, Hibernate, JDBC, or provider SDKs.

## 6. Frontend structure

One SPA in `frontend/`:

- `/admin/**`: campaign CRUD, audience segments, coupon configuration, campaign analytics.
- `/member/**`: login, registration, password recovery, inbox, claimed coupons, and member profile.
- `/campaigns/:campaignId`: public campaign landing page within the same SPA; claim actions require member
  authentication.

Pausing a campaign prevents new coupon claims after the pause transaction commits. Claim transactions acquire a shared
lock on the campaign row before checking status and hold it through commit; Pause updates the same row and waits for
claims that acquired the lock first. Claims beginning after Pause commits are rejected. A delivery job committed during
publication continues to completion even if it is still `PENDING` when Pause commits; existing inbox messages are not
retracted. Published landing pages remain public while paused or ended, but coupon claims are disabled. An authenticated
member outside the snapshot is shown an explicit not-eligible state.

The frontend must not contain business authorization logic as a security boundary. The backend remains authoritative for
roles, audience membership, campaign state, coupon eligibility, and inventory.

Suggested frontend boundaries:

```text
frontend/src/
  app/                 # router, providers, app bootstrap
  features/
    auth/
    member-auth/                 # Registration, forgot-password, reset-password
    admin/member-management.tsx  # Admin list/detail/status workspace
    admin/campaigns/
    admin/audiences/
    admin/analytics/
    member/messages/
    member/coupons/
    campaigns/landing-page/
  shared/
    components/
    hooks/
    lib/
  api/                 # typed API client and generated OpenAPI types
```

## 7. MVP exclusions

Do not add Redis, Kafka, microservices, distributed locks, scheduled-delivery infrastructure, external email/push/SMS
providers, event streaming platforms, or a generic plugin system unless an approved requirement change demonstrates the
need.

## 8. Operational baseline

- Docker Compose local topology: Nginx-served Frontend, one Spring Boot Backend, and PostgreSQL on a private Compose
  network. Only Nginx publishes a host port; Backend and PostgreSQL are not host-published by default.
- Nginx serves the production SPA build with history fallback and proxies `/api/`, `/readyz`, `/livez`, and the
  verified `/actuator/health` endpoint to Backend.
- PostgreSQL uses the existing `marketing-platform-postgres-data` Compose volume key. Normal `down` preserves data;
  `down -v` removes it.
- Exactly one Spring Boot backend instance/replica is supported for the Phase 7 MVP worker model; design must remain
  stateless at the web tier except for persisted refresh-token state. Do not horizontally scale the backend until a
  separately approved worker-ownership/recovery design is implemented.
- PostgreSQL is the source of truth. Composite foreign keys enforce campaign/message/coupon ownership for inbox and
  engagement rows.
- The MVP runs one database-backed delivery worker and uses bounded batches plus a persisted cursor. Startup recovery
  resets interrupted `PROCESSING` jobs to `PENDING`; if recovery fails, application startup fails. If multiple worker
  instances are introduced later, add a separately reviewed and approved ownership/recovery design before deployment.
- Provide health endpoints, structured logs, request correlation IDs, and metrics for publication, delivery
  backlog/failures, event ingestion, and coupon claims.
- Time storage: persist timestamps as `timestamptz` in UTC; present campaign times in `Asia/Taipei` unless product owner
  changes this decision.

## 9. Open implementation details

These are intentionally deferred to implementation planning and must be decided before the affected code is written:
exact Spring Boot minor version, build tool and dependency versions, ORM vs JDBC choices per use case, deployment
hosting, frontend UI library, and production secrets management. Do not silently add infrastructure dependencies.
