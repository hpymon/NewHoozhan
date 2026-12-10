import assert from "node:assert/strict";
import { test } from "node:test";
import { demoSeed } from "../../src/features/dashboard/model/demo-data.ts";
import { createKnowledgeRepository } from "../../src/features/knowledge/api/knowledge-repository.ts";
import { createHttpKnowledgeRepository } from "../../src/features/knowledge/api/http-knowledge-repository.ts";
const filters = { search: "", product: "all", status: "all" };
const input = { title: "سند", product: "CLC", tags: "تست", content: "متن", filename: "report.pdf" };
const file = new File(["sample bytes"], "report.pdf", { type: "application/pdf" });
const doc = { ...demoSeed.documents[0], versions: demoSeed.documents[0].versions.map(v => ({...v, date: "2026-12-06T00:00:00Z"})) };
const wirePage = { data: [doc], meta: { page: 1, page_size: 4, total: 1, counts: { total: 3, published: 2, pending: 1 }, lookups: { products: ["CLC"] } } };
const local = () => createKnowledgeRepository(() => ({getItem: () => null, setItem: () => {}}), () => structuredClone(demoSeed.documents), () => ({id:"new", uploader:"demo", date:"۱۴۰۵/۰۹/۱۵"}));
test("demo catalog applies filters and returns global counts separately", async () => {
  const result = await local().catalog({filters:{...filters, status:"pending"}, page:0, pageSize:1});
  assert.equal(result.items.length,1); assert.equal(result.counts.total,demoSeed.documents.length); assert.ok(result.counts.pending > 0);
});
test("demo sources only return published references", async () => {
  const refs = await local().sources(); assert.equal(refs.find(x=>x.id === "d1").version,"1.0"); assert.equal(refs.some(x=>x.id === "d5"),false);
});
test("http catalog uses PHP-friendly query and maps UTC dates to Persian dates", async () => {
  let request; const repo = createHttpKnowledgeRepository({ get: async (path, params) => {request={path,params}; return wirePage;}, post: async()=>{throw Error("unexpected");} });
  const result = await repo.catalog({filters:{...filters,search:"راهنما",product:"CLC"},page:0,pageSize:4});
  assert.deepEqual(request,{path:"/v1/knowledge/documents",params:{page:1,page_size:4,search:"راهنما",product:"CLC"}});
  assert.equal(result.counts.total,3); assert.equal(result.page,0); assert.match(result.items[0].versions[0].date,/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/);
});
test("http submit sends actual file and metadata using POST multipart", async () => {
  let request; const repo = createHttpKnowledgeRepository({get:async()=>null,post:async(path,body)=>{request={path,body};return {data:doc};}});
  await repo.add(input,file); assert.equal(request.path,"/v1/knowledge/documents"); assert.equal(request.body.get("title"),"سند"); assert.equal(await request.body.get("file").text(),"sample bytes"); assert.equal(request.body.has("project"),false); assert.equal(request.body.has("uploader"),false); assert.equal(request.body.has("status"),false);
});
test("http revision encodes document ID, uses POST, and does not send approval state", async () => {
  let request; const repo = createHttpKnowledgeRepository({get:async()=>null,post:async(path,body)=>{request={path,body};return {data:doc};}});
  await repo.revise("a/b", {version:"۲.۱",note:"اصلاح",content:"متن",filename:""}); assert.equal(request.path,"/v1/knowledge/documents/a%2Fb/versions"); assert.equal(request.body.get("version"),"2.1"); assert.equal(request.body.has("status"),false);
});
test("missing/mismatched file is rejected before request", async () => {
  let calls=0; const repo = createHttpKnowledgeRepository({get:async()=>null,post:async()=>{calls++;return {data:doc};}});
  await assert.rejects(repo.add(input)); await assert.rejects(repo.add(input,new File(["x"],"other.pdf"))); assert.equal(calls,0);
});
test("malformed PHP responses fail closed", async () => {
  const repo = createHttpKnowledgeRepository({get:async()=>({data:[],meta:{page:1}}),post:async()=>({data:{id:"bad"}})});
  await assert.rejects(repo.catalog({filters,page:0,pageSize:4})); await assert.rejects(repo.add(input,file));
});
