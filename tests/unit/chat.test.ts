import { describe, expect, it } from "vitest";
import { demoSeed, suggestedQuestions } from "@/features/dashboard/model/demo-data";
import { defaultScope, feedbackReasons, makeAnswer, retrieve } from "@/features/chat/model/chat";
import { createChatRepository } from "@/features/chat/api/chat-repository";
const meta = { id: "answer", date: "۱۴۰۵/۰۹/۱۵" };
const docs = demoSeed.documents;
function fixture() {
  const data = new Map<string, string>(); let sequence = 0;
  return createChatRepository(() => ({ getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } }), async () => docs, () => ({ ...meta, id: `id-${++sequence}` }));
}
describe("V24 local conversation", () => {
  it("uses the intended guide for each suggested question", () => {
    expect(suggestedQuestions.map((q) => makeAnswer(docs, q, defaultScope, meta).matches[0]?.docId)).toEqual(["hz-guide-overview", "hz-guide-library", "hz-guide-bridge", "hz-guide-experience"]);
  });
  it("does not return pending versions", () => {
    expect(retrieve(docs, "ثبت حادثه خسارت", { ...defaultScope, sources: [{ id: "d1", version: "1.1" }] })).toEqual([]);
    expect(retrieve(docs, "ثبت حادثه خسارت", defaultScope)[0]?.version).toBe("1.0");
  });
  it("respects the product filter", () => { expect(retrieve(docs, "ثبت حادثه خسارت", { ...defaultScope, product: "هوژان" })).toEqual([]); });
  it("does not invent a source for an unrelated question", () => { expect(makeAnswer(docs, "xyzzy_98765", defaultScope, meta).matches).toEqual([]); });
  it("rejects whitespace or overlong questions", () => { expect(() => makeAnswer(docs, " ", defaultScope, meta)).toThrow(); expect(() => makeAnswer(docs, "x".repeat(2001), defaultScope, meta)).toThrow(); });
  it("opens the exact published citation and rejects an unknown or pending revision", async () => {
    const repo = fixture();
    expect((await repo.source("d1", "1.0"))?.version.v).toBe("1.0");
    expect(await repo.source("d1", "1.1")).toBeNull();
    expect(await repo.source("d1", "99.0")).toBeNull();
  });
  it("records feedback once with the source version", async () => {
    const repo = fixture(); const item = await repo.ask("ثبت حادثه خسارت", defaultScope);
    await expect(repo.rate(item.id, 5, "", "")).rejects.toThrow();
    await repo.rate(item.id, 5, feedbackReasons[0], "خوب");
    await expect(repo.rate(item.id, 4, feedbackReasons[0], "")).rejects.toThrow();
    expect((await repo.read()).feedback[0]?.version).toBe("1.0");
  });
  it("clears only conversation, preserving feedback", async () => {
    const repo = fixture(); const item = await repo.ask("xyzzy_98765", defaultScope); await repo.rate(item.id, 2, feedbackReasons[1], ""); await repo.clear();
    const state = await repo.read(); expect(state.entries).toEqual([]); expect(state.feedback[0]?.docId).toBeNull();
  });
  it("records a local escalation and rejects an invalid source", async () => {
    const repo = fixture(); const input = { fromPersonId: "p4", to: "Core", product: "CLC", question: "نمونه", questionSources: [] };
    await repo.escalate(input);
    await expect(repo.escalate({ ...input, questionSources: [{ id: "d1", version: "1.1" }] })).rejects.toThrow();
    expect((await repo.read()).teamQuestions).toHaveLength(1);
  });
});
