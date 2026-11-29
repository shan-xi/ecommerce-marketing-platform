# Requirements Analysis — Campaign Email Push

**Status:** Historical gap analysis captured before implementation; its “Not implemented” entries describe the ready-to-dev baseline, not the current code. See IMPLEMENTATION_REPORT.md for delivery status.

## 1. Existing Baseline

- Phase 7 configures one `campaign_messages` record per campaign with title/body.
- Publishing resolves the effective audience and writes `campaign_audience_members` in the publication transaction.
- Publishing creates one `campaign_delivery_jobs` row; a scheduled in-process worker inserts member inbox records in batches.
- The existing job and worker support restart recovery, persisted cursor progress, bounded retries, and manual retry of failed jobs.
- Phase 8 provides the public campaign landing page used as the intended destination.
- Member accounts store email in `users.email`; the member profile is linked through `members.user_id`.
- `spring-boot-starter-mail` and `spring.mail.*` configuration exist for the PRD-3 password-reset flow. This is not a campaign marketing-email subsystem.

## 2. Approved Gap Resolution

| Capability | Current baseline | Approved PRD-4 design |
|---|---|---|
| In-app campaign message | Implemented | Preserve unchanged |
| Audience snapshot | Implemented, immutable | Reuse as source population |
| In-app delivery job | Implemented | Independent from Email job |
| Email campaign copy | Not implemented | Separate subject, preheader, headline, body, CTA |
| Campaign link | Public campaign page exists | Backend-generated trusted public URL |
| Email job/recipient idempotency | Not implemented | Durable independent job and unique campaign/member/channel delivery |
| Marketing consent | Not implemented as a campaign-email preference | Explicit opt-in, default off, auditable history |
| Unsubscribe | Not implemented for marketing email | Opaque token, visible preference link, one-click POST |
| Email status | Not implemented | Aggregate-only Admin status; SMTP acceptance distinguished from delivery |
| Retry/operations | In-app worker only | Independent Email worker, bounded retries, UNKNOWN reconciliation |
| SMTP configuration | Present for password reset | Reuse provider infrastructure only without changing reset semantics |

## 3. Core Approved Constraints

1. **Channel isolation:** SMTP failure cannot stop or roll back Inbox creation.
2. **Audience consistency:** use the exact publication-time snapshot; do not re-run segment rules.
3. **Separate lifecycle:** Email jobs, worker, retry, and provider errors do not mutate `campaign_delivery_jobs`.
4. **Consent at send time:** default is not opted in; re-check current suppression immediately before provider submission.
5. **Ambiguous SMTP outcome:** use `UNKNOWN`, no automatic resend, audited reconciliation; exactly-once delivery is not promised.
6. **Acceptance semantics:** provider acceptance is not proof of inbox placement, delivery, or reading.
7. **Trusted links:** build from `CAMPAIGN_PUBLIC_BASE_URL` and canonical campaign route.
8. **Transactional isolation:** marketing preferences never suppress password-reset or other strictly transactional email.
9. **Safe content:** multipart plain text + restricted HTML; English-only, no personalization or arbitrary template expressions in v1.
10. **Deployment:** single backend instance in v1; multi-instance worker ownership deferred.

## 4. Approved Domain Concepts

Names remain conceptual until schema design/implementation:

- Campaign-specific DRAFT email settings.
- Independent campaign Email delivery job.
- One recipient delivery outcome per campaign/member/channel.
- Member marketing-email consent/preference history.
- Opaque unsubscribe token or equivalent secure revocable mechanism.

The technical design may choose concrete table and column names while preserving the approved semantics.

## 5. Approved State Model

Recipient delivery:

`PENDING → PROCESSING → ACCEPTED | SKIPPED | FAILED | UNKNOWN`

- `ACCEPTED`: accepted by configured SMTP/provider; not a delivery/read receipt.
- `SKIPPED`: suppressed or invalid destination with a reason.
- `FAILED`: known permanent failure or exhausted known-safe retries.
- `UNKNOWN`: provider may have accepted the message, but the platform cannot prove the outcome; no automatic retry.

Campaign Email job:

`PENDING → PROCESSING → COMPLETED | COMPLETED_WITH_ERRORS`

A job completes only after all recipient rows are terminal. Any failed or unknown rows result in `COMPLETED_WITH_ERRORS`; skipped rows are terminal and separately counted.

## 6. Risks and Mitigations

| Risk | Approved mitigation |
|---|---|
| Sending without permission | Affirmative opt-in only; default suppression; legal release gate |
| Duplicate after timeout/crash | `UNKNOWN` state; no automatic resend; explicit reconciliation |
| Provider throttling | Bounded batches, configurable rate limit, provider-specific capacity test |
| Email outage delays Inbox | Separate job and worker |
| Unsafe HTML/link | Restricted safe HTML, escaping, trusted campaign URL |
| Unsubscribe scanner | GET is non-mutating; one-click unsubscribe uses POST |
| Password reset regression | Separate marketing preference domain and tests |
| Misleading metrics | Show Accepted by provider, never Delivered/Read |

## 7. Remaining Release Gates

See [Remaining Release Gates](OPEN_DESIGN_QUESTIONS.md). Product direction is closed; target-market legal review, sender identity, retention duration, production provider, numeric capacity target, and operational evidence must be completed before production sends.
