import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoSeed } from '../../src/features/dashboard/model/demo-data.ts';
import { createKnowledgeRepository } from '../../src/features/knowledge/api/knowledge-repository.ts';
import { blankCapture, advanceCapture, skipCapture, parseTask, applyFile, taskSample, countCaptures, validateCaptureFile } from '../../src/features/capture/model/capture.ts';
import { createCaptureRepository } from '../../src/features/capture/api/capture-repository.ts';
function fixture() {
 const values = new Map(); let seq = 0;
 const storage = () => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
 const knowledge = createKnowledgeRepository(storage, () => demoSeed.documents, () => ({ id: `doc-${++seq}`, date: '۱۴۰۵/۰۹/۱۵', uploader: 'مریم محمدی' }));
 const capture = createCaptureRepository(knowledge, () => ({ id: `capture-${++seq}`, date: '۱۴۰۵/۰۹/۱۵', uploader: 'مریم محمدی' }));
 return { knowledge, capture };
}
test('guided answers progress and only the last two questions can be skipped', () => {
 let draft = blankCapture(); assert.equal(skipCapture(draft).index, 0);
 assert.equal(advanceCapture(draft, ' ').index, 0);
 for (const answer of ['مشکل نمونه','سناریوی نمونه','راه حل نمونه']) draft = advanceCapture(draft, answer);
 assert.equal(draft.index,3); draft = skipCapture(skipCapture(draft)); assert.equal(draft.index,5);
 assert.deepEqual(draft.values,['مشکل نمونه','سناریوی نمونه','راه حل نمونه','','']);
});
test('task parser preserves explicit solution and issue, never invents missing solution', () => {
 const parsed = parseTask(taskSample, 'RITS-999'); assert.equal(parsed[4],'RITS-999'); assert.match(parsed[2], /قبل از ثبت درخواست/);
 assert.equal(parseTask('توضیح بدون راه حل','')[2],''); assert.equal(parseTask('متن RITS-123','')[4],'RITS-123');
});
test('file mode uses name and note without pretending to transcribe', () => {
 const values = applyFile(blankCapture().values,'meeting.mp3','جلسه بررسی'); assert.equal(values[0],'جلسه بررسی'); assert.equal(values[3],'meeting.mp3'); assert.equal(values[2],'');
 assert.equal(validateCaptureFile('meeting.mp3', 1024, 'audio/mpeg'),undefined); assert.ok(validateCaptureFile('bad.exe',1024,'application/octet-stream')); assert.ok(validateCaptureFile('large.mp3', 11*1024*1024,'audio/mpeg'));
});
test('save rejects missing solution and invalid references without modifying catalog',async()=>{
 const {knowledge,capture}=fixture();const initial=(await knowledge.list()).length;
 const draft={...blankCapture(),values:['مشکل','','','','']}; await assert.rejects(capture.save(draft),/راه‌حل/);
 await assert.rejects(capture.save({...draft,values:['مشکل','','راه حل','',''],sources:[{id:'d1',version:'1.1'}]}),/منابع/);
 assert.equal((await knowledge.list()).length,initial);
});
test('experience saves pending document, exact reference and file metadata and increments count',async()=>{
 const {knowledge,capture}=fixture();const doc=await capture.save({...blankCapture(),mode:'file',values:['مشکل','','راه حل','meeting.mp3','RITS-123'],attachment:'meeting.mp3',sources:[{id:'d1',version:'1.0'}]});
 const catalog=await knowledge.list();const stored=catalog.find(d=>d.id===doc.id);assert.equal(stored.title,'تجربه: مشکل');assert.deepEqual(stored.tags,['RITS-123']);assert.equal(stored.versions[0].status,'pending');assert.equal(stored.versions[0].filename,'meeting.mp3');assert.deepEqual(stored.versions[0].relatedSources,[{id:'d1',version:'1.0'}]);assert.match(stored.versions[0].content,/راه‌حل: راه حل/);assert.equal(countCaptures(catalog),1);assert.ok(!(await knowledge.sources()).some(s=>s.id===doc.id));
});
