# Coupon Wallet UI Refinement — Test Checklist

## Automated / source checks
- [x] Compact ticket markup exists
- [x] Coupon discount/value, name, campaign, description, minimum spend, validity, claim date retained
- [x] Status styling for active / pending / expired
- [x] Responsive single-column behavior for narrower screens
- [x] Loading, error, and empty states unchanged

## Manual QA (pending)
- [ ] Desktop (1440px): cards feel compact and scan easily
- [ ] Tablet (768px): layout and wrapping are clean
- [ ] Mobile (375px): no overflow; value block remains readable
- [ ] Narrow mobile (320px): no clipped coupon names or dates
- [ ] Long coupon/campaign names and descriptions wrap gracefully
- [ ] Status states match API dates
- [ ] Existing coupon API data renders correctly
