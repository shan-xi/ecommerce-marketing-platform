import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const app = await readFile(new URL('../src/app/App.tsx', import.meta.url), 'utf8');
const login = await readFile(new URL('../src/features/auth/LoginForm.tsx', import.meta.url), 'utf8');
const docs = await readFile(new URL('../../docs/prd/prd-ui-refactor/ACCEPTANCE_CRITERIA.md', import.meta.url), 'utf8');

test('authenticated MEMBER can stay on the storefront root while ADMIN still routes to admin', () => {
    assert.match(app, /if \(user && route === '\/' && user\.role === 'ADMIN'\)/);
    assert.doesNotMatch(app, /navigate\(user\.role === 'ADMIN' \? '\/admin' : '\/member', true\)/);
    assert.match(app, /if \(route === '\/'\) return <Storefront\/>/);
});

test('member login defaults to storefront and honors safe returnTo; admin login defaults to admin', () => {
    assert.match(login, /navigate\(returnTo \?\? \(expectedRole === 'ADMIN' \? '\/admin' : '\/'\), true\)/);
    assert.match(login, /safeReturnTo\([^,]+, expectedRole\)/);
});

test('homepage login routing acceptance criteria are documented', () => {
    assert.match(docs, /AUTH-05.*無 returnTo 時停留在 Storefront/);
    assert.match(docs, /已登入 MEMBER 開啟 `\/`.*停留在 Storefront/);
});
