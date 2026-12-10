import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleIds, isRole, initials, selectPerson } from '../../src/features/session/model/roles.ts';
import { access, canAccess, homeFor, isPageId, pages, pagePath } from '../../src/features/session/model/permissions.ts';
import { demoPeople } from '../../src/features/session/model/demo-people.ts';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
import { buildDashboard, getPublished, normalizeDigits, validateQuestion, MAX_QUESTION_LENGTH } from '../../src/features/dashboard/model/dashboard.ts';

const expected = {
  new: ['onboard','chat','code','team-qa','extract','assessment'], mentor: [],
  team: ['dashboard','docs','chat','code','team-qa','extract','lifecycle','reports'],
  manager: ['manager','paths','manager-reports','approvals','roster','docs','code','reports'],
  admin: [],
};
for (const role of roleIds) {
  test(`${role}: exact navigation and permitted home`, () => {
    assert.deepEqual(access[role], expected[role]);
    if (expected[role].length) {
      assert.equal(homeFor(role), expected[role][0]);
      assert.equal(pagePath(homeFor(role)), `/${expected[role][0]}`);
    }
    assert.equal(new Set(access[role]).size, access[role].length);
    assert.equal(selectPerson(demoPeople,role)?.appRole,role);
  });
  for (const id of Object.keys(pages)) test(`${role}: access to ${id}`, () => {
    assert.equal(canAccess(role,id),expected[role].includes(id));
  });
}
test('invalid role and inherited property names rejected', () => {
  for (const val of [null,undefined,123,{},'root','TEAM','constructor','__proto__']) assert.equal(isRole(val),false);
  for (const val of [null,undefined,123,{},'missing','constructor','__proto__','toString','profile']) assert.equal(isPageId(val),false);
});
test('initials tolerate whitespace and empty strings',()=>{
  assert.equal(initials('  مهسا   احمدی  '),'ما');
  assert.equal(initials(''),'ه');
});
test('pending and archived documents are not published',()=>{
  const pending = demoSeed.documents.find(d=>d.id==='d5');
  assert.ok(pending); assert.equal(getPublished(pending),undefined);
  const existing = demoSeed.documents.find(d=>d.id==='d1');
  assert.ok(existing); assert.equal(getPublished(existing)?.v,'1.0');
  assert.equal(getPublished({...existing,versions:existing.versions.map(v=>({...v,status:'archived'}))}),undefined);
});
test('dashboard derives published and feedback counts, returns latest 3 and excludes unpublished versions',()=>{
  const result = buildDashboard(demoSeed,'Analysis');
  const published = demoSeed.documents.filter(doc=>doc.versions.some(v=>v.status==='published'));
  assert.equal(result.publishedCount,published.length);
  assert.equal(result.feedbackCount,demoSeed.feedback.length);
  assert.equal(result.captureCount,demoSeed.captureCount);
  assert.equal(result.chatCount,demoSeed.chatCount);
  assert.equal(result.recent.length,Math.min(3,published.length));
  assert.equal(new Set(result.recent.map(d=>d.id)).size,result.recent.length);
  assert.ok(result.recent.every(d=>d.version.status==='published'));
  const dates = result.recent.map(d=>normalizeDigits(d.version.date));
  assert.deepEqual(dates,[...dates].sort().reverse());
});
test('team question counts exclude closed and other-team questions',()=>{
  const seed = {...demoSeed,teamQuestions:[{from:'Core',to:'Analysis',status:'open'},{from:'Analysis',to:'QA',status:'open'},{from:'Core',to:'Analysis',status:'closed'},{from:'QA',to:'Core',status:'open'}]};
  const data = buildDashboard(seed,'Analysis');
  assert.equal(data.received,1); assert.equal(data.sent,1);
  assert.equal(buildDashboard(seed,'IT').received,0);
});
test('empty dashboard input has zero counts and no recent documents',()=>{
  assert.deepEqual(buildDashboard({documents:[],feedback:[],captureCount:0,chatCount:0,teamQuestions:[]},'Core'),{publishedCount:0,captureCount:0,chatCount:0,feedbackCount:0,received:0,sent:0,recent:[]});
});
test('mixed Persian and Arabic digits normalize',()=>assert.equal(normalizeDigits('۱۴۰۵/٠٩/۱۵'),'1405/09/15'));
for (const question of ['', ' ', '\n\t']) test(`reject empty question ${JSON.stringify(question)}`,()=>assert.ok(validateQuestion(question)));
test('accept valid question and exact maximum length',()=>{assert.equal(validateQuestion('  سؤال نمونه  '),undefined);assert.equal(validateQuestion('س'.repeat(MAX_QUESTION_LENGTH)),undefined);});
test('reject overlong question',()=>assert.ok(validateQuestion('س'.repeat(MAX_QUESTION_LENGTH+1))));
test('deny malformed runtime roles and pages without throwing', () => {
  for (const role of [null, 'root', 'constructor', '__proto__']) assert.equal(canAccess(role,'dashboard'),false);
  for (const page of [null, 'constructor', '__proto__', 'missing']) assert.equal(canAccess('team',page),false);
});
test('choose latest published document by normalized date, not array order', () => {
  const sample = demoSeed.documents[0];
  const older = {v:'1.0', status:'published', date:'۱۴۰۵/۰۹/۰۱', note:'', content:'older'};
  const latest = {v:'2.0', status:'published', date:'1405/09/05', note:'', content:'latest'};
  const pending = {v:'3.0', status:'pending', date:'1405/09/06', note:'', content:'pending'};
  const versions = [latest, pending, older];
  assert.equal(getPublished({...sample, versions}),latest);
  assert.deepEqual(versions,[latest,pending,older]);
});
