# Requirements Analysis — Campaign Email Push

**Status:** Proposed; decisions pending owner approval.

## 1. Existing Baseline (source-code and documentation inspection)

- Phase 7 configures one `campaign_messages` record per campaign with title/body.
- Publishing resolves the effective audience and writes `campaign_audience_members` in the publication transaction.
- Publishing creates one `campaign_delivery_jobs` row; a scheduled in-process worker inserts member inbox records in batches.
- The existing job and worker support restart recovery, persisted cursor progress, bounded retries, and manual retry of failed jobs.
- Phase 8 provides the public campaign landing page used as the intended destination.
- Member accounts store email in `users.email`; the member profile is linked through `members.user_id`.
- `spring-boot-starter-mail` and `spring.mail.*` configuration already exist. `.env.example` documents Gmail SMTP settings used by the PRD-3 password-reset flow.
- PRD-3 describes the current password-reset email adapter as optional when SMTP is incompletely configured. This is not yet a marketing-email subsystem.

## 2. Gap Analysis

| Capability | Current baseline | PRD-4 proposal |
|---|---|---|
| In-app campaign message | Implemented | Preserve unchanged |
| Audience snapshot | Implemented, immutable | Reuse as source population |
| In-app delivery job | Implemented | Independent from email job |
| Email campaign copy | Not implemented | Subject, preheader, headline/body, CTA |
| Campaign link | Public campaign page exists | Generate from trusted public base URL |
| Email job and recipient idempotency | Not implemented for campaign email | Durable independent job and unique recipient delivery |
| Marketing consent / suppression | Not documented as implemented | Define preference/consent model before sending |
| Unsubscribe | Not documented as implemented | Secure unsubscribe flow and suppression |
| Email delivery status | Not implemented for campaign email | Separate aggregate and recipient-level state |
| Retry and operations | In-app worker only | Email-specific bounded retry and safe manual retry |
| SMTP configuration | Present for password reset | Reuse provider adapter only after volume/sender review |

## 3. Core Design Constraints

1. **Do not couple the channels.** A single SMTP outage must not stop or roll back inbox creation.
2. **Do not change audience semantics.** Delivery uses the existing publication-time snapshot; do not re-run segment rules.
3. **Separate job lifecycle.** Email-specific rate limiting, retry, and provider failures should not mutate `campaign_delivery_jobs`.
4. **Consent at send time.** Re-check current suppression immediately before sending to honor an unsubscribe submitted after campaign publication.
5. **Exactly-once cannot be guaranteed by SMTP.** The platform can guarantee one logical recipient delivery record and avoid resending after a confirmed provider acceptance. A process crash after provider acceptance but before DB commit creates an ambiguous outcome; choose an explicit at-most-once/at-least-once reconciliation policy and document it.
6. **Do not conflate accepted with delivered.** SMTP acceptance is the observable outcome unless a provider webhook is later implemented.
7. **Trust campaign URLs.** Compose links from configured public origin and campaign ID/path; do not accept arbitrary Admin-supplied URLs.
8. **Keep password reset isolated.** Marketing unsubscribe must not suppress password-reset messages.

## 4. Proposed Domain Concepts

- `campaign_email_settings`: one optional DRAFT-only email content configuration per campaign.
- `campaign_email_delivery_jobs`: independent campaign-level queue/progress record.
- `campaign_email_deliveries`: one logical recipient outcome per campaign/member, with status, attempts, timestamps and sanitized error.
- `member_marketing_preferences` or equivalent consent record: member/channel subscription state, source, timestamp and evidence.
- An unsubscribe token store or signed opaque token mechanism with revocation/expiry policy.

Names are illustrative, not approved schema names. Final schema and whether a generic channel-preference model is warranted must be decided during technical design.

## 5. Proposed State Model

Campaign-level job (candidate):
`PENDING → PROCESSING → COMPLETED | PARTIALLY_FAILED | FAILED`

Recipient-level delivery (candidate):
`PENDING → PROCESSING → SENT | SKIPPED | FAILED`

`SENT` means accepted by SMTP. `SKIPPED` includes opted-out, missing/invalid email, or other policy suppression with a reason code. `FAILED` is terminal after retry exhaustion or a permanent provider/content error.

## 6. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Sending to members without valid marketing permission | Block release until consent and default-state policy are approved |
| Duplicate sends after timeout/crash | Persist recipient state and provider message ID when available; document ambiguous acceptance recovery |
| SMTP throughput / provider throttling | Bounded batches, configurable rate limit, backoff, sender/provider limits |
| Email outage delays inbox delivery | Separate jobs and worker execution paths |
| Unsafe HTML or malicious links | Plain-text-first content or restricted sanitized markup; trusted generated campaign URL |
| Unsubscribe race | Check suppression immediately before provider call; define serialization/guarantee boundary |
| Existing Gmail test credentials unsuitable for production | Separate local testing from production provider/sender readiness; secrets managed outside repository |
| Confusing delivery metrics | Label SMTP acceptance distinctly from inbox placement, open, or click |

## 7. Recommended Release Gates

- Owner approval of scope, default enablement, email fields, and channel behavior.
- Legal/compliance review of marketing consent, unsubscribe, sender identity, and retention for target markets.
- Technical approval of schema, worker ownership, retry semantics and ambiguous SMTP outcomes.
- SMTP sandbox/test account verification and production sender-domain readiness.
- End-to-end tests for inbox/email isolation, suppression, idempotency, retries, unsubscribe, and restart recovery.
