import { test } from 'vitest';
import assert from 'node:assert/strict';
import type { Person } from '../../src/features/session/model/roles.ts';
import type { TemplateTaskInput } from '../../src/features/paths/model/paths.ts';
import { learningSourceRefs } from '../../src/features/onboarding/model/learning-source-options.ts';
import * as paths from '../../src/features/paths/model/paths.ts';
import { initialJourneyState, buildJourney, createJourneyRepository, JOURNEY_STORAGE_KEY } from '../../src/features/onboarding/model/onboarding.ts';
import { demoPeople } from '../../src/features/session/model/demo-people.ts';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
const manager = demoPeople.find(p => p.id === 'p5');
const p1 = demoPeople.find(p => p.id === 'p1');
const p3 = demoPeople.find(p => p.id === 'p3');
if (!manager || !p1 || !p3) throw new Error('Missing fixture');
function must<T>(value: T | undefined): T { assert.ok(value); return value; }
const docs = demoSeed.documents;
const input = { title: 'Review service', sources: [{ id: 'd1', version: '1.0' }, { id: 'git:accident', version: 'a7f3c9d' }] };
test('new job creates the V24 default path with four stages and eight tasks', () => {
 const s = initialJourneyState(); const next = paths.createJobPath(s, manager, ' DevOps ');
 assert.equal(Object.keys(next.paths).length, 5); assert.equal(Object.keys(s.paths).length, 4);
 const p = must(next.paths.DevOps); assert.equal(p.id, 'path_DevOps'); assert.equal(p.title, 'مسیر شروع DevOps');
 assert.deepEqual(p.stages.map(stage => stage.title), ['آشنایی با سازمان','آشنایی با محصول','تمرین عملی','آماده شروع کار']);
 assert.deepEqual(p.stages.map(stage => stage.tasks.length), [2,2,2,2]); assert.deepEqual(must(must(p.stages[0]).tasks[0]).resourceIds, ['r1','r2']);
});
test('invalid job and non-manager cannot create or rename paths', () => {
 const s = initialJourneyState();
 for (const job of ['', '  ', 'Backend', '__proto__', 'constructor', 'prototype']) assert.throws(() => paths.createJobPath(s, manager, job), /نام نقش شغلی تکراری یا نامعتبر/);
 assert.throws(() => paths.createJobPath(s, p1, 'DevOps'), /فقط مدیر تیم/); assert.throws(() => paths.renameJobPath(s, p1, 'Backend', 'New'), /فقط مدیر تیم/);
 assert.throws(() => paths.renameJobPath(s, manager, 'unknown', 'New')); assert.throws(() => paths.renameJobPath(s, manager, 'Backend', ' '));
});
test('rename preserves path identity, stages and employee progress', () => {
 const s=initialJourneyState(); const next=paths.renameJobPath(s,manager,'Backend',' New title ');
 assert.equal(must(next.paths.Backend).title,'New title'); assert.equal(must(next.paths.Backend).id,'path_Backend'); assert.deepEqual(must(next.paths.Backend).stages,must(s.paths.Backend).stages); assert.equal(buildJourney(next,p1).percent,33);
});
test('adding a template task changes all matching jobs only and links exact document and Git', () => {
 const s=initialJourneyState(); const next=paths.saveTemplateTask(s,manager,'Backend','s2',input,docs);
 assert.equal(buildJourney(next,p1).total,10); assert.equal(buildJourney(next,p1).percent,30); assert.equal(buildJourney(next,p3).percent,50);
 assert.equal(buildJourney(next,{...p1,id:'other'}).total,9); assert.deepEqual(next.overrides,s.overrides);
 const t=must(must(must(next.paths.Backend).stages[1]).tasks.at(-1)); assert.equal(t.title,input.title); assert.equal(t.resourceIds.length,2);
 const resources=t.resourceIds.map(id=>next.resources.find(r=>r.id===id)); assert.equal(resources[0]?.docId,'d1'); assert.equal(resources[1]?.gitKey,'accident'); assert.equal(buildJourney(s,p1).total,9);
});
test('editing a completed template task preserves identity and original aliases for the same source', () => {
 const s=initialJourneyState(); const next=paths.saveTemplateTask(s,manager,'Backend','s1',{title:'Updated', taskId:'t1',sources:[{id:'d2',version:'1.0'},{id:'d2',version:'1.0'}]},docs);
 assert.deepEqual(must(next.paths.Backend).stages[0]?.tasks[0],{id:'t1',title:'Updated',resourceIds:['r1','r2']}); assert.equal(buildJourney(next,p1).count,3); assert.equal(buildJourney(next,p1).total,9);
 const cleared=paths.saveTemplateTask(next,manager,'Backend','s1',{title:'Updated',taskId:'t1',sources:[]},docs); assert.deepEqual(must(cleared.paths.Backend).stages[0]?.tasks[0]?.resourceIds,[]); assert.equal(buildJourney(cleared,p1).count,3);
});
test('deleting a shared task removes completion only for matching job and retains personal tasks', () => {
 const s=initialJourneyState(); s.done.other=['t1']; const other={...p1,id:'other'};
 const next=paths.removeTemplateTask(s,manager,[...demoPeople,other],'Backend','s1','t1');
 assert.deepEqual(next.done.p1,['t2','t3']); assert.deepEqual(next.done.other,[]); assert.deepEqual(next.done.p3,s.done.p3);
 assert.equal(buildJourney(next,p1).total,8); assert.equal(buildJourney(next,p1).percent,25); assert.equal(buildJourney(next,p3).percent,50); assert.deepEqual(next.overrides,s.overrides); assert.equal(must(s.paths.Backend).stages[0]?.tasks.length,2);
});
test('invalid role, stage, task, title or stale source cannot mutate template', () => {
 const s=initialJourneyState();
 for (const [actor,job,stage,draft] of [[p1,'Backend','s2',input],[manager,'missing','s2',input],[manager,'Backend','bad',input],[manager,'Backend','s2',{...input,taskId:'x1'}],[manager,'Backend','s2',{...input,title:' '}],[manager,'Backend','s2',{...input,title:'a'.repeat(181)}],[manager,'Backend','s2',{...input,sources:[{id:'d1',version:'99'}]}],[manager,'Backend','s2',{...input,sources:[{id:'git:accident',version:'bad'}]}]] as [Person,string,string,TemplateTaskInput][]) assert.throws(()=>paths.saveTemplateTask(s,actor,job,stage,draft,docs), /مدیر|مسیر|ایستگاه|تسک|منابع/);
 assert.throws(()=>paths.removeTemplateTask(s,p1,demoPeople,'Backend','s1','t1')); assert.throws(()=>paths.removeTemplateTask(s,manager,demoPeople,'Backend','s2','t1')); assert.equal(buildJourney(s,p1).total,9);
});
test('repository migrates legacy records and persists path changes with progress and resources', () => {
 const store=new Map([[JOURNEY_STORAGE_KEY,JSON.stringify({done:{p1:['t1']},read:{p1:['r1']}})]]); const adapter=()=>({getItem:(k: string)=>store.get(k)??null,setItem:(k: string,v: string)=>{store.set(k,v);}});
 const repo=createJourneyRepository(adapter); let s=repo.read(); assert.equal(must(s.paths.Backend).title,'مسیر شروع توسعه‌دهنده Backend');
 s=paths.createJobPath(s,manager,'DevOps'); s=paths.renameJobPath(s,manager,'DevOps','New title'); s=paths.saveTemplateTask(s,manager,'Backend','s2',input,docs); repo.write(s);
 const r=createJourneyRepository(adapter).read(); assert.equal(must(r.paths.DevOps).title,'New title'); assert.equal(buildJourney(r,p1).total,10); assert.equal(buildJourney(r,p1).count,1); assert.deepEqual(r.read.p1,['r1']); assert.ok(r.resources.some(x=>x.gitKey==='accident'));
});
test('malformed persisted paths fail closed without modifying storage', () => {
 const s=initialJourneyState(); const raw=JSON.stringify({...s, paths:{Backend:{...s.paths.Backend,stages:[{id:'s1',title:'bad',subtitle:'',tasks:[{id:'t1'}]}]}}});
 const repo=createJourneyRepository(()=>({getItem:()=>raw,setItem:()=>{throw Error('unexpected write')}})); assert.throws(()=>repo.read());
});

test('editing reopens deduplicated active document versions and the exact Git reference', () => {
 const state=initialJourneyState(); const task=must(must(must(state.paths.Backend).stages[0]).tasks[0]);
 assert.deepEqual(learningSourceRefs(state,docs,task),[{id:'d2',version:'1.0'}]);
 const next=paths.saveTemplateTask(state,manager,'Backend','s1',{...input,taskId:task.id},docs);
 const updated=must(must(must(next.paths.Backend).stages[0]).tasks[0]); assert.deepEqual(learningSourceRefs(next,docs,updated),input.sources);
});
