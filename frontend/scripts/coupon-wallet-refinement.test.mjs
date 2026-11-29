import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const app = await readFile(new URL('../src/app/App.tsx', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('coupon wallet uses compact ticket presentation and keeps claimed coupon details', () => {
    assert.match(app, /coupon-ticket-value/);
    assert.match(app, /coupon-ticket-content/);
    assert.match(app, /最低消費/);
    assert.match(app, /有效期限/);
    assert.match(app, /領取於/);
    assert.match(app, /couponDateState/);
    assert.match(css, /coupon-card\.coupon-ticket/);
    assert.match(css, /coupon-ticket-meta/);
});

test('coupon ticket responsive layout supports mobile widths and status styling', () => {
    assert.match(css, /@media \(max-width: 480px\)[\s\S]*coupon-card\.coupon-ticket/);
    assert.match(css, /coupon-ticket\.expired/);
    assert.match(css, /coupon-ticket\.pending/);
});
