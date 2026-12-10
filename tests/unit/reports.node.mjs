import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildKnowledgeReport, paginateReport, reportPageSize } from '../../src/features/reports/model/reports.ts';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
import { createChatRepository } from '../../src/features/chat/api/chat-repository.ts';
import { defaultScope, feedbackReasons } from '../../src/features/chat/model/chat.ts';
const feedback = (docId, version, stars, reason = 'reason') => ({ docId, version, stars, reason });
const docs = demoSeed.documents;
const first = docs.find(d => d.id === 'd1');
test('V24 seeded metrics count all eight feedbacks and use the exact rating thresholds', () => {
  const view = buildKnowledgeReport(docs, demoSeed.feedback);
  assert.deepEqual(view.metrics, { average: 3.8, total: 8, good: 5, bad: 2, satisfaction: 63 });
  assert.deepEqual(view.distribution, [{ stars:5,count:3 },{ stars:4,count:2 },{ stars:3,count:1 },{ stars:2,count:2 },{ stars:1,count:0 }]);
  assert.equal(view.lowCount,3);
  assert.equal(view.reasons.length,3);
  assert.deepEqual(view.rows.map(r => [r.doc.id,r.version,r.count,r.average]), [['d1','1.0',2,3.5],['d2','1.0',2,4.5],['d3','2.0',2,2.5],['d4','1.0',2,4.5]]);
});
test('three stars contribute to low reasons but not bad responses, and good reasons are excluded', () => {
  const view = buildKnowledgeReport([], [feedback(null,null,3,'a'),feedback(null,null,5,'b'),feedback(null,null,1,'b'),feedback(null,null,2,'a'),feedback(null,null,3,''),feedback(null,null,4,'a')]);
  assert.deepEqual(view.metrics,{ average:3,total:6,good:2,bad:2,satisfaction:33 });
  assert.equal(view.lowCount,4);
  assert.deepEqual(view.reasons,[{name:'a',count:2},{name:'b',count:1}]);
  assert.deepEqual(view.rows,[]);
});
test('keeps feedback on the original revision after publication changes and never substitutes the new revision', () => {
  const doc = {...first,versions:[{...first.versions[0],status:'archived'},{...first.versions[1],status:'published'}]};
  const input = [feedback('d1','1.0',1),feedback('d1','1.1',5),feedback('d1','1.0',3),feedback('d1','0.9',4),feedback('missing','1.0',4),feedback(null,null,2)];
  const snapshot = structuredClone([doc,input]);
  const report = buildKnowledgeReport([doc],input);
  assert.equal(report.metrics.total,6);
  assert.deepEqual(report.rows.map(r=>[r.version,r.revision?.status,r.count,r.average]),[['1.0','archived',2,2],['1.1','published',1,5],['0.9',undefined,1,4]]);
  assert.deepEqual([doc,input],snapshot);
});
test('empty reports have no fabricated average, percentage or sources', () => {
  const view = buildKnowledgeReport([],[]);
  assert.deepEqual(view.metrics,{average:null,total:0,good:0,bad:0,satisfaction:null});
  assert.equal(view.lowCount,0); assert.deepEqual(view.reasons,[]); assert.deepEqual(view.rows,[]);
  assert.deepEqual(view.distribution.map(x=>x.count),[0,0,0,0,0]);
});
test('V24 desktop pagination clamps stale pages after a resize and handles empty data', () => {
  assert.deepEqual([768,790,900,960,1080].map(reportPageSize),[3,5,5,7,7]);
  assert.deepEqual(paginateReport([1,2,3,4],9,3),{ rows:[4],page:1,pageCount:2,total:4 });
  assert.deepEqual(paginateReport([1,2,3,4],1,5),{rows:[1,2,3,4],page:0,pageCount:1,total:4});
  assert.deepEqual(paginateReport([],9,3),{rows:[],page:0,pageCount:1,total:0});
});
test('actual local chat feedback remains in the report after clearing the conversation', async () => {
  const store = new Map();
  const repo = createChatRepository(()=>({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}),async()=>docs,()=>({id:'answer-1',date:'2026-12-06'}));
  const entry = await repo.ask(first.title,{...defaultScope,sources:[{id:'d1',version:'1.0'}]});
  assert.equal(entry.matches[0]?.docId,'d1');
  await repo.rate(entry.id,2,feedbackReasons[1],'');
  await repo.clear();
  const chat = await repo.read();
  assert.equal(chat.entries.length,0);
  const view = buildKnowledgeReport(docs,[...demoSeed.feedback,...chat.feedback]);
  assert.deepEqual(view.metrics,{average:3.6,total:9,good:5,bad:3,satisfaction:56});
  assert.equal(view.rows[0]?.doc.id,'d1'); assert.equal(view.rows[0]?.count,3); assert.equal(view.rows[0]?.average,3);
});
