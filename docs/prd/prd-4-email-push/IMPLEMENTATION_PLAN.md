# Implementation Plan — Campaign Email Push

**Status:** Proposed sequence; implementation not authorized until PRD-4 decisions are approved.

## Phase 0 — Resolve Product and Compliance Decisions

1. Decide per-campaign vs global email enablement and default state.
2. Approve email content fields, defaults, placeholders, preview behavior and content restrictions.
3. Approve marketing consent model, default state for existing members, unsubscribe behavior, and target-market compliance review.
4. Decide whether campaign email is sent to the complete Phase 7 snapshot with send-time suppression, or a separate eligibility snapshot.
5. Approve sender identity, provider, rate limits, expected volume, retention, and SMTP ambiguity policy.

**Exit:** PRD and ADR approved; no unresolved blocker for consent/unsubscribe or recipient eligibility.

## Phase 1 — Data Model and API

1. Add a new Flyway migration; never edit V1–V4 migrations already applied.
2. Add campaign email settings with DRAFT-only mutation rules.
3. Add member marketing preference/consent and unsubscribe persistence.
4. Add independent campaign email job and recipient delivery records with unique campaign/member constraints.
5. Add Admin APIs for settings, preview data, aggregate status and safe retry.
6. Add public unsubscribe endpoint with opaque token protection and rate limiting.
7. Update OpenAPI, API specification, database design, ERD and security design after approval.

**Exit:** migration, repository, service and API integration tests pass.

## Phase 2 — Admin Campaign Workspace

1. Add email-channel enablement and content editor to DRAFT campaign workspace.
2. Add email preview and generated campaign URL.
3. Validate required fields and content limits.
4. Show email status separately after publication.
5. Add safe retry interaction for eligible failures.

**Exit:** frontend tests cover validation, preview, status, retry and responsive behavior.

## Phase 3 — Asynchronous Email Delivery

1. Implement email job creation in the publication transaction.
2. Implement independent worker/transaction boundary and bounded batches.
3. Resolve recipients from the immutable audience snapshot and current suppression state.
4. Send multipart plain-text/HTML email through a provider adapter using configured SMTP.
5. Persist recipient state, sanitized errors, attempt counts and provider message ID where available.
6. Implement retry/backoff, restart recovery and manual retry.
7. Ensure inbox delivery and email delivery cannot block one another.

**Exit:** integration tests cover success, transient/permanent failures, provider timeout ambiguity, restart, duplicates and cross-channel isolation.

## Phase 4 — Consent, Unsubscribe and Operational Readiness

1. Implement approved consent capture/update workflow.
2. Implement unsubscribe link and confirmation experience.
3. Verify suppression immediately before send.
4. Add structured metrics, logs and operational runbook.
5. Verify sender authentication/domain setup and provider sending limits in a non-production environment.
6. Complete legal/compliance and security review.

**Exit:** all acceptance criteria pass; production readiness explicitly approved.

## Phase 5 — End-to-End Acceptance

- Test campaign with email disabled: inbox only.
- Test campaign with email enabled and eligible recipients: inbox plus email.
- Test opted-out, missing-email and invalid-email cases.
- Test partial SMTP outage while inbox delivery succeeds.
- Test retries and process restart without duplicate sends.
- Test unsubscribe followed by a later campaign.
- Verify campaign URL and content in desktop/mobile email clients.
- Confirm password-reset email remains unaffected.

## Delivery Rules

- Keep existing Phase 7 in-app job schema and behavior intact unless a separately approved migration explicitly extends it.
- Do not send SMTP synchronously from Publish.
- Do not use the in-app message body as email copy without an explicit approved mapping.
- Do not introduce open/click tracking as an implicit side effect.
- Keep one-backend-instance Phase 7 constraint in force until the email worker ownership model is separately designed for horizontal scale.
