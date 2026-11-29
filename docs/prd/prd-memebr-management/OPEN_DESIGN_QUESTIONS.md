# Open Design Questions — Member Registration & Management

These are proposed defaults. Product owner approval should close them before implementation.

| ID | Question | Proposed default | Status |
|---|---|---|---|
| MM-ODQ-01 | Require email verification during registration? | No for MVP; disclose tradeoff, consider adding before public production | Open |
| MM-ODQ-02 | Auto-login after registration? | No; redirect to member login | Open |
| MM-ODQ-03 | Registration fields? | Display name, email, password, confirm password only | Open |
| MM-ODQ-04 | Password policy? | 10+ chars, letter+number, max 72 UTF-8 bytes (BCrypt) | Open |
| MM-ODQ-05 | Reset token lifetime? | 30 minutes, one use | Open |
| MM-ODQ-06 | Admin member operations? | List/search/detail, enable/disable only | Open |
| MM-ODQ-07 | Delete members? | No deletion; disable only | Open |
| MM-ODQ-08 | Can admin edit email/profile? | No in initial scope | Open |
| MM-ODQ-09 | SMTP provider? | Gmail SMTP with App Password; configurable env | Open |
| MM-ODQ-10 | Environment variable names? | MAIL_*, MAIL_FROM, APP_PUBLIC_BASE_URL, PASSWORD_RESET_TOKEN_TTL_MINUTES | Open |
| MM-ODQ-11 | Rate limits? | Needed; exact thresholds to be set in implementation security design | Open |
| MM-ODQ-12 | Existing seed members retained? | Yes; do not alter/delete | Open |
| MM-ODQ-13 | Disabled access token invalidation? | Immediate server-side status check; revoke refresh sessions | Open |
| MM-ODQ-14 | Email duplicate message? | Registration may clearly say email already registered; forgot-password remains generic | Open |

## Security caveat
Skipping registration email verification reduces friction but permits registration using an address the user does not control. Password-reset email still proves access for reset purposes, but does not verify registration ownership. Owner should explicitly accept this tradeoff for MVP or require verification before public release.
