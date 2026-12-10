import { test } from 'vitest';
import assert from 'node:assert/strict';
import { buildJourney, setTaskDone, toggleResourceRead, resolveResource, createJourneyRepository, ratioPct, initialJourneyState } from '../../src/features/onboarding/model/onboarding.ts';
import { demoPeople } from '../../src/features/session/model/demo-people.ts';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
const p1 = demoPeople.find(p => p.id === 'p1');
if (!p1) throw new Error('Missing p1 fixture');
const p3 = demoPeople.find(p => p.id === 'p3');
if (!p3) throw new Error('Missing p3 fixture');
test('V24 initial backend journey includes the mentor task',()=>{
 const view=buildJourney(initialJourneyState(),p1);
 assert.equal(view.total,9); assert.equal(view.count,3); assert.equal(view.percent,33); assert.equal(view.activeIndex,1); assert.equal(view.stages[2]?.tasks.length,3); assert.equal(view.stages[2]?.tasks[2]?.custom,true);
});
test('QA is independent and uses role-specific activities',()=>{
 const view=buildJourney(initialJourneyState(),p3);
 assert.equal(view.percent,50); assert.equal(view.total,8); assert.equal(view.stages[1]?.title,'محصول و سناریوهای تست'); assert.equal(view.stages[2]?.count,1);
});
test('task updates are immutable, isolated and ignore invalid IDs',()=>{
 const state=initialJourneyState(); const changed=setTaskDone(state,p1,'t4',true);
 assert.equal(buildJourney(changed,p1).percent,44); assert.equal(buildJourney(changed,p1).activeIndex,2); assert.equal(buildJourney(changed,p3).percent,50); assert.equal(buildJourney(state,p1).percent,33);
 assert.equal(setTaskDone(changed,p1,'not-assigned',true),changed); assert.equal(buildJourney(setTaskDone(changed,p1,'t4',false),p1).percent,33);
});
test('read flag independent of completion, only assigned resources may toggle',()=>{
 const state=initialJourneyState(); const changed=toggleResourceRead(state,p1,'r2');
 assert.ok(changed.read.p1?.includes('r2')); assert.equal(buildJourney(changed,p1).percent,33); assert.equal(toggleResourceRead(state,p1,'missing'),state); assert.ok(!toggleResourceRead(changed,p1,'r2').read.p1?.includes('r2'));
});
test('duplicates, stale IDs, and empty paths cannot inflate progress',()=>{
 const state=initialJourneyState(); state.done.p1=['t1','t1','stale']; assert.equal(buildJourney(state,p1).count,1);
 assert.equal(buildJourney(state,{...p1,job:'unknown'}).total,0); assert.equal(buildJourney(state,{...p1,job:'unknown'}).percent,0); assert.equal(ratioPct(199,200),99); assert.equal(ratioPct(200,200),100);
});
test('all assigned tasks complete including mentor task',()=>{
 let state=initialJourneyState(); for (const id of ['t1','t2','t3','t4','t5','t6','t7','t8']) state=setTaskDone(state,p1,id,true);
 assert.equal(buildJourney(state,p1).percent,89); assert.equal(buildJourney(state,p1).activeIndex,2);
 state=setTaskDone(state,p1,'x1',true); const result=buildJourney(state,p1); assert.equal(result.percent,100); assert.equal(result.completedStages,4);
});
test('resource preview resolves only the published revision',()=>{
 const state=initialJourneyState(); const resource=state.resources.find(r=>r.id==='r3');
 assert.equal(resolveResource(resource,demoSeed.documents)?.version.v,'1.0'); assert.equal(resolveResource(resource,[]),undefined);
});
test('local repository persists independent read/task state across instances',()=>{
 const store = new Map<string, string>();const storage=()=>({getItem:(k: string)=>store.get(k)??null,setItem:(k: string,v: string)=>{ store.set(k,v); }});
 const repo=createJourneyRepository(storage); repo.write(setTaskDone(repo.read(),p1,'t4',true));
 const second=createJourneyRepository(storage); assert.equal(buildJourney(second.read(),p1).percent,44); assert.equal(buildJourney(second.read(),p3).percent,50);
});
