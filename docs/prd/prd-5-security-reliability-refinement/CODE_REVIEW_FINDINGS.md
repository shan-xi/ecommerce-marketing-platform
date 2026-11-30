# Code Review Findings — Baseline & Proposed Remediation

**Review baseline:** `ecommerce-marketing-platform-v0.1.0-code-review-plan.zip`  
**Review date:** 2026-11-30  
**Status:** Findings remediated under PRD-5; automated test gate passed (2026-11-30).
**Closure evidence:** See [PRD-5 Implementation Report](IMPLEMENTATION_REPORT.md).

## Finding 1 — Login endpoint lacks visible rate limiting
- **Location:** `backend/src/main/java/com/example/marketingplatform/identity/presentation/AuthController.java`, `POST /api/v1/auth/login`
- **Risk:** Password guessing / credential stuffing and expensive password-hash resource pressure.
- **Remediation:** Layered IP/network and normalized account-key limits; generic 429 response; trusted-proxy handling; tests.

## Finding 2 — Registration and password-reset throttles are JVM-local
- **Location:** `backend/src/main/java/com/example/marketingplatform/member/presentation/MemberManagementController.java`
- **Observation:** Uses a `ConcurrentHashMap<String, Long>` and synchronized throttle method. It is process-local, reset on restart, does not coordinate instances, and needs bounded key lifecycle.
- **Risk:** Throttle inconsistency across instances and memory/cardinality abuse.
- **Remediation:** Replace with selected shared/bounded enforcement; keep identifier keys privacy-safe; define outage policy.

## Finding 3 — Password-reset SMTP is synchronous
- **Location:** `MemberManagementController.java`, `POST /api/v1/auth/password-reset/request`
- **Observation:** Request path creates reset token and sends SMTP synchronously inside the controller method.
- **Risk:** Provider latency affects API response; timing may aid account-enumeration statistics; provider failure and request latency are coupled.
- **Remediation:** Durable asynchronous queue/outbox with protected token payload, generic response, bounded retry, secure cleanup and tests.

## Finding 4 — Consent check and provider submission have a concurrency window
- **Location:** `backend/src/main/java/com/example/marketingplatform/email/application/CampaignEmailService.java`
- **Observation:** The service re-reads recipient consent shortly before creating unsubscribe token and calling provider submit, but withdrawal may race after the read.
- **Risk:** A withdrawal concurrent with delivery may not prevent an already-starting submission.
- **Remediation:** Define and implement a final submission gate and deterministic in-flight semantics. Withdrawal committed before the gate blocks the send; if provider submission has already begun, it may complete and withdrawal applies to subsequent sends. Do not hold DB locks across provider I/O without approved design.

## Review limitations
This report preserves the findings from the code review and scopes a proposed plan. The original review's test execution limitations remain relevant: frontend static tests were run; full frontend build, backend Maven/integration tests, SMTP E2E and browser E2E were not verified in that review environment. This plan must verify its own implementation evidence rather than assume those checks passed.
