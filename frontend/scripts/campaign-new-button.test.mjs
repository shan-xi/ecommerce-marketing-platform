import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../src/features/campaign/CampaignAdmin.tsx', import.meta.url), 'utf8');

test('New Campaign opens the create form instead of leaving an empty workspace', () => {
    assert.match(source, /const \[selected, setSelected\] = useState<Campaign \| null>\(null\), \[creating, setCreating\] = useState\(false\), \[sourceCampaignId, setSourceCampaignId\]/);
    assert.match(source, /function reset\(\) \{\s*setSelected\(null\);\s*setCreating\(true\);/);
    assert.match(source, /\{\(selected \|\| creating\) && <>/);
    assert.match(source, /\{tab === 'overview' && <form className="workspace-form" onSubmit=\{save\}>/);
    assert.match(source, /setCreating\(false\);\s*setNotice\(selected \? 'Campaign draft updated\.' : 'Campaign draft created\.'\)/);
});

test('new campaign can copy audience configuration from an existing campaign workspace', () => {
    assert.match(source, /async function copyAudienceFromCampaign\(id: string\)/);
    assert.match(source, /const source = await getCampaign\(id\)/);
    assert.match(source, /setSegmentId\(source\.audience\.segmentId \?\? ''\)/);
    assert.match(source, /setUseRules\(Boolean\(source\.audience\.rules\)\)/);
    assert.match(source, /Copy audience settings from existing campaign/);
    assert.match(source, /Saved Audience Segment/);
    assert.match(source, /Enable campaign-specific rules/);
});
