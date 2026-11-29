# UI Refactor Phase 2 — Admin Feature UX Refactor

**Status:** **APPROVED by user testing** (2026-11-29) **Date:** 2026-11-29 **Baseline:** User-approved Phase 2 ZIP
(`ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`)

## 1. Goal

Phase 1 established separate portals, routing/auth guardrails, layouts, and connected existing feature pages. Phase 2
will move from shell-level refactor to **feature-level Admin workflow usability and consistency**, focusing on existing
functions rather than adding capabilities.

Success means an Admin can work through Audience and Campaign workflows with consistent information hierarchy, readable
forms/tables, predictable states, and feedback, while preserving API payloads and business behavior.

## 2. Current baseline / gap

The approved baseline contains these feature components mounted inside the Admin shell:

- `AudienceAdmin.tsx` (~271 lines): segment list, create/edit, rule configuration and preview are still housed in a
  feature component and need a UX audit/organization.
- `CampaignAdmin.tsx` (~237 lines): campaign list and editing flow remains a single component-level experience;
  workspace hierarchy needs refinement.
- `CampaignCoupons.tsx` (~149 lines): coupon management remains a separate existing component, with constraints and
  feedback to be made clearer.
- `CampaignLifecycle.tsx` (~160 lines): message, publish/pause and delivery/retry behaviors remain connected, but
  interaction states need consistent presentation.
- `CampaignAnalyticsPage.tsx` (~149 lines): existing analytics content is preserved; presentation consistency and
  responsive readability remain to be audited.

These size figures are a snapshot from the approved ZIP, not a quality rating. No new backend capability is assumed.

## 3. Scope

### Included

- Admin shared component/pattern audit and consolidation where it reduces duplication: PageHeader, section/panel,
  field/validation, button/action, status badge, table wrapper, empty/loading/error/retry, confirmation and inline
  feedback.
- Audience list, create/edit, rule builder and preview UX.
- Campaign list, create/edit, campaign detail/workspace information architecture.
- Coupon CRUD interface and constraint messaging.
- Message edit/save, lifecycle Publish/Pause confirmation, Delivery Status and retry affordances.
- Analytics layout/presentation cleanup, preserving metric semantics.
- Desktop-first responsive behavior plus tablet/mobile checks, accessibility basics, automated and manual regression.

### Not included

- Any new backend API or database/schema changes.
- Global dashboard aggregate KPIs or fabricated data.
- Public campaign discovery/listing.
- Member portal redesign (deferred to a later phase).
- Profile edit, message read/unread, coupon redemption, checkout/payment/order/product/cart.
- Auth redesign, token/session storage changes, cookie/CSRF/refresh behavior changes.
- Changes to claim idempotency, event tracking semantics, API DTOs, permission rules.
- Introducing a UI framework or router dependency; continue CSS tokens + self-built components and lightweight routing.

## 4. Proposed staged work

### Phase 2A — Shared Admin patterns + Audience

**Work**

1. Audit current Admin styles and identify repeated patterns; do not rebuild unrelated components.
2. Establish or refine reusable primitives and states using current CSS tokens.
3. Refactor Audience Segments list: hierarchy, action placement, pagination, status/empty/error/loading.
4. Refactor create/edit form layout, field hints/validation and save feedback.
5. Improve rule builder readability and Preview presentation; preserve rule JSON/payload contract.

**Exit**

- Audience CRUD and Preview can be completed without regressions.
- Common primitives are used in Audience and are ready for Campaign reuse.
- API contract unchanged.

### Phase 2B — Campaign list + workspace

**Work**

1. Improve campaign list hierarchy, status, dates, create action, paging and supported filtering.
2. Make create/edit form a structured workflow with clear validation and submit feedback.
3. Organize campaign detail as workspace sections: Overview/Basic Info, Audience, Coupons, Message & Delivery. Keep
   Analytics on the existing analytics route unless route changes are explicitly approved.
4. Improve Audience Preview state and feedback in context.

**Exit**

- Create/read/update/list and audience-preview flows work with the existing endpoints.
- User can understand current campaign status and next available action.
- Existing route and navigation compatibility maintained.

### Phase 2C — Coupon + Message + Lifecycle/Delivery

**Work**

1. Clarify coupon create/edit/list, constraints and validation messages.
2. Improve message editor, save feedback and failure handling.
3. Publish/Pause confirmation states explain the action; prevent accidental/double submission.
4. Delivery progress, retryable condition, attempts and last-error details are readable.
5. Retry is disabled while pending and only offered when existing backend response permits.

**Exit**

- Existing coupon/message/lifecycle/delivery behaviors are regression-tested.
- No fake success or client-invented status.

### Phase 2D — Analytics polish + final QA

**Work**

1. Improve page layout, section grouping, labels, chart/table readability and responsive handling.
2. Preserve exact analytics calculations and labels/semantics derived from API.
3. Run all Phase 2 acceptance checks, tests and responsive/accessibility review.
4. Update implementation report with evidence, issues and remaining scope.

**Exit**

- Typecheck/build/tests pass in a dependency-ready environment.
- Core Admin workflow manual checks recorded.
- Any unverified or blocked acceptance criteria remain explicitly listed.

## 5. Suggested implementation order

1. 2A Audience + reusable primitives (smallest workflow, validates component patterns).
2. 2B Campaign list and basic editor.
3. 2B Campaign workspace composition.
4. 2C Coupons.
5. 2C Message + Lifecycle/Delivery.
6. 2D Analytics polish.
7. Cross-page QA and cleanup.

## 6. UX standards / design guardrails

- Use one page header pattern: title, concise context, primary action aligned consistently.
- Use predictable content width, spacing, surface, border and typography tokens.
- Forms: group related fields; visible labels; field-level errors; disable submit while pending; preserve input on
  failure.
- Tables: clear columns, readable status labels, actions visible; support narrow view without page overflow.
- States: loading, empty, error/retry, success and submitting must be explicit and not color-only.
- Confirm destructive or operational actions (Publish/Pause/Retry where required) and provide clear post-action
  feedback.
- Avoid decorative metrics or placeholders that resemble real business data.
- Prefer accessible native controls and consistent focus styles.

## 7. Test plan

### Automated

- `npm run typecheck`
- `npm run build`
- `npm test`
- Extend tests for the modified workflow components/API client behavior where practical.

### Manual functional regression

- Audience: list/paging, create, read/edit, save, rule validation, preview, API error/retry.
- Campaign: list/paging/status, create, edit/save, audience preview, open workspace.
- Coupons: list/create/edit and constraints (including claimed restrictions).
- Message: fetch/edit/save and failed save retains input.
- Lifecycle: Publish/Pause confirmation, success/error and refresh.
- Delivery: status display, retryable/non-retryable, retry pending prevention.
- Analytics: data/error/empty states and no changed metric interpretation.

### Responsive/accessibility

- Viewports: 1440px desktop, 768px tablet, 375px mobile.
- No page-level horizontal overflow.
- Keyboard navigation, focus visibility, labels and field errors, dialogs focus/Esc behavior, and status messages.

## 8. Risks and mitigation

| Risk                                      | Mitigation                                                                                 |
|-------------------------------------------|--------------------------------------------------------------------------------------------|
| Feature refactor changes API behavior     | Keep API clients/DTOs stable; use regression tests and review payload diffs                |
| Campaign workspace becomes too complex    | Separate sections and keep Analytics route; avoid large all-in-one form                    |
| Shared components become over-generalized | Extract only repeated patterns proven across at least two screens                          |
| Backend API lacks needed fields           | Display only response-backed fields; log a separate backend requirement instead of mocking |
| Retry/publish actions duplicated          | Pending-state lock, server-response-driven availability, confirmation                      |
| Responsive tables degrade usability       | Horizontal table scroll or compact row presentation; test narrow viewport                  |

## 9. Decisions applied for this implementation

1. Confirm Phase 2 scope and order (recommended: Audience first, then Campaign workflow).
2. Confirm whether campaign detail should be section-based within current route or tabs; recommendation: clearly
   separated sections/tabs inside workspace, preserve existing analytics route and avoid adding routes until needed.
3. Confirm whether Phase 2 should include visual polish for Analytics or defer it; recommendation: include limited
   presentation polish, not metric redesign.

## 10. Phase 2 completion record

- User approval: **APPROVED**, explicitly stated on 2026-11-29 based on the uploaded approved ZIP.
- User-facing color issue: Campaign Analytics navigation link contrast was corrected and the user confirmed “work!”.
- Automated test rerun against this approved ZIP on 2026-11-29: `npm test` **36/36 PASS**.
- `npm run typecheck`: **NOT VERIFIED** (dependencies/environment not confirmed).
- `npm run build`: **NOT VERIFIED** (dependencies/environment not confirmed).
- Detailed manual checklist evidence/screenshots: not included in the archive; the user's overall approval is recorded, but individual checklist items are not retrospectively marked as evidenced.
- Remaining technical verification: typecheck/build and any future regressions. These do not change the user's milestone approval.

### Approval boundary

Approval means the user accepts the Phase 2 UI changes in this baseline. It does not claim backend/API changes, nor that every automated or technical check was executed by the user. Phase 3 is a separate planning milestone.
