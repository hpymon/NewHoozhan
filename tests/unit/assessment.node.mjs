import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuiz, getQuiz, parseQuizId, parseQuizProgress, progressPercent, isQuizReady, pollingDelay, QuizRequestError } from '../../src/features/assessment/api/quiz-api.ts';
import { canAccess, sidebarFor } from '../../src/features/session/model/permissions.ts';
import { assessmentDocumentIds, activeQuizKey } from '../../src/features/assessment/model/assessment.ts';

const progress = (completed, total) => parseQuizProgress({completed, total});
test('only exact, positive completion reaches 100 percent', () => {
  assert.equal(progressPercent(progress(0, 10)), 0);
  assert.equal(progressPercent(progress(3, 10)), 30);
  assert.equal(progressPercent(progress(999, 1000)), 99.9);
  assert.ok(Math.abs(progressPercent(progress(1, 3)) - 100 / 3) < 1e-10);
  assert.equal(progressPercent(progress(0, 0)), 0);
  assert.equal(isQuizReady(progress(0, 0)), false);
  assert.equal(progressPercent(progress(10, 10)), 100);
  assert.equal(isQuizReady(progress(10, 10)), true);
});
test('invalid status is not treated as complete', () => {
  for (const value of [{}, {total: -1, completed: -1}, {total: 2, completed: 3}, {total: 2, completed: '2'}, {total: 1.5, completed: 1.5}]) assert.throws(() => parseQuizProgress(value));
  assert.deepEqual(parseQuizProgress({data:{progress:{total:4,completed:2}}}),{total:4,completed:2,questions:[]});
});
test('poll until ready, retry transient errors, stop on authorization or invalid contract', () => {
  assert.equal(pollingDelay(progress(0,0), null), 2000);
  assert.equal(pollingDelay(progress(3,4), null), 2000);
  assert.equal(pollingDelay(progress(4,4), null), false);
  assert.equal(pollingDelay(undefined, new QuizRequestError('offline', 503)), 5000);
  assert.equal(pollingDelay(undefined, new TypeError('offline')), 5000);
  for (const code of [400,401,403,404,422]) assert.equal(pollingDelay(undefined, new QuizRequestError('invalid',code)), false);
  assert.equal(pollingDelay(undefined, new QuizRequestError('invalid',null)), false);
});
test('quiz ID is taken from API response and cannot escape quiz URL', () => {
  assert.equal(parseQuizId({quiz_id:'quiz-1'}),'quiz-1');
  assert.equal(parseQuizId({data:{id:42}}),'42');
  for (const value of [{}, {id:'../foo'}, {id:''}]) assert.throws(()=>parseQuizId(value));
});
test('isolated POST and GET use authenticated user ID only, with no shared or browser API key', async () => {
  const calls=[];
  const fetcher=async (url, options)=>{
    calls.push({url,options});
    return new Response(JSON.stringify(options.method==='POST'?{id:'quiz-1'}:{total:2,completed:1}),{status:200,headers:{'Content-Type':'application/json'}});
  };
  assert.equal(await createQuiz(17,['doc-1','doc-2'],fetcher),'quiz-1');
  assert.equal((await getQuiz(17,'quiz-1',undefined,fetcher)).completed,1);
  assert.equal(calls[0].url,'/assessment-api/quizzes');
  assert.deepEqual(JSON.parse(calls[0].options.body),{document_ids:['doc-1','doc-2'],difficulty:'hard'});
  assert.equal(calls[1].url,'/assessment-api/quizzes/quiz-1');
  for(const {options} of calls){assert.equal(options.headers['X-User-ID'],'17');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.equal(options.headers['X-API-Key'],undefined);}
  await assert.rejects(()=>createQuiz(0,['doc-1'],fetcher));
  await assert.rejects(()=>createQuiz(17,[],fetcher));
  assert.equal(calls.length,2);
});
test('HTTP errors remain errors; a non-JSON response is not progress', async () => {
  await assert.rejects(()=>getQuiz(17,'quiz-1',undefined,async()=>new Response('',{status:403})),error=>error.status===403);
  await assert.rejects(()=>getQuiz(17,'quiz-1',undefined,async()=>new Response('<html>')));
});
test('only assigned task document IDs are used, deduplicated and sorted',()=>{
  assert.deepEqual(assessmentDocumentIds([{resourceIds:['r2','r1','r3','missing']},{resourceIds:['r1']}],[{id:'r1',docId:'doc-b'},{id:'r2',docId:'doc-a'},{id:'r3',docId:'doc-a'},{id:'extra',docId:'not-assigned'}]),['doc-a','doc-b']);
  assert.notDeepEqual(activeQuizKey(1,2),activeQuizKey(2,2));
  assert.notDeepEqual(activeQuizKey(1,2),activeQuizKey(1,3));
});
test('assessment is a new trainee-only last menu item',()=>{
  assert.equal(canAccess('new','assessment'),true);
  assert.deepEqual(sidebarFor('new').at(-1),'assessment');
  for(const role of ['team','manager','admin','mentor']) assert.equal(canAccess(role,'assessment'),false);
});

test('an incomplete GET sequence advances with server counts; no GET after exact completion', async () => {
  const responses = [{total: 4,completed:0},{total:4,completed:2},{total:4,completed:4,questions:[{question:'sample',options:['a','b']}]}];
  let reads = 0;
  const mockFetch = async () => new Response(JSON.stringify(responses[reads++]),{headers:{'Content-Type':'application/json'}});
  const seen = [];
  while (reads < 10) {
    const result = await getQuiz(17,'quiz-1',undefined,mockFetch);
    seen.push(progressPercent(result));
    if (pollingDelay(result, null) === false) {
      assert.deepEqual(result.questions, [{id:null,text:'sample',options:['a','b'],optionValues:[0,1]}]);
      break;
    }
  }
  assert.deepEqual(seen,[0,50,100]);
  assert.equal(reads,3);
});

const publishedDoc = (id, versionId, ragStatus = 'ready') => ({
  id, title: `Title ${id}`, published_version_id: versionId,
  published_version: versionId ? {id:versionId,rag_status:ragStatus} : null,
});

test('assessment resolves the current published version IDs across pages and sends them, not document IDs', async () => {
  const { resolveAssessmentVersionIds } = await import('../../src/features/assessment/model/assessment.ts');
  const pages = [];
  const versionIds = await resolveAssessmentVersionIds(['doc-b','doc-a','doc-a'], async page => {
    pages.push(page);
    return {data:page===1?[publishedDoc('doc-a','version-z'),publishedDoc('unassigned','other','failed')]:[publishedDoc('doc-b','version-a')],last_page:3};
  });
  assert.deepEqual(pages,[1,2]);
  assert.deepEqual(versionIds,['version-a','version-z']);
  const posts=[];
  await createQuiz(17,versionIds,async (url,options)=>{
    posts.push({url,body:JSON.parse(options.body),user:options.headers['X-User-ID']});
    return new Response(JSON.stringify({id:'quiz-1'}));
  });
  assert.deepEqual(posts,[{url:'/assessment-api/quizzes',body:{document_ids:['version-a','version-z'],difficulty:'hard'},user:'17'}]);
});

test('assessment blocks an entire quiz when any assigned document is not ready, unpublished, absent or inconsistent', async () => {
  const { resolveAssessmentVersionIds } = await import('../../src/features/assessment/model/assessment.ts');
  const invalid = [
    [publishedDoc('bad','v2','pending'), /در حال پردازش/],
    [publishedDoc('bad','v2','failed'), /خطا در پردازش/],
    [publishedDoc('bad',null), /نسخه منتشرشده/],
    [{...publishedDoc('bad','v2'),published_version:{id:'v2'}}, /وضعیت پردازش/],
    [{...publishedDoc('bad','v2'),published_version:{id:'old',rag_status:'ready'}}, /نسخه/],
    [null, /bad/],
  ];
  for (const [doc, message] of invalid) {
    let posts=0;
    await assert.rejects(async()=>{
      const ids=await resolveAssessmentVersionIds(['ok','bad'],async()=>({data:[publishedDoc('ok','v1'),...(doc?[doc]:[])],last_page:1}));
      await createQuiz(17,ids,async()=>{ posts++; return new Response(JSON.stringify({id:'quiz-1'})); });
    },message);
    assert.equal(posts,0);
  }
});

test('assessment source resolution requires valid data and never falls back to original document IDs', async () => {
  const { resolveAssessmentVersionIds } = await import('../../src/features/assessment/model/assessment.ts');
  let reads=0;
  await assert.rejects(()=>resolveAssessmentVersionIds([],async()=>{reads++;return [];}));
  assert.equal(reads,0);
  await assert.rejects(()=>resolveAssessmentVersionIds(['doc'],async()=>({data:[],last_page:0})));
  await assert.rejects(()=>resolveAssessmentVersionIds(['doc'],async()=>({data:[{id:'doc',title:'Doc',published_version:{id:'version',rag_status:'ready'}}],last_page:1})),/نسخه منتشرشده/);
  await assert.rejects(()=>resolveAssessmentVersionIds(['doc'],async()=>{throw new Error('network');}),/network/);
});

test('quiz creation reports a missing RAG version without leaking arbitrary upstream errors', async () => {
  await assert.rejects(()=>createQuiz(17,['version-a'],async()=>new Response(JSON.stringify({error:{code:'document_not_found',message:'private error'}}),{status:422})),error=>error.status===422 && /نسخه/.test(error.message) && !error.message.includes('private error'));
});

test('quiz wizard preserves question and option identities; sends all answers in order in one request', async () => {
  const { buildQuizAnswers, validateWizardQuestions, submitQuiz } = await import('../../src/features/assessment/api/quiz-api.ts');
  const questions = parseQuizProgress({total:2,completed:2,questions:[
    {id:'q1',question:'first',options:['a','b','c','d']},
    {question_id:2,text:'second',choices:[{id:'x',text:'x'},{id:'y',text:'y'},{id:'z',text:'z'},{id:'w',text:'w'}]},
  ]}).questions;
  validateWizardQuestions(questions,2);
  assert.throws(()=>buildQuizAnswers(questions,{q1:0}));
  assert.throws(()=>buildQuizAnswers(questions,{q1:4,'2':1}));
  const answers = buildQuizAnswers(questions, {q1:0,'2':3});
  assert.deepEqual(answers,[{question_id:'q1',selected_option:0},{question_id:2,selected_option:'w'}]);
  const calls=[];
  await submitQuiz(17,'quiz-1',answers,async(url,options)=>{calls.push({url,options});return new Response(null,{status:204});});
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'/assessment-api/quizzes/quiz-1/submit');
  assert.deepEqual(JSON.parse(calls[0].options.body),{answers:{q1:0,'2':'w'}});
  assert.equal(calls[0].options.headers['X-User-ID'],'17');
  assert.equal(calls[0].options.headers['X-API-Key'],undefined);
});

test('result polling does not display zero as pending or guess a missing result',async()=>{
  const { getQuizResult, parseQuizResult, resultPollingDelay } = await import('../../src/features/assessment/api/quiz-api.ts');
  assert.deepEqual(parseQuizResult({status:'grading',percentage:0}),{status:'pending'});
  assert.deepEqual(parseQuizResult({status:'completed',percentage:0}),{status:'ready',percent:0});
  assert.deepEqual(parseQuizResult({data:{result:{correct_count:3,total_questions:5}}}),{status:'ready',percent:60});
  assert.throws(()=>parseQuizResult({status:'completed'}));
  assert.throws(()=>parseQuizResult({status:'failed',percentage:50}));
  assert.throws(()=>parseQuizResult({percentage:101}));
  let calls=0;
  const fetcher=async(url,options)=>{
    assert.equal(url,'/assessment-api/quizzes/quiz-1/result');
    assert.equal(options.method,'GET');
    assert.equal(options.headers['X-User-ID'],'17');
    return ++calls===1 ? new Response(null,{status:202}) : new Response(JSON.stringify({percentage:80}));
  };
  const pending=await getQuizResult(17,'quiz-1',undefined,fetcher);
  assert.equal(resultPollingDelay(pending,null),2000);
  const ready=await getQuizResult(17,'quiz-1',undefined,fetcher);
  assert.deepEqual(ready,{status:'ready',percent:80});
  assert.equal(resultPollingDelay(ready,null),false);
  assert.equal(resultPollingDelay(undefined,new QuizRequestError('temporary',503)),5000);
  assert.equal(resultPollingDelay(undefined,new QuizRequestError('forbidden',403)),false);
});

test('quiz wizard refuses missing identity, partial questions or malformed choices',async()=>{
  const { validateWizardQuestions }=await import('../../src/features/assessment/api/quiz-api.ts');
  const q={id:'q',text:'question',options:['a','b','c','d'],optionValues:[0,1,2,3]};
  assert.throws(()=>validateWizardQuestions([q],2));
  assert.throws(()=>validateWizardQuestions([{...q,id:null}],1));
  assert.throws(()=>validateWizardQuestions([{...q,options:['a','b']}],1));
  assert.throws(()=>validateWizardQuestions([q,q],2));
  assert.throws(()=>validateWizardQuestions([{...q,optionValues:[0,1,2,2]}],1));
});

test('assessment proxy allows only the four quiz endpoints, with their exact methods',async()=>{
  const { assessmentProxyPattern, isAssessmentProxyRequest } = await import('../../src/features/assessment/api/assessment-proxy-paths.ts');
  const pattern = new RegExp(assessmentProxyPattern);
  const allowed = [['POST','/assessment-api/quizzes'],['GET','/assessment-api/quizzes/quiz-1'],['POST','/assessment-api/quizzes/quiz-1/submit'],['GET','/assessment-api/quizzes/quiz-1/result']];
  for(const [method,path] of allowed) {
    assert.equal(isAssessmentProxyRequest(method,path),true);
    assert.equal(pattern.test(path),true);
    assert.equal(pattern.test(`${path}?x=1`),true);
    assert.equal(isAssessmentProxyRequest(method==='POST'?'GET':'POST',path),false);
  }
  for(const path of ['/api/v1/documents','/assessment-api/quizzes/','/assessment-api/quizzes/quiz-1/submit/','/assessment-api/quizzes/quiz-1/other','/assessment-api/quizzes/../result','/assessment-api/quizzes/%2e%2e/result','/assessment-api/quizzes/a/b/result','/assessment-api/conversations']) {
    assert.equal(pattern.test(path),false,path);
    assert.equal(isAssessmentProxyRequest('POST',path),false,path);
    assert.equal(isAssessmentProxyRequest('GET',path),false,path);
  }
});

test('submission is never automatically retried and result returns only a bounded percentage',async()=>{
  const { submitQuiz,getQuizResult,parseQuizResult }=await import('../../src/features/assessment/api/quiz-api.ts');
  let posts=0;
  await assert.rejects(()=>submitQuiz(17,'quiz-1',[{question_id:'q',selected_option:0}],async()=>{posts++;return new Response('{}',{status:503});}),error=>error.status===503);
  assert.equal(posts,1);
  assert.deepEqual(await getQuizResult(17,'quiz-1',undefined,async()=>new Response(JSON.stringify({message:'working'}),{status:202})),{status:'pending'});
  assert.deepEqual(parseQuizResult({score:8,max_score:10}),{status:'ready',percent:80});
  assert.throws(()=>parseQuizResult({score:3,total:5}));
});

test('creation progress animates smoothly between confirmed values and never exceeds server progress', async () => {
  const { interpolateProgress, progressAnimationDuration } = await import('../../src/features/assessment/model/progress-animation.ts');
  for (const [from,to] of [[0,40],[40,100],[0,100]]) {
    const duration = progressAnimationDuration(from,to);
    assert.equal(interpolateProgress(from,to,0,duration),from);
    assert.equal(interpolateProgress(from,to,duration/2,duration),(from+to)/2);
    assert.equal(interpolateProgress(from,to,duration,duration),to);
    assert.equal(interpolateProgress(from,to,duration+100,duration),to);
    let previous=from;
    for (let t=0;t<=duration;t+=16) {
      const next=interpolateProgress(from,to,t,duration);
      assert.ok(next>=previous && next<=to);
      if(t<duration && to===100) assert.ok(next<100);
      previous=next;
    }
  }
});

// The live submit API rejected an array with HTTP 422 / dict_type.
test('submit sends an answers dictionary in one POST and preserves zero and explicit option keys', async () => {
  const { submitQuiz } = await import('../../src/features/assessment/api/quiz-api.ts');
  const expected = { answers: { '48c28248-3c89-441c-845d-e504d07586cc': 0, 'q2': 'option-b' } };
  let posts = 0;
  await submitQuiz(17, 'quiz-1', [{question_id:'48c28248-3c89-441c-845d-e504d07586cc',selected_option:0},{question_id:'q2',selected_option:'option-b'}], async (url, options) => {
    posts++;
    const body = JSON.parse(options.body);
    if (!body.answers || Array.isArray(body.answers) || typeof body.answers !== 'object') {
      return new Response(JSON.stringify({detail:[{type:'dict_type',loc:['body','answers'],msg:'Input should be a valid dictionary'}]}), {status:422});
    }
    assert.equal(url, '/assessment-api/quizzes/quiz-1/submit');
    assert.equal(options.method, 'POST');
    assert.deepEqual(body, expected);
    return new Response(null, {status:204});
  });
  assert.equal(posts, 1);
  await assert.rejects(() => submitQuiz(17, 'quiz-1', [{question_id:'q',selected_option:0},{question_id:'q',selected_option:1}], async () => {posts++;return new Response(null,{status:204});}));
  assert.equal(posts, 1);
});

test('fractional display progress never rounds up to 100 and smoothly spans each confirmed jump', async () => {
  const { displayedProgressPercent, interpolateProgress, progressAnimationDuration } = await import('../../src/features/assessment/model/progress-animation.ts');
  assert.equal(displayedProgressPercent(99.9999),99.9);
  assert.equal(displayedProgressPercent(100),100);
  assert.equal(displayedProgressPercent(40.76),40.7);
  const duration = progressAnimationDuration(0,40);
  assert.ok(duration >= 1500 && duration <= 2400);
  const intermediate = displayedProgressPercent(interpolateProgress(0,40,duration * .317,duration));
  assert.ok(intermediate > 0 && intermediate < 40 && intermediate % 1 !== 0);
});
