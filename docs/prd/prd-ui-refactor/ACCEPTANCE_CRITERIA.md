# Acceptance Criteria — UI Refactor

## A. Authentication / routing

| ID      | Scenario                                    | Expected                                |
|---------|---------------------------------------------|-----------------------------------------|
| AUTH-01 | 未登入開啟 `/admin`                         | 導向 `/admin/login`，保留安全 returnTo  |
| AUTH-02 | ADMIN 由 `/admin/login` 登入                | 進入 `/admin`                           |
| AUTH-03 | MEMBER 在 `/admin/login` 輸入正確帳密       | 顯示角色不符，不進入 Admin              |
| AUTH-04 | 未登入開啟 `/member/messages`               | 導向 `/member/login?returnTo=...`       |
| AUTH-05 | MEMBER 由 `/member/login` 登入              | 返回合法 returnTo；無 returnTo 時停留在 Storefront `/` |
| AUTH-05A | 已登入 MEMBER 開啟 `/`                    | 停留在 Storefront，不強制導向 `/member` |
| AUTH-05B | Storefront 會員可返回首頁                    | 品牌 Logo / 首頁連結可回到 `/`，不因登入狀態被攔截 |
| AUTH-06 | ADMIN 由 `/member/login` 登入               | 顯示角色不符，不進入 Member             |
| AUTH-07 | 登入狀態重新整理                            | `/auth/me` 還原正確角色與 session       |
| AUTH-08 | Access token 過期                           | 沿用 refresh 流程，成功後原請求重試一次 |
| AUTH-09 | Logout API 成功                             | 清除 user state 並回 Portal 公開入口    |
| AUTH-10 | Logout API 失敗                             | 不顯示登出成功，保留登入狀態與錯誤      |
| AUTH-11 | returnTo 為外部 URL / `//host` / 不允許路徑 | 忽略並導向預設頁                        |
| AUTH-12 | 直接呼叫 admin API 的 MEMBER                | 後端回 403；UI 顯示無權限               |

## B. Admin

| ID     | Scenario              | Expected                                     |
|--------|-----------------------|----------------------------------------------|
| ADM-01 | Admin 登入頁          | 不顯示 Sidebar/後台 Topbar                   |
| ADM-02 | 登入後開啟 `/admin`   | 顯示 Sidebar、Topbar、user menu              |
| ADM-03 | Topbar user identity  | 顯示 ADMIN 與 API 提供的 userId，不虛構姓名  |
| ADM-04 | 點 Sidebar Audience   | 顯示 Audience Segments                       |
| ADM-05 | Audience CRUD/Preview | 對應既有 API，成功/失敗狀態正確              |
| ADM-06 | Campaign list/filter  | 使用既有分頁與 status API                    |
| ADM-07 | Campaign create/edit  | 儲存至既有 API，驗證錯誤可見                 |
| ADM-08 | Coupon create/update  | 遵守 draft/claimed constraints，錯誤不被吞掉 |
| ADM-09 | Message save          | GET/PUT API 資料一致                         |
| ADM-10 | Publish/Pause         | 有確認提示，成功後更新狀態                   |
| ADM-11 | Delivery status/retry | 顯示進度與錯誤；僅 retryable 時可重試        |
| ADM-12 | Analytics             | 所有既有指標保留，不更改分母/分子語意        |
| ADM-13 | 無 Campaign 資料      | 顯示 empty state，不顯示假 KPI               |
| ADM-14 | Mobile sidebar        | Drawer 可開啟/關閉並可鍵盤操作               |

## C. Member

| ID     | Scenario               | Expected                          |
|--------|------------------------|-----------------------------------|
| MEM-01 | 訪客開啟 `/`           | 顯示 Member Storefront 與登入入口 |
| MEM-02 | 會員登入後預設落點     | 停留在 Storefront `/`；會員中心 `/member` 可由導覽主動進入 |
| MEM-02A | 開啟 `/member` 會員中心 | 顯示會員快捷入口                  |
| MEM-03 | Member profile         | 只顯示 profile API 實際欄位       |
| MEM-04 | Member inbox           | 顯示已送達訊息與空/錯誤狀態       |
| MEM-05 | 訊息卡片進入 viewport  | 保留 IMPRESSION event             |
| MEM-06 | 點「查看活動」         | 記錄 CLICK 後前往活動頁           |
| MEM-07 | Coupon wallet          | 顯示會員 API 回傳已領取優惠券     |
| MEM-08 | 無優惠券               | 顯示 empty state 與活動入口       |
| MEM-09 | 訪客在活動頁按領取     | 導向會員登入並保留活動 returnTo   |
| MEM-10 | 登入返回活動頁         | 不自動領券；須再次按領取          |
| MEM-11 | 不符合資格/已領取/額滿 | 顯示後端狀態，不自行推算          |
| MEM-12 | 領券重複提交/重試      | 保留 idempotency key，結果一致    |
| MEM-13 | Member logout          | 清除 session 並回首頁             |

## D. Quality / Responsive / Accessibility

- [ ] Desktop 1440px、Tablet 768px、Mobile 375px 無全頁水平溢出。
- [ ] 所有表單有可見 label、必要欄位提示與錯誤關聯。
- [ ] Drawer/Modal 支援鍵盤、Esc 與 focus return。
- [ ] Loading/Success/Error 不只依顏色表達。
- [ ] API request race 不會讓舊資料覆蓋目前 route。
- [ ] `npm run typecheck`、`npm run build`、`npm test` 通過。

## Phase 1 Approval Status (2026-11-28)

**Milestone:** User-tested and approved. The approved source is the uploaded
`ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase1-approved.zip`. This records milestone acceptance only;
detailed evidence for each case below is not attached to the project archive. Therefore individual cases remain
**evidence not recorded** rather than being retroactively marked pass.

## Phase 2 — Proposed acceptance criteria (planning)

### Admin UI consistency and Audience

- [ ] Shared page heading, action area, panel, field, button, badge, table, empty/loading/error and confirmation
  patterns are used consistently.
- [ ] Audience list supports existing pagination and clear empty/error/retry states.
- [ ] Audience create/edit forms have grouped fields, clear validation and unsaved-change behavior (where supported
  without altering API semantics).
- [ ] Rule builder is understandable, keyboard operable and does not change rule payload meaning.
- [ ] Preview results clearly distinguish loading, result, no-match and error states; API semantics remain unchanged.

### Campaign list and workspace

- [ ] Campaign list has clear title/description, primary action, search/filter controls only where supported, status
  labels, date presentation and pagination.
- [ ] Create/edit flow has clear validation, submit/loading/success/error feedback and no duplicate submission.
- [ ] Campaign workspace separates Basic Info, Audience, Coupons, Message/Delivery and Analytics (Analytics remains at
  existing route unless routing change is separately approved).
- [ ] Existing campaign and audience-preview API behaviors are retained.
- [ ] Status transitions are clear; Publish/Pause have confirmation and refresh state after success.

### Coupon, Message, Lifecycle, Delivery

- [ ] Coupon list/create/edit UX shows relevant constraints and API errors; claimed-coupon restrictions are respected.
- [ ] Message editor supports save state, validation and error feedback without losing unsaved text on failed save.
- [ ] Delivery status clearly shows existing server-provided progress, retry eligibility and error details.
- [ ] Retry is only available when server state permits and cannot be submitted repeatedly while pending.

### Analytics and quality

- [ ] Analytics layout improves scanability without changing metric definitions, numerator/denominator, or source data.
- [ ] All affected Admin pages are checked at desktop/tablet/mobile widths without page-level horizontal overflow.
- [ ] Keyboard access, visible focus, label associations, dialogs, and non-color-only status communication are checked.
- [ ] Typecheck, build, tests pass; API regression checks cover all touched existing endpoints.

**Phase 2 out of scope:** new backend APIs, invented KPI aggregates, public campaign discovery, profile mutation,
message read/unread, coupon redemption, product catalog, cart, checkout, payments, orders, or changes to
auth/cookie/CSRF/refresh/idempotency/event contracts.


## Phase 2 Approval (2026-11-29)

**Overall acceptance: APPROVED by user.** Baseline: `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`. The user tested the changes and explicitly approved Phase 2. The automated suite rerun against the approved baseline passed **36/36**. Typecheck/build remain not verified in this environment. Individual checklist items/screenshots were not included; do not treat them as separate evidence-backed passes.

## Phase 3 — Member Storefront UX Refinement (USER APPROVED — 2026-11-29)

User authorized implementation of the planned scope on 2026-11-29. The implementation was delivered and user acceptance for the combined Phase 3 UI refinement package is recorded (2026-11-29). Manual QA and technical verification evidence remain pending/unverified where noted. See `PHASE3_PLAN.md`, `PHASE3_TEST_CHECKLIST.md`, and `PHASE3_IMPLEMENTATION_REPORT.md`. Automated source regression tests pass 43/43; Typecheck is blocked by unavailable dependencies, Build not run, and live API/browser checks remain NOT TESTED.

## Phase 3R — Homepage Ecommerce Experience Refinement (USER APPROVED — 2026-11-29; technical/manual QA gaps tracked)

- [x] Homepage first viewport storefront hierarchy implemented (source reviewed; visual QA pending).
- [x] Header has brand treatment, visual-only search, member utility links, and category navigation; search/cart are non-functional and disclosed.
- [x] Hero/promotional composition and category shortcuts implemented.
- [x] Member benefit links route only to existing Messages, Coupon Wallet/Profile/Login routes; no fabricated campaign discovery.
- [x] Mock product shelves/cards are clearly labelled as UI showcase (not real products/prices/inventory) and non-purchasable.
- [x] Guest/member utility links are role-aware; Admin entry remains discreet in footer (source review; manual role QA pending).
- [ ] All Admin, Member, campaign claim, API, auth/session/CSRF, idempotency, and event-tracking capabilities in the preservation matrix of `HOMEPAGE_ECOMMERCE_REFINEMENT_PLAN.md` regress without change (manual regression pending).
- [ ] Desktop 1440px, tablet 768px, mobile 375px; narrow mobile smoke test; no page-level overflow (responsive CSS implemented, visual QA pending).
- [ ] Accessibility and keyboard checks recorded (focus styles/source semantics implemented; manual QA pending).
- [x] Homepage source-regression tests added; `npm test` result recorded below. Typecheck/build, browser console/network and live API evidence pending.
- [x] Owner approval recorded for the combined Phase 3 UI refinement package on 2026-11-29 (manual evidence for individual checklist cases remains outstanding).

**Status:** Implemented and user-approved. Checklist marks below still distinguish source checks from manual QA evidence; approval is not a substitute for unperformed tests.


### Phase 3R implementation evidence (2026-11-29)

- Implementation candidate completed according to approved plan. H1–H4 implemented; H5 source/automated checks recorded.
- `npm test`: result recorded in `PHASE3R_IMPLEMENTATION_REPORT.md`.
- Typecheck/build/browser/manual/core-feature regression: pending or blocked; do not mark acceptance until owner testing.
\n## Coupon Wallet UI Refinement\n- Coupon cards use a compact ticket-style layout and present discount value prominently.\n- Campaign/coupon title, description, minimum spend, validity, and claimed date remain visible.\n- Active, pending, and expired states are distinguishable.\n- Responsive layout works without horizontal overflow.\n- Existing loading/error/empty states and coupon API behavior are preserved.\n- No redeem, cart, or checkout functionality is introduced.\n

### AUTH-06 — Role-specific logout destination

- Admin 登出成功後回到 `/admin/login`（後台登入入口），不回到電商首頁。
- Member 登出成功後回到 `/`（電商會員首頁）。
- 登出失敗時保留目前登入狀態並顯示錯誤訊息，不進行導頁。


## Phase 3 UI Refactor Refinement — Approval Record

- [x] User explicitly approved the package ZIP `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase3-refinement-approved.zip` on 2026-11-29.
- [x] Accepted refinements include homepage storefront UI, MEMBER post-login destination/root behavior, Coupon Wallet compact ticket UI, and role-specific logout destinations.
- [ ] Typecheck and production build evidence (not run/blocked in delivery environment).
- [ ] Browser/manual and live API regression evidence (not included with approval).

**Acceptance:** Product/UI refinement milestone is APPROVED. Technical verification items remain NOT VERIFIED, not assumed PASS.
