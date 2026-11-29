import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const adminLayout = await readFile(new URL('../src/layouts/AdminLayout.tsx', import.meta.url), 'utf8');
const acceptance = await readFile(new URL('../../docs/prd/prd-ui-refactor/ACCEPTANCE_CRITERIA.md', import.meta.url), 'utf8');

test('admin logout returns to admin login portal and surfaces logout errors', () => {
    assert.match(adminLayout, /signOut\(\)\.then\(\(\) => navigate\('\/admin\/login'\)/);
    assert.match(adminLayout, /logoutError && <div className=\"store-global-alert\" role=\"alert\">/);
    assert.doesNotMatch(adminLayout, /signOut\(\)\.then\(\(\) => navigate\('\/'\)/);
});

test('admin logout routing acceptance criteria are documented', () => {
    assert.match(acceptance, /Admin 登出.*`\/admin\/login`/);
});
