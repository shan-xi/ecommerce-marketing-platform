import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const app = await read('../src/app/App.tsx');
const layout = await read('../src/layouts/MemberLayout.tsx');
const inbox = await read('../src/features/engagement/MemberInbox.tsx');
const landing = await read('../src/features/engagement/CampaignLandingPage.tsx');
const css = await read('../src/styles.css');
const memberApi = await read('../src/shared/lib/memberApi.ts');

test('Phase 3 Home preserves existing routes and does not add campaign discovery', () => {
    for (const route of ['/member/profile', '/member/messages', '/member/coupons', '/member/login']) assert.ok(app.includes(route));
    assert.match(app, /未提供公開活動探索列表/);
    assert.match(app, /會員登入/);
    assert.match(app, /歡迎回來/);
    assert.doesNotMatch(app, /fakeCampaign|mockCampaignList/);
});
test('Member navigation exposes active state and keeps Admin link low prominence in footer', () => {
    assert.match(layout, /aria-current={currentPath === item\.path \? 'page' : undefined}/);
    assert.match(layout, /href="\/admin\/login"/);
    assert.match(layout, /setLogoutError/);
    assert.match(css, /\.store-header nav a\.is-active/);
});
test('Profile stays API-backed and read-only with sensitive fields collapsed and secondary', () => {
    assert.match(app, /getMemberProfile\(\)/);
    assert.match(app, /profile-sensitive/);
    assert.match(app, /<details className="profile-sensitive">/);
    assert.match(app, /累積消費/);
    assert.match(app, /formatMemberMoney/);
    assert.doesNotMatch(app, /updateMemberProfile|saveProfile/);
});
test('Inbox keeps visibility-threshold impressions and click-before-navigation behavior', () => {
    assert.match(inbox, /intersectionRatio >= 0\.5/);
    assert.match(inbox, /recordCampaignEvent\(message\.campaignId, 'IMPRESSION', message\.id\)/);
    assert.match(inbox, /await recordCampaignEvent\(message\.campaignId, 'CLICK', message\.id\)/);
    assert.match(inbox, /window\.location\.assign\(`\/campaigns\/\$\{message\.campaignId\}`\)/);
    assert.match(inbox, /Tracking failure must not block/);
    assert.match(inbox, /setOpening\(true\)/);
});
test('Coupon Wallet renders only API claims and date-supported state without redemption actions', () => {
    assert.match(memberApi, /getMemberCoupons/);
    assert.match(app, /couponDateState/);
    assert.match(app, /尚未生效/);
    assert.match(app, /已過期/);
    assert.match(app, /不提供核銷或結帳功能/);
    assert.doesNotMatch(app, /redeemCoupon|checkout|付款/);
});
test('Campaign landing keeps server-derived claim state, safe login return and idempotent claim handling', () => {
    assert.match(landing, /coupon\.memberStatus === 'AVAILABLE'/);
    assert.match(landing, /campaign\.claimable/);
    assert.match(landing, /eligible === true/);
    assert.match(landing, /phase8:claim:/);
    assert.match(landing, /crypto\.randomUUID\(\)/);
    assert.match(landing, /beginLogin/);
    assert.match(landing, /window\.location\.assign/);
    assert.match(landing, /claiming !== null/);
    assert.match(landing, /LANDING_PAGE_VIEW/);
});
test('Phase 3 responsive, focus and accessible status patterns are present', () => {
    assert.match(css, /@media \(max-width: 767px\)/);
    assert.match(css, /@media \(max-width: 375px\)/);
    assert.match(css, /:focus-visible/);
    assert.match(inbox, /aria-live="polite"/);
    assert.match(landing, /role="alert"/);
    assert.match(landing, /role="status"/);
});
