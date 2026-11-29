import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const app = await read('../src/app/App.tsx');
const css = await read('../src/styles.css');

test('Phase 3R homepage uses a storefront hierarchy with search, categories, hero and merchandising shelves', () => {
    for (const token of ['shop-header-main', 'shop-search', 'shop-category-nav', 'shop-hero-banner', 'shop-category-grid', 'shop-benefit-grid', 'shop-product-grid', 'shop-footer']) assert.ok(app.includes(token), `Missing storefront section ${token}`);
    assert.match(app, /生活好物精選/);
    assert.match(app, /熱門分類/);
});
test('Showcase search, category shortcuts and cart are visual-only with no fake functionality', () => {
    assert.match(app, /readOnly aria-describedby="search-disclaimer"/);
    assert.match(app, /分類入口為視覺展示/);
    assert.match(app, /購物車，僅視覺示意/);
    assert.match(app, /不提供商品詳情、購買或購物車功能/);
    assert.doesNotMatch(app, /addToCart|submitSearch|productSearchApi|cartItems/);
});
test('Mock merchandise is disclosed and not represented as real catalog/inventory/reviews', () => {
    assert.match(app, /商品名稱、圖片、價格與標籤皆為 UI 示意/);
    assert.match(app, /非實際商品、價格、庫存、評價或促銷/);
    assert.match(app, /展示商品・無購買功能/);
    const showcase = app.slice(app.indexOf('shop-product-grid'), app.indexOf('shop-campaign-bridge'));
    assert.doesNotMatch(showcase, /<button|加入購物車|立即購買|href=.*product/);
});
test('Campaign bridge only links existing member routes and does not fabricate public campaign discovery', () => {
    assert.match(app, /尚未提供公開活動探索列表/);
    for (const route of ['/member/messages', '/member/coupons', '/member/profile', '/member/login']) assert.ok(app.includes(route));
    assert.doesNotMatch(app, /campaignId:\s*['"`]|\/campaigns\/[0-9a-f]{8}/i);
});
test('Guest homepage keeps discreet Admin footer and role-aware member entry', () => {
    assert.match(app, /href="\/admin\/login"/);
    assert.match(app, /user \? '\/member\/messages' : loginHref/);
    assert.match(app, /user \? '\/member\/coupons' : loginHref/);
});
test('Homepage responsive styles cover tablet, mobile and narrow viewport and keyboard focus', () => {
    assert.match(css, /@media \(max-width: 1050px\)/);
    assert.match(css, /@media \(max-width: 760px\)/);
    assert.match(css, /@media \(max-width: 375px\)/);
    assert.match(css, /\.ecommerce-home a:focus-visible/);
    assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
