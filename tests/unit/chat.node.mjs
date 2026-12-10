import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoSeed, suggestedQuestions } from '../../src/features/dashboard/model/demo-data.ts';
import { retrieve, defaultScope, makeAnswer, feedbackReasons } from '../../src/features/chat/model/chat.ts';
import { createChatRepository } from '../../src/features/chat/api/chat-repository.ts';
const docs = demoSeed.documents;
const scope = (patch = {}) => ({ ...defaultScope, ...patch });
function fixture() {
  const data = new Map(); let seq = 0;
  const repository = createChatRepository(() => ({ getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }), async () => docs, () => ({ id: `test-${++seq}`, date: '1405/09/15' }));
  return { repository, data };
}
test('preferred V24 guide answers every suggested question', () => {
  const expected = ['hz-guide-overview','hz-guide-library','hz-guide-bridge','hz-guide-experience'];
  for (const [i,q] of suggestedQuestions.entries()) assert.equal(makeAnswer(docs,q,scope(),{id:'a',date:'today'}).matches[0]?.docId,expected[i]);
});
test('only published content is returned verbatim', () => {
  const result = retrieve(docs,'ثبت حادثه خسارت',scope());
  assert.ok(result.length); assert.equal(result[0].version,'1.0');
  assert.ok(docs[0].versions[0].content.includes(result[0].excerpt));
  assert.ok(result.every(x => docs.find(d => d.id===x.docId).versions.find(v=>v.v===x.version).status==='published'));
});
test('product scope restricts retrieval without a second classification', () => {
  assert.equal(retrieve(docs,'ثبت حادثه خسارت',scope({product:'هوژان'})).length,0);
  assert.equal(retrieve(docs,'ثبت حادثه خسارت',scope({product:'CLC'}))[0]?.docId,'d1');
});
test('explicit selection is restricted to that exact published version', () => {
  assert.equal(retrieve(docs,'ثبت حادثه خسارت',scope({sources:[{id:'d1',version:'1.1'}]})).length,0);
  assert.deepEqual(retrieve(docs,'ثبت حادثه خسارت',scope({sources:[{id:'d1',version:'1.0'}]})).map(x=>x.docId),['d1']);
});
test('no sufficient text does not fabricate a citation', () => {
  const answer = makeAnswer(docs,'xyzzy_98765',scope(),{id:'a',date:'today'});
  assert.equal(answer.matches.length,0); assert.match(answer.answer,/متن مرتبط کافی پیدا نشد/);
});
test('empty and overlong questions are rejected', () => {
  assert.throws(()=>makeAnswer(docs,'   ',scope(),{id:'a',date:'today'}));
  assert.throws(()=>makeAnswer(docs,'x'.repeat(2001),scope(),{id:'a',date:'today'}));
});
test('long sources use a matching excerpt, not invented text', () => {
  const content = `${'الف '.repeat(400)}سرویس ویژه ${'ب '.repeat(400)}`;
  const doc = {...docs[0],title:'راهنما',tags:[],versions:[{...docs[0].versions[0],content}]};
  const result = retrieve([doc],'سرویس ویژه',scope())[0];
  assert.ok(result.excerpt.includes('سرویس ویژه')); assert.ok(content.includes(result.excerpt.replace(/^…|…$/g,''))); assert.ok(result.excerpt.length<=1052);
});
test('ask persists the question and its source', async () => {
  const {repository} = fixture(); const item = await repository.ask('ثبت حادثه خسارت',scope());
  assert.equal((await repository.read()).entries[0].id,item.id); assert.equal(item.matches[0].version,'1.0');
});
test('feedback requires a valid score and reason and cannot be duplicated', async () => {
  const {repository}=fixture(); const item=await repository.ask('ثبت حادثه خسارت',scope());
  await assert.rejects(repository.rate(item.id,0,feedbackReasons[0],''));
  await assert.rejects(repository.rate(item.id,5,'',''));
  await repository.rate(item.id,5,feedbackReasons[0],'خوب');
  await assert.rejects(repository.rate(item.id,4,feedbackReasons[0],''));
  const f=(await repository.read()).feedback[0]; assert.equal(f.version,'1.0'); assert.equal(f.docId,'d1');
});
test('clear removes conversation but not feedback or local team questions', async () => {
  const {repository}=fixture(); const item=await repository.ask('xyzzy_98765',scope());
  await repository.rate(item.id,2,feedbackReasons[1],'');
  await repository.escalate({fromPersonId: 'p4',to:'Core',product:'CLC',question:item.question,questionSources:[]});
  await repository.clear(); const state=await repository.read();
  assert.equal(state.entries.length,0); assert.equal(state.feedback.length,1); assert.equal(state.feedback[0].docId,null); assert.equal(state.teamQuestions.length,1);
});
test('team escalation rejects the same team or a pending version', async () => {
  const {repository}=fixture(); const value={fromPersonId: 'p4',to:'Core',product:'CLC',question:'نمونه پرسش',questionSources:[]};
  await assert.rejects(repository.escalate({...value,to:'Analysis'}));
  await assert.rejects(repository.escalate({...value,questionSources:[{id:'d1',version:'1.1'}]}));
  assert.equal((await repository.read()).teamQuestions.length,0);
});
test('storage errors do not silently succeed', async () => {
  const repository=createChatRepository(()=>({getItem:()=>null,setItem:()=>{throw new Error('quota')}}),async()=>docs,()=>({id:'a',date:'today'}));
  await assert.rejects(repository.ask('ثبت حادثه خسارت',scope()),/ذخیره/);
});
test('citation opens the exact revision instead of silently switching to the active one', async () => {
  const {repository}=fixture();
  const source=await repository.source('d1','1.0');
  assert.equal(source.version.v,'1.0'); assert.equal(source.version.content,docs[0].versions[0].content);
  assert.equal(await repository.source('d1','99.0'),null);
  assert.equal(await repository.source('d1','1.1'),null);
});
