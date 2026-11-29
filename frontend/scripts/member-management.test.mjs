import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('member registration and password reset routes are wired as public auth pages', () => {
  const app = read('../src/app/App.tsx');
  const authPages = read('../src/features/member-auth/member-auth-pages.tsx');
  const router = read('../src/app/router.ts');
  assert.match(app, /route === '\/member\/register'/);
  assert.match(app, /route === '\/member\/forgot-password'/);
  assert.match(app, /route === '\/member\/reset-password'/);
  assert.match(authPages, /registerMember\(/);
  assert.match(authPages, /requestPasswordReset\(/);
  assert.match(authPages, /confirmPasswordReset\(/);
  assert.match(router, /\/admin\/members/);
});

test('registration never sends confirmPassword or a client-selected role', () => {
  const api = read('../src/shared/lib/memberManagementApi.ts');
  assert.match(api, /registerMember\(input:\{displayName:string;email:string;password:string\}\)/);
  const registrationContract = api.match(/registerMember\(input:\{[^}]+\}\)/)?.[0] ?? '';
  assert.doesNotMatch(registrationContract, /confirmPassword|role/);
});

test('Admin member management exposes pagination, search, status filters, details and confirmation', () => {
  const page = read('../src/features/admin/member-management.tsx');
  const api = read('../src/shared/lib/memberManagementApi.ts');
  assert.match(page, /listMembers\(page,20,query,status\)/);
  assert.match(page, /showDetail\(m\)/);
  assert.match(page, /window\.confirm/);
  assert.match(api, /\/api\/v1\/admin\/members/);
  assert.match(api, /updateMemberStatus/);
});

test('member management list avoids nullable SQL status parameter and keeps demo member migration repair', () => {
  const controller = read('../../backend/src/main/java/com/example/marketingplatform/member/presentation/MemberManagementController.java');
  const migration = read('../../backend/src/main/resources/db/migration/V4__restore_demo_member_profiles.sql');
  assert.match(controller, /if \(st != null\)\s*\{\s*whereBuilder\.append\(" AND u\.status=:status "/);
  assert.doesNotMatch(controller, /AND \(:status IS NULL OR u\.status=:status\)/);
  assert.match(migration, /member\.one@example\.test/);
  assert.match(migration, /member\.two@example\.test/);
  assert.match(migration, /member\.three@example\.test/);
});

test('new Segment preview defaults include every membership tier, including newly registered STANDARD members', () => {
  const page = read('../src/features/audience/AudienceAdmin.tsx');
  assert.match(page, /value: \['STANDARD', 'SILVER', 'GOLD', 'PLATINUM'\]/);
});

test('Admin sidebar exposes the English member-management navigation item', () => {
  const layout = read('../src/layouts/AdminLayout.tsx');
  assert.match(layout, /\['\/admin\/members', 'Member Management'\]/);
});
