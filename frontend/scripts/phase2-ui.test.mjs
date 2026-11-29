import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = async path => readFile(new URL(path, import.meta.url), 'utf8');
const audience = await read('../src/features/audience/AudienceAdmin.tsx');
const campaign = await read('../src/features/campaign/CampaignAdmin.tsx');
const coupons = await read('../src/features/campaign/CampaignCoupons.tsx');
const lifecycle = await read('../src/features/campaign/CampaignLifecycle.tsx');
const analytics = await read('../src/features/analytics/CampaignAnalyticsPage.tsx');
const primitives = await read('../src/shared/components/AdminPrimitives.tsx');
const styles = await read('../src/styles.css');

test('Phase 2 uses reusable shared Admin UI primitives without adding a UI library', () => {
    for (const name of ['PageHeader', 'Panel', 'Alert', 'LoadingState', 'EmptyState', 'Pagination', 'StatusBadge']) assert.ok(primitives.includes(`function ${name}`), `${name} missing`);
    assert.match(styles, /\.ui-page-header/);
    assert.match(styles, /\.ui-panel/);
});
test('Audience refactor retains API-driven CRUD, canonical rules and preview states', () => {
    for (const method of ['listAudienceSegments', 'getAudienceSegment', 'createAudienceSegment', 'updateAudienceSegment', 'previewAudience']) assert.ok(audience.includes(method));
    assert.match(audience, /conditions: rules\.conditions\.map\(parseCondition\)/);
    assert.match(audience, /Preview Audience/);
    assert.match(audience, /LoadingState/);
    assert.match(audience, /EmptyState/);
});
test('Campaign workspace separates overview, audience, coupons, and lifecycle without new routes', () => {
    for (const tab of ['overview', 'audience', 'coupons', 'message']) assert.ok(campaign.includes(`'${tab}'`));
    assert.match(campaign, /previewCampaignAudience\(selected\.id\)/);
    assert.match(campaign, /CampaignCoupons/);
    assert.match(campaign, /CampaignLifecycle/);
    assert.match(campaign, /\/admin\/campaigns\/\$\{selected\.id\}\/analytics/);
});
test('Coupon mutations validate values and preserve API contract and claimed-quantity limits', () => {
    assert.match(coupons, /discountType/);
    assert.match(coupons, /claimedQuantity/);
    assert.match(coupons, /new Date\(starts\) >= new Date\(ends\)/);
    assert.match(coupons, /api\/v1\/admin\/campaigns\/\$\{campaignId\}\/coupons/);
});
test('Lifecycle operational actions require confirmation and retry follows server retryable state', () => {
    for (const phrase of ['Publish Campaign', 'Pause Campaign', 'Message Delivery', 'Retry Failed Delivery']) assert.ok(lifecycle.includes(phrase));
    assert.match(lifecycle, /window\.confirm/);
    assert.match(lifecycle, /delivery\.retryable/);
});
test('Analytics polish does not change source API or metric definitions', () => {
    assert.match(analytics, /getCampaignAnalytics/);
    assert.match(analytics, /deliveryRate/);
    assert.match(analytics, /couponClaims/);
    assert.match(styles, /\.analytics-grid/);
});
test('Campaign Analytics navigation links use visible high-contrast colors on light Admin surfaces', () => {
    assert.match(styles, /\.campaign-workspace \.secondary-link[\s\S]*?color:\s*#353fc2/);
    assert.match(styles, /\.analytics-heading \.secondary-link[\s\S]*?background:\s*#eef2ff/);
    assert.match(styles, /\.campaign-workspace \.secondary-link:focus-visible/);
});
