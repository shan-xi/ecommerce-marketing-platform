# PRD-5 — Security & Reliability Refinement

**Initiative status:** OWNER-APPROVED — implementation in progress; code changes delivered for review  
**Version:** 0.1.0  
**Created:** 2026-11-30  
**Baseline:** `ecommerce-marketing-platform-v0.1.0-code-review-plan.zip`  
**Source:** Code review findings from the approved PRD-4 / PRD-3 project baseline.

This initiative addresses focused security and reliability findings without changing previously accepted product behavior outside the defined scope.

## Documents
- [PRD](PRD.md) — objectives, scope, requirements, risks and constraints
- [Implementation Plan](IMPLEMENTATION_PLAN.md) — phased delivery, sequencing and guardrails
- [Acceptance Criteria](ACCEPTANCE_CRITERIA.md) — testable acceptance checklist
- [Code Review Findings](CODE_REVIEW_FINDINGS.md) — review observations and targeted remediation

## Scope summary
1. Add layered rate limiting for login and improve registration/password-reset throttling.
2. Move password-reset email submission off the HTTP request path while preserving generic responses and token security.
3. Tighten campaign marketing-email consent checks and define concurrent unsubscribe/send semantics.
4. Add focused tests, security regression coverage, operational metrics and documentation.

## Approval boundary
Owner approval was recorded on 2026-11-30. Implementation follows the approved Phase 0–5 plan. PRD-1 through PRD-4 scope and accepted behavior are preserved; only targeted security/reliability code and supporting documentation are changed.

## Automated regression testing

Project-wide test coverage and commands are maintained in [`docs/testing/AUTOMATION_TEST_STRATEGY.md`](../../testing/AUTOMATION_TEST_STRATEGY.md). Run the corresponding scope from `scripts/test/` before acceptance.


## Current verification status

The implementation now includes automated PostgreSQL/Testcontainers coverage for shared rate-limit concurrency, fake SMTP delivery outcomes, password-reset recovery, and campaign consent concurrency. Run `zsh scripts/test/prd-5.zsh` on macOS with Java 21 and Docker Desktop. The checklist remains open until that full command passes; a fake SMTP test is not a live provider deliverability test.
