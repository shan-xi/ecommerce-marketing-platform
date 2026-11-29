import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const app = await read('../src/app/App.tsx');
const css = await read('../src/styles.css');

test('Phase 3R homepage uses a storefront hierarchy with search, categories, hero and merchandising shelves', () => {
    for (const token of ['shop-header-main', 'shop-search', 'shop-category-nav', 'shop-hero-banner', 'shop-category-grid', 'shop-benefit-grid', 'shop-product-grid', 'shop-footer']) assert.ok(app.includes(token), `Missing storefront section ${token}`);
    assert.match(app, /Lifestyle Picks/);
    assert.match(app, /Popular Categories/);
});
test('Showcase search, category shortcuts and cart are visual-only with no fake functionality', () => {
    assert.match(app, /readOnly aria-describedby="search-disclaimer"/);
    assert.match(app, /Category links are for display only/);
    assert.match(app, /Shopping cart \(visual only\)/);
    assert.match(app, /Product details, purchases, and cart functionality are not available/);
    assert.doesNotMatch(app, /addToCart|submitSearch|productSearchApi|cartItems/);
});
test('Mock merchandise is disclosed and not represented as real catalog/inventory/reviews', () => {
    assert.match(app, /product names, images, prices, and labels below are illustrative UI content/);
    assert.match(app, /not actual products, prices, inventory, reviews, or promotions/);
    assert.match(app, /Showcase item · No purchase functionality/);
    const showcase = app.slice(app.indexOf('shop-product-grid'), app.indexOf('shop-campaign-bridge'));
    assert.doesNotMatch(showcase, /<button|Add to cart|Buy now|href=.*product/);
});
test('Campaign bridge only links existing member routes and does not fabricate public campaign discovery', () => {
    assert.match(app, /A public campaign discovery list is not currently available/);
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
