import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
import { createChatRepository, CHAT_STORAGE_KEY } from '../../src/features/chat/api/chat-repository.ts';
import { createKnowledgeRepository } from '../../src/features/knowledge/api/knowledge-repository.ts';
import { buildDashboard } from '../../src/features/dashboard/model/dashboard.ts';
const input = { fromPersonId: 'p4', to:'Core', product:'CLC', question:'سؤال نمونه', questionSources:[{id:'d1',version:'1.0'}] };
const date='۱۴۰۵/۰۹/۱۵';
function fixture() {
  const values = new Map(); let seq = 0;
  const storage=()=>({getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)});
  const knowledge=createKnowledgeRepository(storage,()=>demoSeed.documents,()=>({id:`doc-${++seq}`,date,uploader:'مریم محمدی'}));
  const chat=createChatRepository(storage,()=>knowledge.list(),()=>({id:`question-${++seq}`,date}),doc=>knowledge.addBridgeDocument(doc));
  return {chat,knowledge,values};
}
async function question(chat) { await chat.escalate(input); return (await chat.read()).teamQuestions[0].id; }
test('recipient can answer a previously stored open question; sender cannot', async()=>{
  const {chat,values}=fixture();const id=await question(chat);
  const before=JSON.parse(values.get(CHAT_STORAGE_KEY)); assert.equal(before.teamQuestions[0].status,'open');
  await assert.rejects(async()=>chat.answerTeamQuestion(id,'p4','پاسخ',[]),/تیم|پرسش/);
  await chat.answerTeamQuestion(id,'p7','  پاسخ تیم  ',[{id:'d3',version:'2.0'}]);
  const saved=(await chat.read()).teamQuestions[0];assert.equal(saved.status,'answered');assert.equal(saved.answer,'پاسخ تیم');assert.equal(saved.answerDate,date);assert.deepEqual(saved.answerSources,[{id:'d3',version:'2.0'}]);
  await assert.rejects(chat.answerTeamQuestion(id,'p7','دوباره',[]));
});
test('response rejects empty, overlong and pending-source inputs without updating status',async()=>{
  const {chat}=fixture();const id=await question(chat);
  await assert.rejects(async()=>chat.answerTeamQuestion(id,'p7','   ',[]),/پاسخ/);
  await assert.rejects(chat.answerTeamQuestion(id,'p7','x'.repeat(6001),[]));
  await assert.rejects(chat.answerTeamQuestion(id,'p7','پاسخ',[{id:'d1',version:'1.1'}]));
  assert.equal((await chat.read()).teamQuestions[0].status,'open');
});
test('only sender closes answered question and both dashboard counts reflect it',async()=>{
  const {chat}=fixture();const id=await question(chat);
  await assert.rejects(async()=>chat.closeTeamQuestion(id,'p4'),/پرسش|پاسخ/);
  await chat.answerTeamQuestion(id,'p7','پاسخ',[]);
  await assert.rejects(chat.closeTeamQuestion(id,'p7'));
  await chat.closeTeamQuestion(id,'p4');
  const state=await chat.read(); assert.equal(state.teamQuestions[0].status,'closed');
  assert.equal(buildDashboard({...demoSeed,teamQuestions:state.teamQuestions},'Core').received,0);
  assert.equal(buildDashboard({...demoSeed,teamQuestions:state.teamQuestions},'Analysis').sent,0);
});
test('sender converts answered question once into pending document preserving exact source versions',async()=>{
  const {chat,knowledge}=fixture();const id=await question(chat);
  await assert.rejects(async()=>chat.publishTeamQuestion(id,'p4'),/پرسش|پاسخ/);
  await chat.answerTeamQuestion(id,'p7','پاسخ نمونه',[{id:'d3',version:'2.0'}]);
  await assert.rejects(chat.publishTeamQuestion(id,'p7'));
  await chat.publishTeamQuestion(id,'p4');
  const saved=(await chat.read()).teamQuestions[0]; const doc=(await knowledge.list()).find(d=>d.id===saved.docId);
  assert.equal(doc.title,'پرسش تیمی: سؤال نمونه'); assert.equal(doc.versions[0].status,'pending');
  assert.equal(doc.versions[0].note,'پاسخ تیم Core'); assert.equal(doc.versions[0].content,'پرسش: سؤال نمونه\nپاسخ: پاسخ نمونه');
  assert.deepEqual(doc.versions[0].relatedSources,[{id:'d1',version:'1.0'},{id:'d3',version:'2.0'}]);
  assert.ok(!(await knowledge.sources()).some(s=>s.id===doc.id));
  await assert.rejects(chat.publishTeamQuestion(id,'p4')); assert.equal((await knowledge.list()).filter(d=>d.title===doc.title).length,1);
});
test('answered closed question may still be converted as in V24',async()=>{
  const {chat,knowledge}=fixture();const id=await question(chat);
  await chat.answerTeamQuestion(id,'p7','پاسخ',[]);await chat.closeTeamQuestion(id,'p4');await chat.publishTeamQuestion(id,'p4');
  assert.equal((await knowledge.list()).filter(d=>d.title.startsWith('پرسش تیمی:')).length,1);
  assert.equal((await chat.read()).teamQuestions[0].status,'closed');
});
test('retry after failure writing conversation does not duplicate pending document', async()=>{
  const values=new Map();let seq=0, fail=false;
  const storage=()=>({getItem:key=>values.get(key)??null,setItem:(key,value)=>{if(fail&&key===CHAT_STORAGE_KEY)throw new Error('quota');values.set(key,value);}});
  const knowledge=createKnowledgeRepository(storage,()=>demoSeed.documents,()=>({id:`doc-${++seq}`,date,uploader:'مریم محمدی'}));
  const chat=createChatRepository(storage,()=>knowledge.list(),()=>({id:`question-${++seq}`,date}),doc=>knowledge.addBridgeDocument(doc));
  const id=await question(chat);await chat.answerTeamQuestion(id,'p7','پاسخ',[]);fail=true;
  await assert.rejects(chat.publishTeamQuestion(id,'p4'),/ذخیره/);
  assert.equal((await knowledge.list()).filter(d=>d.title.startsWith('پرسش تیمی:')).length,1);fail=false;
  await chat.publishTeamQuestion(id,'p4');
  assert.equal((await knowledge.list()).filter(d=>d.title.startsWith('پرسش تیمی:')).length,1);
  assert.ok((await chat.read()).teamQuestions[0].docId);
});
