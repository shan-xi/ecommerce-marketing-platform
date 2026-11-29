import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Campaign workspace exposes a separate Email Push authoring tab', () => {
  const admin = read('../src/features/campaign/CampaignAdmin.tsx');
  assert.match(admin, /id: 'email', label: 'Email Push'/);
  assert.match(admin, /<CampaignEmail campaignId=\{selected\.id\} editable=\{selected\.status === 'DRAFT'\}/);
});

test('Email authoring supports optional channel, independent copy, preview, and DRAFT-only editing', () => {
  const ui = read('../src/features/campaign/CampaignEmail.tsx');
  for (const text of ['Enable marketing email for this campaign', 'Email Subject', 'Preheader', 'Email Headline', 'Email Body', 'CTA Label', 'Preview Email', 'ADMIN PREVIEW · NO EMAIL SENT']) {
    assert.ok(ui.includes(text), `missing UI content: ${text}`);
  }
  assert.match(ui, /disabled=\{!editable\|\|busy\}/);
  assert.match(ui, /Personalization placeholders and test sends are not supported/);
});

test('Campaign Email API client uses the approved independent endpoints', () => {
  const api = read('../src/shared/lib/marketingEmailApi.ts');
  for (const endpoint of ['/email`', '/email/preview', '/email-delivery', '/email-delivery/retry', '/email-delivery/reconcile']) {
    assert.ok(api.includes(endpoint), `missing API endpoint: ${endpoint}`);
  }
});

test('Member marketing preference is a separate explicit opt-in control', () => {
  const ui = read('../src/features/member-auth/MarketingEmailPreferences.tsx');
  assert.match(ui, /checked=\{preference\.subscribed\}/);
  assert.match(ui, /I agree to receive campaign marketing emails/);
  assert.match(ui, /does not affect password-reset or other transactional emails/);
  const registration = read('../src/features/member-auth/member-auth-pages.tsx');
  assert.doesNotMatch(registration, /marketingEmail|marketing-email|subscribe/i);
});


test('Email delivery processes recipients independently and exposes actionable per-recipient reasons', () => {
  const service = read('../../backend/src/main/java/com/example/marketingplatform/email/application/CampaignEmailService.java');
  const ui = read('../src/features/campaign/CampaignEmail.tsx');
  assert.match(service, /terminal\(task,"SKIPPED","MISSING_EMAIL"/);
  assert.match(service, /terminal\(task,"SKIPPED","INVALID_EMAIL"/);
  assert.match(service, /NO_MARKETING_OPT_IN/);
  assert.match(service, /UNSUBSCRIBED_OR_WITHDRAWN/);
  assert.match(service, /DeliveryRecipientResult/);
  assert.match(ui, /Recipient Results/);
  assert.match(ui, /Each audience member is processed independently/);
  assert.match(ui, /The saved email address has an invalid format/);
  assert.match(ui, /Member has not opted in to marketing email/);
});
