import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workspaceRoleFor, normalizeWorkspaceRole } from '../../src/features/session/model/workspace-role.ts';
import { sidebarFor, homeFor, canAccess, destinationFor, pages } from '../../src/features/session/model/permissions.ts';

const org = (role, id=1) => ({ id, is_active: true, pivot: { is_active: true, role } });
const session = (organizations, userRole) => ({ token: 'test-token', user: { is_active: true, role: userRole }, organizations });
const expected = {
  manager: ['paths','manager-reports','approvals','roster','docs','code','reports'],
  new: ['onboard','chat','code','team-qa','extract','assessment'],
  team: ['docs','chat','code','team-qa','extract','lifecycle','reports'],
};
const expectedLabels = {
  manager: ['مسیر شغلی','پیشرفت نیروها','بررسی نسخه‌ها','فهرست تیم','مستندات سازمانی','از کد بپرس','گزارش کیفیت پاسخ‌ها'],
  new: ['مسیر یادگیری من','از هوژان بپرس','از کد بپرس','تعامل درون سازمانی','اشتراک تجربه','ارزیابی'],
  team: ['مستندات سازمانی','از هوژان بپرس','از کد بپرس','تعامل درون سازمانی','اشتراک تجربه','تاریخچه مستندات','گزارش کیفیت پاسخ‌ها'],
};
test('the common dashboard has the new display label', () => {
  assert.equal(pages.dashboard.label, 'میز کار من');
});
for (const [serverRole, localRole, home] of [['owner','manager','manager'],['trainee','new','onboard'],['member','team','dashboard']]) {
  test(`${serverRole}: selected membership controls the exact menu and home`, () => {
    const role = workspaceRoleFor(session([org(serverRole)]), 1);
    assert.equal(role, localRole);
    assert.equal(homeFor(role), home);
    assert.deepEqual(sidebarFor(role), expected[localRole]);
    assert.deepEqual(sidebarFor(role).map(page => pages[page].label), expectedLabels[localRole]);
    for (const page of Object.keys(pages)) assert.equal(canAccess(role, page), page === home || expected[localRole].includes(page), `${serverRole}: ${page}`);
    for (const page of expected[localRole]) assert.equal(canAccess(role, page), true);
    assert.equal(canAccess(role, 'agents'), false);
    assert.equal(canAccess(role, 'mentor'), false);
  });
}
test('no valid login or active membership means no workspace', () => {
  const s = session([org('member')]);
  assert.equal(workspaceRoleFor(null, 1), null);
  assert.equal(workspaceRoleFor({...s, token: ''}, 1), null);
  assert.equal(workspaceRoleFor(s, null), null);
  assert.equal(workspaceRoleFor(s, 99), null);
  assert.equal(workspaceRoleFor({...s, user: {is_active: false}}, 1), null);
  assert.equal(workspaceRoleFor(session([{...org('member'), is_active: false}]), 1), null);
  assert.equal(workspaceRoleFor(session([{...org('member'), pivot: {is_active: false, role: 'member'}}]), 1), null);
});
test('roles come from membership, never from browser demo state or missing role', () => {
  assert.equal(workspaceRoleFor(session([org('member')], 'owner'), 1), 'team');
  assert.equal(workspaceRoleFor(session([org('admin')], 'owner'), 1), null);
  assert.equal(workspaceRoleFor(session([org(undefined)]), 1), null);
  assert.equal(workspaceRoleFor(session([org(1)]), 1), null);
  assert.equal(workspaceRoleFor(session([org(undefined)], 'member'), 1), 'team');
  assert.equal(workspaceRoleFor(session([org(undefined), org(undefined, 2)], 'owner'), 1), null);
});
test('organization change resolves a different membership role without privilege carryover', () => {
  const s = session([org({slug: 'owner'}, 1), org('trainee', 2)]);
  assert.equal(workspaceRoleFor(s, 1), 'manager');
  assert.equal(workspaceRoleFor(s, 2), 'new');
  assert.equal(workspaceRoleFor(s, null), null);
});
test('unknown, conflicting, or ambiguous named roles are rejected', () => {
  for (const role of ['admin','mentor','root','constructor','team_manager','manager','new','team','team_member',null,12,{}]) assert.equal(normalizeWorkspaceRole(role), null);
  assert.equal(normalizeWorkspaceRole(' Owner '), 'manager');
  assert.equal(normalizeWorkspaceRole({name: 'Member'}), 'team');
  const membership = org('member');
  assert.equal(workspaceRoleFor(session([{...membership, roles: ['owner']}]), 1), null);
  assert.equal(workspaceRoleFor(session([{...membership, roles: ['member', 'admin']}]), 1), null);
});
test('allowed bookmarks are resumed, forbidden and external bookmarks return to the authorized home', () => {
  assert.equal(destinationFor('manager', '/paths?job=Backend#stage'), '/paths?job=Backend#stage');
  assert.equal(destinationFor('team', '/manager-reports'), '/dashboard');
  assert.equal(destinationFor('new', '/docs'), '/onboard');
  for (const path of ['//example.test/docs','https://example.test/docs','/docs/extra','/login','/constructor',null]) assert.equal(destinationFor('team', path), '/dashboard');
  assert.equal(canAccess('new','reports'), false);
  assert.equal(canAccess('manager','chat'), false);
});

for (const [serverRole, localRole] of [['owner','manager'],['trainee','new'],['member','team']]) {
  test(`${serverRole}: recognizes named API roles at supported response locations`, () => {
    const membership = { id: 1, is_active: true };
    for (const roleFields of [{ role: serverRole }, { role: { name: serverRole } }, { role_name: serverRole }, { role_slug: serverRole }, { roles: [serverRole] }, { roles: [{ slug: serverRole }] }]) {
      assert.equal(workspaceRoleFor(session([{...membership, ...roleFields}]), 1), localRole);
      assert.equal(workspaceRoleFor(session([{...membership, pivot: {is_active: true, ...roleFields}}]), 1), localRole);
      assert.equal(workspaceRoleFor({...session([membership]), user: {is_active: true, ...roleFields}}, 1), localRole);
      assert.equal(workspaceRoleFor({...session([membership]), ...roleFields}, 1), localRole);
    }
  });
}
test('login identity or organization owner ID cannot grant permissions without a recognized role', () => {
  const membership = { id: 1, is_active: true, owner_id: 1 };
  const s = {...session([membership]), user: {is_active: true, id: 1, email: 'owner@example.test'}};
  assert.equal(workspaceRoleFor(s, 1), null);
  assert.equal(workspaceRoleFor({...s, organizations: [{...membership, role: 'member'}]}, 1), 'team');
});
