# PRD-5 — Security & Reliability Refinement

**Initiative status:** Proposed plan; pending owner approval  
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
This is a plan only. No implementation is claimed, no code changes are included, and no previous PRD is reopened. Owner approval is required before implementation starts.
