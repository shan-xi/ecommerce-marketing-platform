# Open Design Questions — Member Registration & Management

These decisions were approved by the product owner on 2026-11-29 and are implemented in the current codebase, subject to the verification gaps recorded in `development/IMPLEMENTATION_REPORT.md`.

| ID | Question | Approved MVP decision | Status |
|---|---|---|---|
| MM-ODQ-01 | Require email verification during registration? | No for MVP; disclose unverified-email ownership tradeoff | Accepted for MVP |
| MM-ODQ-02 | Auto-login after registration? | No; redirect to member login | Accepted for MVP |
| MM-ODQ-03 | Registration fields? | Display name, email, password, confirm password only | Accepted for MVP |
| MM-ODQ-04 | Password policy? | 10+ chars, ASCII letter + digit, max 72 UTF-8 bytes (BCrypt) | Accepted for MVP |
| MM-ODQ-05 | Reset token lifetime? | 30 minutes, one use; configurable with bounded 5–120 minute value | Accepted for MVP |
| MM-ODQ-06 | Admin member operations? | List/search/detail, enable/disable only | Accepted for MVP |
| MM-ODQ-07 | Delete members? | No deletion; disable only | Accepted for MVP |
| MM-ODQ-08 | Can admin edit email/profile? | No in initial scope | Accepted for MVP |
| MM-ODQ-09 | SMTP provider? | Gmail SMTP with App Password; configurable env | Accepted for MVP |
| MM-ODQ-10 | Environment variable names? | MAIL_HOST, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD, MAIL_FROM, APP_PUBLIC_BASE_URL, PASSWORD_RESET_TOKEN_TTL_MINUTES | Accepted for MVP |
| MM-ODQ-11 | Rate limits? | Registration: 10/IP/hour and 5/email/hour; reset request: 5/IP/hour and 3/email/hour; reset confirmation: 10/IP/hour and 5/token/hour | Accepted for MVP |
| MM-ODQ-12 | Existing seed members retained? | Yes; do not alter/delete | Accepted for MVP |
| MM-ODQ-13 | Disabled access token invalidation? | Increment token_version, check on every access request, revoke refresh sessions; re-enable does not restore old tokens | Accepted for MVP |
| MM-ODQ-14 | Email duplicate message? | Registration may clearly say email already registered; forgot-password remains generic | Accepted for MVP |

## Accepted security caveat
The owner-approved MVP intentionally skips registration email verification. This reduces friction but permits registration using an address the user does not control. Password-reset email proves access only when a reset is requested; it does not verify ownership during registration. Revisit email verification before broad public production use.
