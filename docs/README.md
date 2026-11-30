# Documentation Hub

This documentation set separates **initiative history** from **current system specifications**.

## Documentation model

- **Historical / initiative documents (`prd/prd-xxx/`)** preserve why a change was proposed, its analysis and design,
  decisions, implementation, testing, and acceptance. Keep completed initiative records as historical evidence.
- **Current / living documents (`architecture/`, `database/`, `api/`)** describe the system as it is currently
  implemented and accepted. Update these only when an accepted change alters the current system.
- **Decision records:** initiative-specific decisions live under `prd/prd-xxx/decisions/`; cross-system architecture
  decisions live in `adr/`.

## Start here

| Area                      | Entry                                              |
|---------------------------|----------------------------------------------------|
| Product overview          | [Product Overview](product/PRODUCT_OVERVIEW.md)    |
| Product roadmap           | [Product Roadmap](product/PRODUCT_ROADMAP.md)      |
| Change process            | [Change Process](product/CHANGE_PROCESS.md)        |
| Initiative 1 — MVP       | [PRD-1 — MVP](prd/prd-1-mvp/README.md)                   |
| Initiative 2 — UI Refactor | [PRD-2 — UI Refactor](prd/prd-2-ui-refactor/README.md)   |
| Initiative 3 — Member Management | [PRD-3 — Member Management](prd/prd-3-memebr-management/README.md) |
| Initiative 4 — Campaign Email Push | [PRD-4 — Campaign Email Push](prd/prd-4-email-push/README.md) |
| Initiative 5 — Security & Reliability Refinement | [PRD-5 — Security & Reliability Refinement](prd/prd-5-security-reliability-refinement/README.md) |
| Initiative 6 — Project Refactoring | [PRD-6 — Project Refactoring](prd/prd-6-project-refactor/README.md) |
| Docker local runtime     | [Docker Local Runtime Guide](operations/DOCKER_LOCAL_RUNTIME.md) |
| Current architecture      | [Architecture](architecture/ARCHITECTURE.md)       |
| Current module design     | [Module Design](architecture/MODULE_DESIGN.md)     |
| Current security design   | [Security Design](architecture/SECURITY_DESIGN.md) |
| Current database design   | [Database Design](database/DATABASE_DESIGN.md)     |
| Current ERD               | [ERD](database/ERD.md)                             |
| Current API specification | [API Specification](api/API_SPECIFICATION.md)      |
| Current OpenAPI contract  | [OpenAPI](api/openapi.yaml)                        |
| Current API error codes   | [Error Codes](api/ERROR_CODES.md)                  |
| Global ADRs               | [Architecture Decision Records](adr/README.md)     |
| Templates                 | [Document Templates](templates/)                   |

## MVP current status

The MVP PRD is v1.5.0. Phases 0–10 are recorded as owner-accepted. Phase 10 environment-dependent verification
follow-ups remain explicitly open/unverified; see [MVP development records](prd/prd-1-mvp/development/README.md) and the
Phase
10 reports.

## PRD-4 implementation and approval boundary

[PRD-4 — Campaign Email Push](prd/prd-4-email-push/README.md) is implemented and owner-approved; Email Push tests passed. Implementation details and verification limitations are recorded in its implementation report. Production marketing sending remains disabled pending legal/compliance, provider, sender, retention, capacity, and operational release gates. Update shared API, database, architecture, and security specifications only when accepted implementation changes warrant it.

## PRD-6 implementation status

[PRD-6 — Project Refactoring](prd/prd-6-project-refactor/README.md) is **owner-approved and accepted**. The owner confirmed the PRD-6 project-refactor test pass and approved the delivered integrated Docker Compose runtime, Nginx SPA/API routing, preserved Vite workflow, product UI copy cleanup, documentation, and isolated Docker smoke automation on 2026-11-30. The original implementation-environment limitations remain in its [implementation report](prd/prd-6-project-refactor/IMPLEMENTATION_REPORT.md) as historical context.

## PRD-5 implementation status

[PRD-5 — Security & Reliability Refinement](prd/prd-5-security-reliability-refinement/README.md) is owner-approved. Targeted rate limiting, asynchronous password-reset delivery, and campaign-email consent checkpoint code have been delivered. Expanded automated coverage is included; backend/Testcontainers execution remains pending. See the implementation report.

## New initiative structure

Create the next numbered folder (`prd-7-<initiative-name>`, then `prd-8-<initiative-name>`, etc.) for each substantial feature or product change. Use the templates in
`templates/` and scale the document set to the initiative's complexity. At minimum, retain the requirement, scope, key
decisions, implementation boundary, and acceptance evidence.

Do not move or rewrite current technical specifications merely to create historical copies. The MVP baseline snapshots
under `prd/prd-1-mvp/`, `prd/prd-2-ui-refactor/`, `prd/prd-3-memebr-management/`, and `prd/prd-4-email-push/` preserve initiative context; the shared specifications remain the source of truth for the current
system.
