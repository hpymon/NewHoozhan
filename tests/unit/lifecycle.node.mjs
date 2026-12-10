import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLifecycle } from '../../src/features/lifecycle/model/lifecycle.ts';
import { createKnowledgeRepository } from '../../src/features/knowledge/api/knowledge-repository.ts';
const version = (v, status, date = '۱۴۰۵/۰۹/۰۱') => ({ v, status, date, content: `body ${v}`, note: `note ${v}` });
const doc = (id, versions) => ({ id, title: id, product: 'CLC', tags: [], uploader: 'demo', kind: 'متن', versions });
test('lifecycle counts documents with active/pending revisions and counts each rejected revision', () => {
  const docs = [doc('a', [version('1.0','published'), version('1.1','rejected'), version('1.2','rejected'), version('1.3','pending')]), doc('b', [version('1.0','pending')]), doc('c', [version('1.0','archived')])];
  const view = buildLifecycle(docs);
  assert.deepEqual(view.counts, { active: 1, pending: 2, rejected: 2 });
  assert.deepEqual(view.rows.map(r => [r.doc.id,r.active?.v,r.pending?.v]), [['a','1.0','1.3'],['b',undefined,'1.0'],['c',undefined,undefined]]);
});
test('latest published revision is selected by normalized date without mutating document history', () => {
  const docs = [doc('a',[version('2.0','published','۱۴۰۵/۰۹/۰۲'),version('1.0','published','1405/09/01'),version('3.0','pending','1405/09/03')])];
  const snapshot = structuredClone(docs);
  const view = buildLifecycle(docs);
  assert.equal(view.rows[0]?.active?.v,'2.0');
  assert.deepEqual(docs,snapshot);
  assert.equal(view.counts.active,1);
});
test('empty knowledge catalog has zero lifecycle counters', () => {
  assert.deepEqual(buildLifecycle([]), { counts: {active:0,pending:0,rejected:0},rows:[] });
});
test('a revision registered in knowledge repository immediately becomes pending in lifecycle and does not change sources', async () => {
  const storage = new Map();
  const repo = createKnowledgeRepository(() => ({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}),()=>[doc('a',[version('1.0','published')])],()=>({id:'b',date:'۱۴۰۵/۰۹/۰۲',uploader:'demo'}));
  assert.equal(buildLifecycle(await repo.list()).counts.pending,0);
  await repo.revise('a',{version:'1.1',note:'changed',content:'new content',filename:''});
  const view = buildLifecycle(await repo.list());
  assert.deepEqual(view.counts,{active:1,pending:1,rejected:0});
  assert.equal(view.rows[0]?.active?.content,'body 1.0');
  assert.equal(view.rows[0]?.pending?.content,'new content');
  assert.deepEqual((await repo.sources()).map(s=>s.version),['1.0']);
});
