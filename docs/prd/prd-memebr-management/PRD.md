# Product Requirements Document — Member Registration & Management

**文件狀態：** Proposed / Planning；待產品負責人核准後才可進入 implementation  
**版本：** 0.1.0  
**建立日期：** 2026-11-29  
**依據：** `ecommerce-marketing-platform-v0.1.0-prd-memebr.zip`（MVP v1.5.0、UI Refactor 0.6.0）  
**文件語言：** 繁體中文；API、程式識別字與狀態值保留英文

## 1. 執行摘要

目前系統的會員帳號與會員 profile 由 Flyway seed migration 建立，會員無法自行建立帳號。這項 initiative 讓一般訪客可從 Storefront 首頁註冊，使用 email/password 成為 MEMBER，並讓 ADMIN 在既有後台管理會員帳號狀態。

本次以簡化為原則：不加入社群登入、手機驗證、第三方會員整合、會員等級/訂單資料輸入、複雜審核或 admin 帳號管理。忘記密碼使用 SMTP 寄信；初期以 Gmail SMTP 搭配 `.env` 設定為目標。

## 2. 產品目標

1. 訪客可由首頁進入註冊，完成後以會員身分登入。
2. 新註冊帳號的角色只能是 `MEMBER`，不得由前端或 API 指定角色。
3. 會員可使用忘記密碼流程自行重設密碼，無須管理員介入。
4. Admin 可搜尋、檢視、啟用/停用會員帳號。
5. 保留現有 MEMBER 登入、會員 profile、inbox、coupon wallet、campaign audience、claim 與 analytics 行為。
6. Admin 登入、既有 admin seed 帳號及建立方式不變。

## 3. 使用者與角色

| 使用者 | 任務 | 權限 |
|---|---|---|
| Guest | 瀏覽 Storefront、註冊、忘記密碼 | 公開註冊/重設密碼流程；不可讀取會員或管理資料 |
| MEMBER | 登入、使用既有會員功能、更新密碼 | 只能存取自己的資料與既有 member APIs |
| ADMIN | 管理會員帳號 | 可搜尋/檢視 MEMBER，啟用或停用；不能透過本功能管理 ADMIN |

## 4. Scope

### 4.1 In Scope
- Storefront 首頁新增清楚的「註冊會員」入口；訪客 Header / Member login 頁可進入註冊。
- `/member/register` 註冊頁。
- 註冊欄位：Display name、Email、Password、Confirm password。其他 member profile 欄位由系統預設/NULL。
- Email 格式、欄位長度、密碼規則、確認密碼、email uniqueness validation。
- 註冊成功後提供明確成功訊息，並導向會員登入（MVP 不自動登入，避免與既有 auth flow 耦合）。
- Login 頁提供「忘記密碼？」連結。
- Forgot password request page、reset password page、一次性 token、期限與 SMTP 寄信。
- Gmail SMTP 透過環境變數設定；不得將帳密提交至 repository。
- Admin Member Management route / page：分頁列表、email/name search、status filter、會員詳細資料、啟用/停用。
- 停用會員禁止新登入及 refresh；現有 session 應撤銷或在授權時即時拒絕，明確定義一致行為。
- 新會員可被既有 audience rules 使用；初始 tier `STANDARD`，orderCount / totalSpending 為 0。

### 4.2 Out of Scope
- ADMIN 註冊、ADMIN CRUD、改變 Admin 登入流程。
- Email verification / double opt-in（本 MVP 暫不要求註冊驗證信；列為後續安全/營運考量）。
- Social login、OAuth、SSO、手機註冊/OTP。
- 會員個人資料編輯、生日/性別收集、訂單/消費資料更新。
- Admin 代會員設定密碼、檢視明文密碼、任意修改會員 email。
- 會員刪除（硬刪除）；會員停用以可逆狀態管理為主。
- 會員分級規則、訂單、購物車、checkout。
- 多家 email provider UI、SMTP 管理後台。

## 5. User Flows

### 5.1 Member registration
1. Guest opens `/`.
2. Clicks「註冊會員」→ `/member/register`.
3. Enters display name, email, password, confirm password.
4. Frontend performs basic validation; backend validates all rules and canonicalizes email.
5. Backend atomically creates `users(role=MEMBER,status=ACTIVE)` and matching `members` profile.
6. Success page/message indicates registration completed; link to `/member/login`.
7. Member logs in through existing cookie-based login flow.

### 5.2 Forgot/reset password
1. Member login page clicks「忘記密碼？」.
2. Enters email; UI shows generic response regardless of account existence/status to prevent account enumeration.
3. For eligible account, backend creates random single-use reset token, stores only token hash, expiry and usage metadata, and sends reset link by SMTP.
4. Member opens link and submits new password + confirmation.
5. Backend validates token, expiry, one-time usage, password policy; transaction updates password hash, marks token consumed, revokes refresh-token sessions.
6. Member returns to login and signs in with new password.
7. SMTP unavailable: API/UI must not expose account existence; server logs safe operational error, and user sees generic request result with support/retry guidance.

### 5.3 Admin member management
1. ADMIN opens Admin navigation「會員管理」.
2. List displays members only; default sort newest registered first; pagination.
3. Search by email or display name; filter by account status.
4. Opens member detail with identity/profile summary, registered date, last login if available, membership tier, status.
5. ADMIN may enable or disable a MEMBER with confirmation and feedback.
6. Disabled account cannot login/refresh or access protected member APIs. Existing refresh sessions are revoked at disable time; access token behavior must be enforced consistently (recommended account status lookup on auth or short access-token TTL with immediate server-side invalidation).

## 6. Functional Requirements

### FR-REG
- FR-REG-01: Anonymous visitor can open registration page from Storefront.
- FR-REG-02: Required registration fields are displayName, email, password, confirmPassword.
- FR-REG-03: Email is trimmed and normalized consistently (case-insensitive uniqueness; store canonical lowercase recommended).
- FR-REG-04: Email duplicate returns conflict with a safe, user-friendly message.
- FR-REG-05: Password is never stored or logged; store secure password hash using existing BCrypt configuration.
- FR-REG-06: Role is server-assigned `MEMBER`; status is `ACTIVE`.
- FR-REG-07: Create identity and member profile in one transaction; no orphan user/member records.
- FR-REG-08: Defaults: tier `STANDARD`, order count 0, total spending 0, nullable birth/gender/order dates, registeredAt current time.
- FR-REG-09: Successful registration does not alter or provision ADMIN accounts.

### FR-PWD
- FR-PWD-01: Login page offers forgot-password navigation.
- FR-PWD-02: Request endpoint returns generic success regardless of email existence.
- FR-PWD-03: Reset token is cryptographically random, one-time, hash-stored, expires (proposed 30 minutes), and is invalidated after use.
- FR-PWD-04: New password follows registration password policy.
- FR-PWD-05: Successful reset revokes existing refresh token sessions; member must sign in again.
- FR-PWD-06: Requests and token validation are rate-limited; no tokens/passwords in logs.
- FR-PWD-07: Reset link uses configured public base URL; must not derive from untrusted Host header.
- FR-PWD-08: Mail delivery configuration is environment-only and missing SMTP settings must be safely detectable.

### FR-ADM
- FR-ADM-01: Admin-only member list endpoint and route.
- FR-ADM-02: Paginated list supports search by email/display name and filter by status.
- FR-ADM-03: Detail endpoint exposes no password hash, reset token, or auth/session secrets.
- FR-ADM-04: Admin can disable/enable a MEMBER; cannot change role or manage ADMIN via member-management endpoints.
- FR-ADM-05: Disable operation is idempotent or returns stable conflict semantics; UI prevents accidental double-submit.
- FR-ADM-06: Status changes show success/failure and update list/detail state.
- FR-ADM-07: Admin UI includes loading, empty, error, retry, and mutation states.

### FR-COMPAT
- FR-COMPAT-01: Existing seeded member accounts remain usable unless explicitly disabled.
- FR-COMPAT-02: Existing campaigns, audience snapshots, member inbox, coupon wallet and claims remain unchanged.
- FR-COMPAT-03: Newly registered member appears in audience evaluation and can participate in future campaigns.
- FR-COMPAT-04: No migration deletes or rewrites existing user/member identity IDs.

## 7. Password & Validation Policy (Proposed)

- Email: maximum 320 chars; valid syntax; normalized lowercase; unique.
- Display name: required, trimmed, 1–120 chars.
- Password: minimum 10 characters; maximum 72 UTF-8 bytes to remain compatible with BCrypt; require at least one letter and one number. Avoid arbitrary complexity rules that cause poor usability.
- Confirm password must match; confirmPassword is frontend-only and never sent to persistence.
- Rate limits: registration by IP and email; reset request by IP/email; reset validation by token. Exact thresholds are to be confirmed before implementation.

## 8. Email / Gmail Configuration

Initial provider is Gmail SMTP, configured using environment variables (example names are proposals):

- `MAIL_HOST=smtp.gmail.com`
- `MAIL_PORT=587`
- `MAIL_USERNAME=<sender Gmail address>`
- `MAIL_PASSWORD=<Google App Password>`
- `MAIL_FROM=<sender address>`
- `APP_PUBLIC_BASE_URL=<public app origin>`
- `PASSWORD_RESET_TOKEN_TTL_MINUTES=30`

Use Gmail App Password rather than account's normal password; Gmail account must meet Google's prerequisites for App Passwords. `.env` is local/deployment configuration and must be gitignored; include `.env.example` with blank/non-secret placeholders. SMTP credentials must never be committed, surfaced in API, or written to logs.

## 9. UX Requirements

- Registration page uses Member storefront shell and matches current login styling.
- Login and register pages cross-link.
- Guest storefront shows registration CTA; authenticated MEMBER sees member/account navigation instead of registration CTA.
- Password fields provide show/hide controls, clear validation and disabled-submit/loading states.
- Forgot/reset pages have plain language and do not reveal whether an account exists.
- Admin Member Management follows existing Admin shell and reusable table/filter patterns; responsive enough to avoid horizontal overflow on narrow screens.

## 10. Security & Privacy

- Server-side role authorization; never trust client-supplied role/member IDs.
- CSRF protection applies to cookie-authenticated mutations and existing API client contract.
- Password hashes BCrypt; reset tokens hashed at rest and single use.
- Generic forgot-password response, rate limiting, anti-enumeration, safe reset-link origin.
- Disable member: revoke refresh sessions; prevent subsequent login/refresh; define access token invalidation.
- Admin list/detail return minimal data; no sensitive auth columns.
- Registration/reset endpoints must not log secrets, raw tokens, passwords, or email reset URL.
- Security tests cover duplicate registration race, role injection, reset-token reuse/expiry, CSRF, rate limit, disabled account, authorization.

## 11. Success Metrics

- New member can register and log in without seeded identity.
- Registration creates exactly one user and member profile; duplicate email cannot create duplicates.
- Password reset email is delivered in configured environment and reset token is single-use.
- Admin can find and disable/enable member without affecting ADMIN accounts.
- Existing campaign/member functionality regression tests remain green.
- `npm run typecheck`, `npm run build`, `npm test`, backend tests and manual end-to-end verification pass before acceptance.

## 12. Dependencies & Risks

- SMTP/Gmail App Password setup and deployment network access.
- Email deliverability, spam folder, quotas and Gmail policy limitations.
- Member status enforcement across login, refresh and authenticated requests.
- Race-safe email uniqueness and atomic creation of user/profile.
- Campaign audience behavior for new member profile defaults.
- Reset-link origin and frontend route support.

## 13. Release/Acceptance Boundary

This PRD defines proposed scope only. Implementation must follow approved phase plans and record automated/manual verification separately. Existing ADMIN account setup and current auth mechanisms are preservation requirements, not migration targets.
