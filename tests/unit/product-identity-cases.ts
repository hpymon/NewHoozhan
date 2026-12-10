import assert from "node:assert/strict";
import type { KnowledgeDocument } from "../../src/entities/knowledge/model/document.ts";
import { demoSeed } from "../../src/features/dashboard/model/demo-data.ts";
import { parseCatalog, emptyFilters, publishedSources, createDocument } from "../../src/features/knowledge/model/knowledge.ts";
import { createKnowledgeRepository, KNOWLEDGE_STORAGE_KEY } from "../../src/features/knowledge/api/knowledge-repository.ts";
import { createHttpKnowledgeRepository } from "../../src/features/knowledge/api/http-knowledge-repository.ts";
import { createChatRepository, CHAT_STORAGE_KEY } from "../../src/features/chat/api/chat-repository.ts";
import { defaultScope, retrieve } from "../../src/features/chat/model/chat.ts";
import { blankCapture } from "../../src/features/capture/model/capture.ts";
import { demoPeople } from "../../src/features/session/model/demo-people.ts";
import { activeTeamPerson, chooseTeamPerson } from "../../src/features/session/model/demo-identity.ts";
const date = "۱۴۰۵/۰۹/۱۵";
function legacyDocument(): KnowledgeDocument & { project: string } {
  const first = demoSeed.documents[0]; assert.ok(first);
  return { ...structuredClone(first), project: "CLC-Core" };
}
const draft = { title: "سند جدید", product: "CLC", tags: "", content: "متن", filename: "" };
function fixture() {
  const values = new Map<string, string>(); let sequence = 0;
  const storage = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } });
  const meta = () => ({ id: `item-${++sequence}`, date, uploader: "مریم محمدی" });
  const knowledge = createKnowledgeRepository(storage, () => demoSeed.documents, meta);
  const chat = createChatRepository(storage, () => knowledge.list(), meta, (doc) => knowledge.addBridgeDocument(doc));
  return { values, knowledge, chat };
}
export const productIdentityCases: readonly (readonly [string, () => void | Promise<void>])[] = [
  ["product-only documents and filters need no project and sources omit it", () => {
    const created = createDocument(draft, { id: "new", uploader: "demo", date });
    const ref = publishedSources([legacyDocument()])[0]; assert.ok(ref);
    assert.equal(created.product, "CLC"); assert.equal(Object.hasOwn(created, "project"), false);
    assert.equal(Object.hasOwn(emptyFilters, "project"), false); assert.equal(Object.hasOwn(ref, "project"), false);
  }],
  ["legacy catalog reads without project, preserves revisions, and normalizes on mutation", async () => {
    const { values, knowledge } = fixture(); const original = legacyDocument(); const raw = JSON.stringify([original]); values.set(KNOWLEDGE_STORAGE_KEY, raw);
    const [read] = await knowledge.list(); assert.ok(read); assert.equal(Object.hasOwn(read, "project"), false); assert.deepEqual(read.versions, original.versions); assert.equal(values.get(KNOWLEDGE_STORAGE_KEY), raw);
    await knowledge.add(draft); const savedRaw = values.get(KNOWLEDGE_STORAGE_KEY); assert.ok(savedRaw);
    const saved = JSON.parse(savedRaw) as KnowledgeDocument[];
    assert.equal(saved.length, 2); assert.ok(saved.every((doc) => !Object.hasOwn(doc, "project"))); assert.deepEqual(saved.find((doc) => doc.id === original.id)?.versions, original.versions);
    assert.equal(parseCatalog(savedRaw).length, 2);
  }],
  ["old scope cannot restrict a product-only lookup; capture defaults have no project", () => {
    assert.equal(Object.hasOwn(defaultScope, "project"), false); assert.equal(Object.hasOwn(blankCapture(), "project"), false);
    const oldScope = { product: "CLC", project: "obsolete", sources: [] };
    assert.equal(retrieve([legacyDocument()], "ثبت حادثه خسارت", oldScope)[0]?.docId, "d1");
  }],
  ["legacy chat preserves question and exact references but removes project on read and next write", async () => {
    const { values, chat } = fixture();
    const record = { id: "old", date, from: "Analysis", to: "Core", product: "CLC", project: "CLC-Core", question: "متن قدیمی", status: "open", questionSources: [{ id: "d1", version: "1.0" }] };
    const entry = { id: "a", date, question: "سؤال", answer: "پاسخ", scope: { product: "CLC", project: "CLC-Core", sources: [{ id: "d1", version: "1.0" }] }, matches: [] };
    const raw = JSON.stringify({ entries: [entry], feedback: [], teamQuestions: [record] }); values.set(CHAT_STORAGE_KEY, raw);
    const state = await chat.read(); const [savedEntry] = state.entries; const [savedQuestion] = state.teamQuestions;
    assert.ok(savedEntry && savedQuestion); assert.equal(Object.hasOwn(savedEntry.scope, "project"), false); assert.equal(Object.hasOwn(savedQuestion, "project"), false); assert.deepEqual(savedQuestion.questionSources, record.questionSources); assert.equal(values.get(CHAT_STORAGE_KEY), raw);
    await chat.ask("ثبت حادثه خسارت", { product: "CLC", sources: [] });
    const next = await chat.read(); assert.equal(next.entries.length, 2); assert.equal(next.teamQuestions[0]?.question, "متن قدیمی"); assert.ok(!values.get(CHAT_STORAGE_KEY)?.includes('"project":'));
    // Legacy actors are unknown: the recipient may answer and the original sending team may close, without inventing a historical name.
    await chat.answerTeamQuestion("old", "p7", "پاسخ قدیمی", []); await chat.closeTeamQuestion("old", "p4");
    const old = (await chat.read()).teamQuestions.find((item) => item.id === "old"); assert.equal(old?.fromPersonId, undefined); assert.equal(old?.answeredByPersonId, "p7"); assert.equal(old?.status, "closed");
  }],
  ["three distinct team members represent Analysis, Core and QA", () => {
    assert.deepEqual(demoPeople.filter((person) => person.appRole === "team").map((person) => person.team).sort(), ["Analysis", "Core", "QA"]);
    assert.equal(new Set(demoPeople.map((person) => person.id)).size, demoPeople.length);
  }],
  ["selecting a demo member updates active identity and rejects other roles", () => {
    const previous = activeTeamPerson().id;
    try { assert.equal(chooseTeamPerson("p7")?.team, "Core"); assert.equal(activeTeamPerson().name, "آرش کاظمی"); assert.equal(chooseTeamPerson("p5"), undefined); assert.equal(activeTeamPerson().id, "p7"); }
    finally { chooseTeamPerson(previous); }
  }],
  ["named sender and receiver enforce actor identity and preserve it in converted knowledge", async () => {
    const { chat, knowledge } = fixture();
    const input = { fromPersonId: "p4", to: "Core", product: "CLC", question: "سؤال نمونه", questionSources: [{ id: "d1", version: "1.0" }] };
    await assert.rejects(chat.escalate({ ...input, fromPersonId: "p5" }), /کاربر/); await chat.escalate(input);
    const [question] = (await chat.read()).teamQuestions; assert.ok(question); assert.equal(question.from, "Analysis"); assert.equal(question.fromPersonId, "p4");
    await assert.rejects(chat.answerTeamQuestion(question.id, "p4", "پاسخ", []), /پرسش|تیم/); await assert.rejects(chat.answerTeamQuestion(question.id, "p8", "پاسخ", []), /پرسش|تیم/);
    await chat.answerTeamQuestion(question.id, "p7", "پاسخ", []); const answered = (await chat.read()).teamQuestions[0]; assert.equal(answered?.answeredByPersonId, "p7"); assert.equal(answered?.answer, "پاسخ");
    await assert.rejects(chat.closeTeamQuestion(question.id, "p7"), /فرستنده/); await chat.closeTeamQuestion(question.id, "p4"); await chat.publishTeamQuestion(question.id, "p4");
    const converted = (await knowledge.list()).find((doc) => doc.id === `bridge-${question.id}`); assert.equal(converted?.uploader, "مریم محمدی"); assert.equal(converted?.product, "CLC"); assert.deepEqual(converted?.versions[0]?.relatedSources, input.questionSources);
  }],
  ["inactive HTTP adapter consumes product-only source metadata and ignores legacy project fields", async () => {
    const repo = createHttpKnowledgeRepository({ get: async () => ({ data: [{ id: "d1", title: "راهنما", product: "CLC", project: "old", kind: "TXT", version: "1.0", searchable: true, status: "published" }, { id: "d2", title: "راهنما ۲", product: "BPM", kind: "PDF", version: "1.0", searchable: false, status: "published" }] }), post: async () => { throw new Error("unexpected"); } });
    const refs = await repo.sources(); assert.equal(refs.length, 2); assert.ok(refs.every((ref) => !Object.hasOwn(ref, "project"))); assert.equal(refs[1]?.product, "BPM");
  }],
];
