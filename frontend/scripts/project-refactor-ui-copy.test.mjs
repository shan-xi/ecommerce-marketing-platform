import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const source = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('campaign coupon workspace uses product-facing copy without implementation phase labels', async () => {
    const text = await source('../src/features/campaign/CampaignCoupons.tsx');
    assert.match(text, /Campaign Coupons/);
    assert.doesNotMatch(text, /PHASE\s*6|Phase\s*6/i);
});

test('campaign lifecycle uses product-facing message and publication copy', async () => {
    const text = await source('../src/features/campaign/CampaignLifecycle.tsx');
    assert.match(text, /Message & Publication/);
    assert.match(text, /Message and publication controls are unavailable for this campaign status\./);
    assert.doesNotMatch(text, /Phase\s*7/i);
});

test('campaign analytics heading contains no implementation phase label', async () => {
    const text = await source('../src/features/analytics/CampaignAnalyticsPage.tsx');
    assert.match(text, /Campaign Analytics/);
    assert.doesNotMatch(text, /PHASE\s*9|Phase\s*9/i);
});

test('feature JSX contains no completed implementation phase labels in rendered text', async () => {
    const {readdir} = await import('node:fs/promises');
    const {join} = await import('node:path');
    const root = new URL('../src/features/', import.meta.url);
    const files = await readdir(root, {recursive: true});
    const offenders = [];
    for (const file of files.filter((name) => name.endsWith('.tsx'))) {
        const text = await readFile(new URL(file, root), 'utf8');
        if (/>(?:[^<\n]{0,160})\bPhase\s*\d/i.test(text)) offenders.push(file);
    }
    assert.deepEqual(offenders, []);
});
