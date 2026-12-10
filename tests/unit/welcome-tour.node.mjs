import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { canAccess, pages, sidebarFor } from '../../src/features/session/model/permissions.ts';
import { slidesFor } from '../../src/features/welcome-tour/model/welcome-tour-slides.ts';

const expected = {
  team: ['chat', 'team-qa', 'docs', 'extract', 'code', 'lifecycle', 'reports'],
  new: ['chat', 'team-qa', 'extract', 'code', 'onboard', 'assessment'],
  manager: ['docs', 'code', 'reports', 'paths', 'manager-reports', 'approvals', 'roster'],
};
for (const [role, ids] of Object.entries(expected)) {
  test(`welcome tour: ${role} sees only its authorized modules`, () => {
    const slides = slidesFor(role);
    assert.deepEqual(slides.map((slide) => slide.id), ids);
    assert.deepEqual(new Set(slides.map((slide) => slide.id)), new Set(sidebarFor(role)));
    for (const slide of slides) {
      assert.equal(canAccess(role, slide.id), true);
      assert.equal(slide.title, pages[slide.id].label);
      assert.ok(slide.description.length > 0);
    }
  });
}
test('welcome tour: unsupported and unauthenticated roles get no slides', () => {
  for (const role of [null, undefined, 'admin', 'mentor', 'owner', 'unknown']) assert.deepEqual(slidesFor(role), []);
});
test('welcome tour: no dashboards; every image exists in public', () => {
  const unique = new Map(Object.keys(expected).flatMap((role) => slidesFor(role).map((slide) => [slide.id, slide])));
  assert.equal(unique.size, 13);
  assert.ok(!unique.has('dashboard') && !unique.has('manager'));
  for (const slide of unique.values()) assert.ok(existsSync(new URL(`../../public${slide.image}`, import.meta.url)), slide.image);
});
