# UI Refactor Phase 2 — User Test Checklist

**Status:** USER-APPROVED (2026-11-29)
**Approved baseline:** `ecommerce-marketing-platform-v0.1.0-prd-ui-refactor-phase2-approved.zip`  
**Test order:** 2A → 2B → 2C → 2D  
**Test environment:** Run the frontend against the compatible backend; use an ADMIN account.

## 2A — Shared Admin UI + Audience

- [ ] `/admin/audience` loads and list shows API-backed data.
- [ ] Loading, empty, error and retry states behave correctly.
- [ ] Pagination works, if the API returns multiple pages.
- [ ] Create a segment; required name and conditions validate.
- [ ] Edit an existing segment; save changes and see updated values.
- [ ] Add/remove conditions; minimum one condition is enforced.
- [ ] Enum values and operators change correctly with field type.
- [ ] Numeric, IN/NOT IN and date/time values validate.
- [ ] Preview result shows count and sample; zero-result preview is clear.
- [ ] Preview/API error is displayed without falsely claiming success.
- [ ] Verify no change to Audience request payload/API contract.

## 2B — Campaign list + workspace

- [ ] Campaign list shows real API data, statuses and dates.
- [ ] Filter by each supported status; pagination works.
- [ ] Empty and error states are distinguishable; retry reloads.
- [ ] Create a Draft with required fields and a saved segment or rules.
- [ ] Invalid date range, missing required fields and invalid rules are rejected.
- [ ] Save succeeds and appears in list; edit existing Draft and save.
- [ ] Open workspace sections: Basic Info, Audience, Coupons, Message & Delivery.
- [ ] Audience segment/rules selection saves and preview uses existing API.
- [ ] Non-Draft campaigns show locked basic/audience editing.
- [ ] Analytics navigation remains on `/admin/campaigns/:id/analytics`.

## 2C — Coupon / Message / Lifecycle / Delivery

- [ ] Coupon list loads and empty state is clear.
- [ ] Create/edit coupon with valid values; verify persisted values.
- [ ] Percentage discount cannot exceed 100; discount must be positive.
- [ ] Quantity is integer and cannot be below claimed quantity.
- [ ] Minimum order amount cannot be negative; start must precede end.
- [ ] Campaign non-Draft coupon editing is read-only.
- [ ] Message fetch/edit/save; failed save preserves entered content.
- [ ] Publish shows confirmation and accurate outcome/warning.
- [ ] Pause shows confirmation and refreshes campaign state.
- [ ] Delivery shows API status, processed/total, attempts and last error.
- [ ] Retry appears only when API says retryable; confirm, then disable while pending.
- [ ] No operation shows success when the API call fails.

## 2D — Analytics + Responsive / Accessibility

- [ ] Analytics values and labels match the backend; no metric meaning changed.
- [ ] Empty/error/reload states work.
- [ ] Coupon performance table remains readable.
- [ ] Check widths: 1440px desktop, 768px tablet, 375px mobile.
- [ ] No page-level horizontal overflow.
- [ ] Tables scroll within their container where necessary.
- [ ] Keyboard tab order and visible focus are usable.
- [ ] Form labels, field validation and status messages are accessible.
- [ ] Confirm/prompt dialogs can be operated and dismissed appropriately.

## Test result / approval record

**Overall result: APPROVED by user (2026-11-29).** The approved ZIP is the baseline cited above.

Use one of:

- **APPROVED:** Core workflow works; no blocking issue.
- **NEEDS FIX:** Include the page, steps, expected/actual behavior, and screenshot or log.
- **NOT TESTED:** Cannot complete due to backend, account, or environment constraint.

User approval is recorded for the overall Phase 2 changes. Automated test rerun on the approved baseline: `npm test` **36/36 PASS** (2026-11-29). Typecheck/build remain **NOT VERIFIED** in this environment. The manual checkboxes below are not individually evidenced in this archive; approval does not imply each checkbox was independently documented.
