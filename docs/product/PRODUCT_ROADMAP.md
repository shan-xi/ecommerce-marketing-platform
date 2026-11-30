# Product Roadmap

## Initiative evolution

The numbered PRD directories are the canonical history of the product. Follow them in order:

1. [PRD-1 — MVP](../prd/prd-1-mvp/README.md): campaign and coupon platform baseline, Phases 0–10.
2. [PRD-2 — UI Refactor](../prd/prd-2-ui-refactor/README.md): Admin Portal and Member Storefront experience, including approved Phase 1–3/3R refinements.
3. [PRD-3 — Member Management](../prd/prd-3-memebr-management/README.md): self-service member registration, password reset, and Admin member management.
4. [PRD-4 — Campaign Email Push](../prd/prd-4-email-push/README.md): implemented optional campaign-specific marketing emails sent independently alongside Inbox messages.
5. [PRD-5 — Security & Reliability Refinement](../prd/prd-5-security-reliability-refinement/README.md): owner-approved code-review remediation; automated coverage expanded, backend/Testcontainers execution pending.
6. [PRD-6 — Project Refactoring](../prd/prd-6-project-refactor/README.md): integrated Docker Compose runtime, Nginx routing, preserved Vite development workflow, product UI copy cleanup, and isolated runtime smoke automation.

## Current status

| Order | Initiative | Status | Documentation |
|---|---|---|---|
| 1 | MVP | Owner-accepted; environment-dependent verification follow-ups remain | [PRD-1](../prd/prd-1-mvp/README.md) |
| 2 | UI Refactor | Phases 1–3/3R user-approved; technical/manual verification follow-ups remain | [PRD-2](../prd/prd-2-ui-refactor/README.md) |
| 3 | Member Management | Owner-approved and implemented; runtime/acceptance verification follow-ups remain | [PRD-3](../prd/prd-3-memebr-management/README.md) |
| 4 | Campaign Email Push | Implemented and owner-approved; Email Push tests passed. Production sends remain blocked pending legal, sender, retention, provider, capacity, and remaining release gates. | [PRD-4](../prd/prd-4-email-push/README.md) |
| 5 | Security & Reliability Refinement | Owner-approved; expanded automated coverage delivered; backend/Testcontainers execution pending. | [PRD-5](../prd/prd-5-security-reliability-refinement/README.md) |
| 6 | Project Refactoring | Owner-approved; PRD-6 tests passed and changes accepted (2026-11-30). | [PRD-6](../prd/prd-6-project-refactor/README.md) |

Future initiatives should use the next numeric folder name (`prd-7-<initiative-name>`) and be added to the timeline only when their scope/status is established. Do not treat ideas or unapproved work as committed delivery dates.
