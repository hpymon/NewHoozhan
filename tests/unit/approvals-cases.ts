import assert from "node:assert/strict";
import { getPublished } from "../../src/entities/knowledge/model/document.ts";
import { createChatRepository } from "../../src/features/chat/api/chat-repository.ts";
import { defaultScope, retrieve } from "../../src/features/chat/model/chat.ts";
import { demoSeed } from "../../src/features/dashboard/model/demo-data.ts";
import { createKnowledgeRepository } from "../../src/features/knowledge/api/knowledge-repository.ts";
import { buildLifecycle } from "../../src/features/lifecycle/model/lifecycle.ts";
import { buildManagerDashboard } from "../../src/features/manager/model/manager-dashboard.ts";
import { initialJourneyState, resolveResource } from "../../src/features/onboarding/model/onboarding.ts";
import { demoPeople } from "../../src/features/session/model/demo-people.ts";
const actor = { appRole: "manager", name: "علی رضایی" } as const;
const date = "۱۴۰۵/۰۹/۱۳";
const approve = { decision: "approve", reviewNote: "  کنترل شد  " } as const;
const reject = { decision: "reject", reviewNote: "  توضیح کافی نیست  " } as const;
function fixture() {
  const storage = new Map<string,string>();
  let fail = false;
  const adapter = () => ({ getItem: (key:string) => storage.get(key) ?? null, setItem: (key:string, value:string) => { if (fail) throw new Error("quota"); storage.set(key,value); } });
  const repo = createKnowledgeRepository(adapter, () => demoSeed.documents, () => ({ id:"new-review-doc", uploader:"مریم محمدی", date }));
  return { repo, adapter, failWrites: () => { fail = true; } };
}
export const approvalCases: readonly (readonly [string, () => Promise<void>])[] = [
  ["approve archives the old version and retains its exact content and metadata", async () => {
    const {repo} = fixture(); const old = (await repo.list()).find(d=>d.id==="d1")?.versions[0];
    const updated = await repo.review("d1","1.1",approve,actor);
    assert.deepEqual(updated.versions[0], {...old,status:"archived"});
    const current = getPublished(updated);
    assert.equal(current?.v,"1.1"); assert.equal(current?.reviewNote,"کنترل شد"); assert.equal(current?.reviewedBy,actor.name); assert.equal(current?.reviewDate,date);
    assert.deepEqual((await repo.list()).find(d=>d.id==="d1"),updated);
    assert.equal(buildLifecycle(await repo.list()).counts.pending,1);
  }],
  ["reject records a mandatory reason and preserves the published revision", async () => {
    const {repo} = fixture(); const old = (await repo.list()).find(d=>d.id==="d1")?.versions[0];
    const updated = await repo.review("d1","1.1",reject,actor);
    assert.deepEqual(getPublished(updated),old);
    assert.equal(updated.versions[1]?.status,"rejected"); assert.equal(updated.versions[1]?.reviewNote,"توضیح کافی نیست"); assert.equal(updated.versions[1]?.reviewedBy,actor.name); assert.equal(updated.versions[1]?.reviewDate,date);
    assert.deepEqual(buildLifecycle(await repo.list()).counts,{active:9,pending:1,rejected:1});
  }],
  ["new document becomes an active source only after approval", async () => {
    const {repo} = fixture(); assert.equal((await repo.sources()).some(s=>s.id==="d5"),false);
    const updated = await repo.review("d5","1.0",{decision:"approve",reviewNote:""},actor);
    assert.equal(getPublished(updated)?.v,"1.0"); assert.equal(updated.versions.length,1);
    assert.equal((await repo.sources()).find(s=>s.id==="d5")?.searchable,true);
    assert.deepEqual(buildLifecycle(await repo.list()).counts,{active:10,pending:1,rejected:0});
  }],
  ["blank rejection and oversized notes cannot mutate the catalog", async () => {
    const {repo} = fixture(); const before = await repo.list();
    await assert.rejects(repo.review("d1","1.1",{decision:"reject",reviewNote:"   "},actor),/علت رد/);
    await assert.rejects(repo.review("d1","1.1",{decision:"approve",reviewNote:"x".repeat(501)},actor),/۵۰۰/);
    await assert.rejects(repo.review("d1","1.1",{decision:"reject",reviewNote:"x".repeat(501)},actor),/۵۰۰/);
    assert.deepEqual(await repo.list(),before);
  }],
  ["stale, nonexistent, and duplicate decisions do not target another version", async () => {
    const {repo} = fixture(); const before = await repo.list();
    await assert.rejects(repo.review("d1","1.0",approve,actor),/در انتظار/);
    await assert.rejects(repo.review("missing","1.1",approve,actor),/سند/);
    assert.deepEqual(await repo.list(),before);
    await repo.review("d1","1.1",approve,actor);
    await repo.revise("d1",{version:"1.2",note:"جدید",content:"متن جدید",filename:""});
    const latest = await repo.list(); await assert.rejects(repo.review("d1","1.1",reject,actor),/در انتظار/); assert.deepEqual(await repo.list(),latest);
  }],
  ["demo repository rejects decisions by other roles", async () => {
    const {repo} = fixture(); const before = await repo.list();
    for (const appRole of ["team","admin","mentor","new"] as const) await assert.rejects(repo.review("d1","1.1",approve,{appRole,name:"demo"}),/مدیر تیم/);
    assert.deepEqual(await repo.list(),before);
  }],
  ["metadata-only approval stays non-searchable", async () => {
    const {repo} = fixture(); const input={title:"فایل بدون متن",product:"CLC",tags:"",content:"",filename:"scan.pdf"};
    await repo.add(input,new File(["sample"],"scan.pdf"));
    await repo.review("new-review-doc","1.0",approve,actor);
    assert.equal((await repo.sources()).find(s=>s.id==="new-review-doc")?.searchable,false);
    assert.equal(retrieve(await repo.list(),"فایل بدون متن",{...defaultScope,sources:[{id:"new-review-doc",version:"1.0"}]}).length,0);
  }],
  ["source retrieval, learning, and manager counts follow publication; historical citation stays exact", async () => {
    const {repo,adapter} = fixture(); const chat=createChatRepository(adapter,()=>repo.list(),()=>({id:"answer",date}));
    const before = await chat.ask("ثبت حادثه خسارت",{...defaultScope,sources:[{id:"d1",version:"1.0"}]});
    assert.equal(before.matches[0]?.version,"1.0");
    await repo.review("d1","1.1",approve,actor); const docs=await repo.list();
    assert.equal((await chat.source("d1","1.0"))?.version.status,"archived");
    assert.equal((await chat.source("d1","1.0"))?.version.content,before.matches[0]?.excerpt);
    assert.equal(retrieve(docs,"ثبت حادثه خسارت",defaultScope).find(m=>m.docId==="d1")?.version,"1.1");
    assert.equal(resolveResource({id:"ref",title:"test",docId:"d1",time:"۱۰ دقیقه"},docs)?.version.v,"1.1");
    assert.equal(buildManagerDashboard(initialJourneyState(),demoPeople,docs).metrics.pendingCount,1);
  }],
  ["failed storage write preserves the previous catalog", async () => {
    const {repo,failWrites} = fixture(); const before=await repo.list(); failWrites();
    await assert.rejects(repo.review("d1","1.1",approve,actor),/ذخیره محلی/); assert.deepEqual(await repo.list(),before);
  }],
];
