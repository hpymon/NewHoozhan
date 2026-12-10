import { test } from 'vitest';
import assert from 'node:assert/strict';
import { menteesFor, saveMentorTask, type MentorTaskInput } from '../../src/features/mentor/model/mentor.ts';
import { initialJourneyState, buildJourney, createJourneyRepository, JOURNEY_STORAGE_KEY } from '../../src/features/onboarding/model/onboarding.ts';
import type { Person } from '../../src/features/session/model/roles.ts';
import { demoPeople } from '../../src/features/session/model/demo-people.ts';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
const mentor = demoPeople.find(p=>p.id==='p2');
const p1=demoPeople.find(p=>p.id==='p1');
const p3=demoPeople.find(p=>p.id==='p3');
if (!mentor || !p1 || !p3) throw new Error('Missing fixture');
const docs=demoSeed.documents;
const input={title:'Review service',stageId:'s2',sources:[{id:'d1',version:'1.0'},{id:'git:accident',version:'a7f3c9d'}]};
test('mentor sees only assigned new employees',()=>{
 assert.deepEqual(menteesFor([...demoPeople,{...p1,id:'other',mentor:'Other'}],mentor).map(p=>p.id),['p1','p3']);
 assert.deepEqual(menteesFor(demoPeople,p1),[]);
});
test('additional task changes only the assigned employee denominator and binds both resources',()=>{
 const state=initialJourneyState(); const next=saveMentorTask(state,demoPeople,mentor,'p1',input,docs);
 assert.equal(buildJourney(next,p1).total,10); assert.equal(buildJourney(next,p1).percent,30); assert.equal(buildJourney(next,p3).percent,50); assert.equal(buildJourney(state,p1).total,9);
 const task=next.overrides.p1?.find(t=>t.title==='Review service');
 assert.ok(task); assert.equal(task.stageId,'s2'); assert.equal(task.resourceIds.length,2);
 const resources=task.resourceIds.map(id=>next.resources.find(r=>r.id===id)); assert.equal(resources[0]?.docId,'d1'); assert.equal(resources[1]?.gitKey,'accident');
});
test('editing a custom task preserves identity and completion, replaces sources, moves stage',()=>{
 const state=initialJourneyState(); state.done.p1?.push('x1');
 const next=saveMentorTask(state,demoPeople,mentor,'p1',{taskId:'x1',title:'Updated',stageId:'s4',sources:[]},docs);
 assert.equal(buildJourney(next,p1).total,9); assert.equal(buildJourney(next,p1).count,4); assert.deepEqual(next.overrides.p1?.find(t=>t.id==='x1'),{id:'x1',title:'Updated',stageId:'s4',resourceIds:[]});
});
test('invalid person, role, stage, title, source and shared task edits are rejected',()=>{
 const s=initialJourneyState();
 for (const [actor,id,draft] of [[mentor,'p5',input],[p1,'p1',input],[mentor,'p1',{...input,stageId:'bad'}],[mentor,'p1',{...input,title:'  '}],[mentor,'p1',{...input,taskId:'t1'}],[mentor,'p1',{...input,sources:[{id:'d1',version:'9.9'}]}],[mentor,'p1',{...input,sources:[{id:'git:accident',version:'wrong'}]}]] as [Person,string,MentorTaskInput][]) assert.throws(()=>saveMentorTask(s,demoPeople,actor,id,draft,docs));
});
test('repository migrates legacy progress and persists new tasks and Git resources',()=>{
 const store=new Map([[JOURNEY_STORAGE_KEY,JSON.stringify({done:{p1:['t1']},read:{p1:['r1']}})]]); const adapter=()=>({getItem:(k: string)=>store.get(k)??null,setItem:(k: string,v: string)=>{store.set(k,v);}});
 const repo=createJourneyRepository(adapter); const state=repo.read(); assert.equal(buildJourney(state,p1).count,1); assert.equal(buildJourney(state,p1).total,9);
 repo.write(saveMentorTask(state,demoPeople,mentor,'p1',input,docs)); const reloaded=createJourneyRepository(adapter).read();
 assert.equal(buildJourney(reloaded,p1).total,10); assert.equal(buildJourney(reloaded,p1).count,1); assert.ok(reloaded.resources.some(r=>r.gitKey==='accident')); assert.deepEqual(reloaded.read.p1,['r1']);
});
test('corrupt persisted assignments are not silently replaced',()=>{
 const raw=JSON.stringify({done:{},read:{},overrides:{p1:[{id:'x',title:'Broken'}]},resources:[]}); const repo=createJourneyRepository(()=>({getItem:()=>raw,setItem:()=>{throw Error('unexpected write')}})); assert.throws(()=>repo.read());
});
