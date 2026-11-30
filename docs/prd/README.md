# Product Requirements Initiatives

The numbered folders show the project's product evolution in chronological order. Read them from **1 → 2 → 3 → 4 → 5 → 6** to understand how the platform grew from its initial campaign/coupon MVP into a redesigned user experience, member lifecycle management, and the approved campaign email design.

## Initiative timeline

| Order | Initiative | Evolution / purpose | Current status |
|---|---|---|---|
| **1** | [PRD-1 — MVP](prd-1-mvp/README.md) | Establishes the campaign and coupon engagement platform: repository and database foundations, identity/security, audience, campaign/coupon lifecycle, member engagement, and analytics (Phases 0–10). | Owner-accepted; environment-dependent verification follow-ups remain documented. |
| **2** | [PRD-2 — UI Refactor](prd-2-ui-refactor/README.md) | Evolves the SPA into distinct Admin Portal and Member Storefront experiences, with navigation, page-level UX, responsive storefront refinements, and member-facing coupon presentation. | Phases 1–3/3R user-approved; remaining technical/manual verification is tracked separately. |
| **3** | [PRD-3 — Member Management](prd-3-memebr-management/README.md) | Adds self-service MEMBER registration, password recovery, and Admin member account management while preserving ADMIN provisioning and login behavior. | Owner-approved and implemented; runtime/acceptance verification follow-ups remain open. |
| **4** | [PRD-4 — Campaign Email Push](prd-4-email-push/README.md) | Adds optional campaign-specific marketing email alongside Inbox delivery, with explicit opt-in, unsubscribe, and independent delivery operations. | Implemented and owner-approved; Email Push tests passed. Production sending remains subject to legal/provider/operational release gates. |
| **5** | [PRD-5 — Security & Reliability Refinement](prd-5-security-reliability-refinement/README.md) | Focused remediation for login throttling, shared/bounded rate limits, async password-reset email, and marketing-email consent/send concurrency. | Owner-approved; expanded automated coverage delivered, backend/Testcontainers execution pending. |
| **6** | [PRD-6 — Project Refactoring](prd-6-project-refactor/README.md) | Integrated Docker Compose runtime (Nginx + Frontend + Backend + PostgreSQL), product UI phase-label cleanup, documentation and isolated runtime smoke verification. | Owner-approved; PRD-6 tests passed; accepted and complete (2026-11-30). |

## How to read the history

1. Start with each initiative's `README.md` for its scope, status, and document map.
2. Read its `PRD.md` and requirements/design documents to understand the intent and approved boundaries.
3. Review implementation plans/reports and acceptance checklists for delivery history and verification evidence.
4. Use the shared `docs/architecture/`, `docs/database/`, and `docs/api/` documents for the current system contract. Initiative snapshots are historical records, not automatically the current source of truth.

## Naming convention

New initiatives should use the next available numeric prefix: `prd-7-<initiative-name>`, `prd-8-<initiative-name>`, and so on. Keep completed initiative folders in place so the sequence remains a stable project history.

> The existing `memebr` spelling in `prd-3-memebr-management` is retained to match the initiative's established directory name and internal documentation; do not create a second alias folder.

## Project-wide automated testing

The current PRD 2–5 test orchestration and coverage matrix is documented in [`docs/testing/AUTOMATION_TEST_STRATEGY.md`](../testing/AUTOMATION_TEST_STRATEGY.md). Entrypoints live in `scripts/test/`; the existing HTTP suites remain under `scripts/api-tests/`.

## Project Refactoring

The PRD-6 project refactoring implementation and its verification evidence are documented in [`prd-6-project-refactor/README.md`](prd-6-project-refactor/README.md).
