import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canVisitStage, canFinishStage, saveResourceProgress } from '../../src/features/onboarding/model/learning-flow.ts';

const tasks = [
  { id: 'a', resourceIds: ['r1', 'r2'] },
  { id: 'b', resourceIds: ['r2'] },
  { id: 'manual', resourceIds: [] },
  { id: 'unrelated', resourceIds: ['r3'] },
];
function service(initial, { failTask, auto = false } = {}) {
  let value = structuredClone(initial);
  const calls = [], snapshots = [];
  return { calls, snapshots,
    read: async (id, read) => {
      calls.push(['read', id, read]);
      value = { ...value, read: read ? [...new Set([...value.read, id])] : value.read.filter(x => x !== id) };
      if (auto && read) value = { ...value, done: [...new Set([...value.done, 'b'])] };
      return structuredClone(value);
    },
    completion: async (id, completed) => {
      calls.push(['completion', id, completed]);
      if (id === failTask) throw new Error('API error');
      value = { ...value, done: completed ? [...new Set([...value.done, id])] : value.done.filter(x => x !== id) };
      return structuredClone(value);
    },
    publish: snapshot => snapshots.push(snapshot),
  };
}
test('future stages cannot be visited through pagination or the map', () => {
  const stages = [{ count: 1, total: 1 }, { count: 0, total: 2 }, { count: 1, total: 1 }];
  assert.equal(canVisitStage(stages, 0), true);
  assert.equal(canVisitStage(stages, 1), true);
  assert.equal(canVisitStage(stages, 2), false);
  assert.equal(canVisitStage(stages, -1), false);
  assert.equal(canVisitStage(stages, 3), false);
  assert.equal(canFinishStage(stages[1]), false);
  assert.equal(canFinishStage({ count: 0, total: 0 }), true);
  assert.equal(canVisitStage([{count:0,total:0}, {count:0,total:1}], 1), true);
  assert.equal(canVisitStage(stages.map(s => ({ ...s, count: s.total })), 2), true);
});
test('reading only one of several resources does not complete a task', async () => {
  const initial = { read: [], done: ['manual'] };
  const s = service(initial);
  const result = await saveResourceProgress(initial, tasks, 'r1', true, s);
  assert.deepEqual(result.done, ['manual']);
  assert.deepEqual(s.calls, [['read', 'r1', true]]);
});
test('last read completes all affected tasks via their own API calls and leaves unrelated tasks alone', async () => {
  const initial = { read: ['r1'], done: ['manual'] };
  const s = service(initial);
  const result = await saveResourceProgress(initial, tasks, 'r2', true, s);
  assert.deepEqual(s.calls, [['read','r2',true],['completion','a',true],['completion','b',true]]);
  assert.deepEqual(result.done, ['manual','a','b']);
  assert.equal(s.snapshots.length, 3);
});
test('backend auto-completion is not duplicated', async () => {
  const initial = { read: [], done: [] };
  const s = service(initial, { auto: true });
  const result = await saveResourceProgress(initial, tasks, 'r2', true, s);
  assert.deepEqual(result.done, ['b']);
  assert.deepEqual(s.calls, [['read','r2',true]]);
});
test('undoing a read reopens affected previously fully-read tasks, not other manual completions', async () => {
  const initial = { read: ['r1','r2'], done: ['a','b','manual','unrelated'] };
  const s = service(initial);
  const result = await saveResourceProgress(initial, tasks, 'r1', false, s);
  assert.deepEqual(result.done, ['b','manual','unrelated']);
  assert.deepEqual(s.calls, [['read','r1',false],['completion','a',false]]);
});
test('partial API failure exposes only confirmed snapshots, never false success', async () => {
  const initial = { read: ['r1'], done: [] };
  const s = service(initial, { failTask: 'b' });
  await assert.rejects(saveResourceProgress(initial, tasks, 'r2', true, s), /API error/);
  assert.deepEqual(s.snapshots.at(-1), { read: ['r1','r2'], done: ['a'] });
});
