import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as bridge from '../../src/features/bridge/model/bridge.ts';
const base={product:'CLC',question:'نمونه',questionSources:[],date:'1405/09/15'};
const records=[{...base,id:'a',from:'Analysis',to:'Core',status:'open'},{...base,id:'b',from:'Core',to:'QA',status:'answered',answer:'پاسخ',answerDate:base.date,answerSources:[]},{...base,id:'c',from:'Analysis',to:'QA',status:'closed',answer:'پاسخ',answerDate:base.date,answerSources:[]}];
test('organization inbox shows every record; sent and received stay team-specific',()=>{
  const all=bridge.bridgeView(records,'Core','all');assert.deepEqual(all.shown.map(q=>q.id),['a','b','c']);assert.deepEqual(all.counts,{open:1,answered:1,closed:1});
  assert.deepEqual(bridge.bridgeView(records,'Core','received').shown.map(q=>q.id),['a']);
  assert.deepEqual(bridge.bridgeView(records,'Core','sent').shown.map(q=>q.id),['b']);
  assert.deepEqual(bridge.bridgeView(records,'Core','open').shown.map(q=>q.id),['a']);
  assert.deepEqual(bridge.bridgeView(records,'QA','open').shown.map(q=>q.id),['a']);
  assert.deepEqual(bridge.bridgeView(records,'Other','all').shown.map(q=>q.id),['a','b','c']);
  assert.deepEqual(bridge.bridgeView(records,'Other','received').shown,[]);
  assert.deepEqual(bridge.bridgeView(records,'Core','received').counts,all.counts);
});
