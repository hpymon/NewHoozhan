import assert from "node:assert/strict";
import { test } from "node:test";
import { demoSeed } from "../../src/features/dashboard/model/demo-data.ts";
import { getPublished, buildDashboard } from "../../src/features/dashboard/model/dashboard.ts";
import { filterDocuments, createDocument, submitVersion, nextVersion, publishedSources, parseCatalog, pageDocuments, validateAttachment, splitTags } from "../../src/features/knowledge/model/knowledge.ts";
import { createKnowledgeRepository } from "../../src/features/knowledge/api/knowledge-repository.ts";
const seed = () => structuredClone(demoSeed.documents);
const first = () => seed()[0];
const form = { title: " سند آزمایشی ", product: "CLC", tags: "تست، تست, سرویس", content: "متن آزمایشی", filename: "" };
const meta = { id: "local-test", uploader: "مریم محمدی", date: "۱۴۰۵/۰۹/۱۵" };
const filters = { search: "", product: "all", status: "all" };
const revision = { version: "2.0", note: "اصلاح آزمایشی", content: "متن جدید", filename: "" };
test("search normalizes Persian/Arabic characters and digits", () => {
  assert.ok(filterDocuments(seed(), { ...filters, search: "راهنماي" }).length > 0);
  assert.ok(filterDocuments(seed(), { ...filters, search: "پرداخت" }).some(d => d.id === "d3"));
});
test("search ignores pending-only content", () => {
  const doc = first(); doc.versions[1].content = "secret-pending-token";
  assert.deepEqual(filterDocuments([doc], { ...filters, search: "secret-pending-token" }), []);
});
test("filters intersect and pending can coexist with published", () => {
  const docs = filterDocuments(seed(), { ...filters, product: "CLC", status: "pending" });
  assert.deepEqual(docs.map(d => d.id), ["d1"]);
  assert.ok(getPublished(docs[0]));
});
test("create is pending, trims and deduplicates tags", () => {
  const doc = createDocument(form, meta);
  assert.equal(doc.title, "سند آزمایشی"); assert.deepEqual(doc.tags, ["تست", "سرویس"]);
  assert.equal(doc.versions[0].status, "pending"); assert.equal(getPublished(doc), undefined);
});
test("new document rejects blank, missing payload, invalid product, or disallowed file", () => {
  for (const invalid of [{ title: " " }, { content: " " }, { product: "wrong" }, { filename: "test.exe" }, { content: "a".repeat(60001) }]) assert.throws(() => createDocument({ ...form, ...invalid }, meta));
});
test("file-only record is metadata, not fake extracted content", () => {
  const d = createDocument({ ...form, content: "", filename: "guide.pdf" }, meta);
  assert.equal(d.kind, "PDF"); assert.equal(d.versions[0].filename, "guide.pdf"); assert.equal(d.versions[0].content, "");
});
test("version proposal leaves active version and input untouched", () => {
  const d = seed().find(d => d.id === "d3"); const before = structuredClone(d);
  const result = submitVersion(d, { ...revision, version: "2.1" }, meta.date);
  assert.equal(getPublished(result)?.v, "2.0"); assert.equal(result.versions.at(-1).status, "pending"); assert.deepEqual(d, before);
});
test("rejects second pending, duplicate, older, malformed, missing note and payload", () => {
  assert.throws(() => submitVersion(first(), revision, meta.date));
  const d = seed().find(d => d.id === "d3");
  for (const invalid of [{ version: "2.0" }, { version: "1.9" }, { version: "2e9" }, { version: "02.1" }, { note: " " }, { content: "" }]) assert.throws(() => submitVersion(d, { ...revision, version: "2.1", ...invalid }, meta.date));
});
test("next version uses numeric ordering, not array order", () => {
  const d = first(); d.versions = [{...d.versions[0], v:"1.10"}, {...d.versions[0],v:"1.2"}];
  assert.equal(nextVersion(d), "1.11");
});
test("picker catalog includes only active published versions, not proposals", () => {
  const refs = publishedSources(seed());
  assert.equal(refs.find(r => r.id === "d1").version, "1.0");
  assert.equal(refs.some(r => r.id === "d5"), false);
});
test("page clamps stale index and handles empty data", () => {
  assert.equal(pageDocuments(seed(), 999, 5).page, Math.ceil(seed().length / 5) - 1);
  assert.deepEqual(pageDocuments([], 9, 5), { page: 0, pageCount: 1, items: [], total: 0 });
});
test("storage validation refuses invalid, duplicate, or multiple-pending data", () => {
  assert.deepEqual(parseCatalog(JSON.stringify(seed())), seed());
  for (const invalid of ["bad JSON", "{}", JSON.stringify([{...first(),versions:[]}]), JSON.stringify([first(),first()]), JSON.stringify([{...first(),versions:[...first().versions, {...first().versions[1],v:"1.2"}]}])]) assert.throws(() => parseCatalog(invalid));
});
test("attachment rules cap size and reject unknown extensions", () => {
  assert.equal(validateAttachment("report.PDF", 100), undefined); assert.ok(validateAttachment("run.exe",100)); assert.ok(validateAttachment("large.txt", 11*1024*1024));
  assert.deepEqual(splitTags("الف، ب, الف"), ["الف","ب"]);
});
test("repository persists submissions and dashboard excludes pending", async () => {
  let value = null; const storage = { getItem: () => value, setItem: (_key, v) => { value = v; } };
  const repository = createKnowledgeRepository(() => storage, seed, () => meta);
  await repository.add(form);
  const reloaded = createKnowledgeRepository(() => storage, seed, () => meta);
  const docs = await reloaded.list();
  assert.ok(docs.some(d => d.id === meta.id));
  assert.equal(buildDashboard({ ...demoSeed, documents: docs }, "Analysis").publishedCount, buildDashboard(demoSeed, "Analysis").publishedCount);
  await assert.rejects(() => reloaded.add(form));
});
test("repository reports quota failures instead of claiming saved", async () => {
  const repository = createKnowledgeRepository(() => ({ getItem: () => null, setItem: () => { throw Error("quota"); } }), seed, () => meta);
  await assert.rejects(() => repository.add(form), /ذخیره/);
});
