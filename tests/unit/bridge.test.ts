import { describe, expect, it } from "vitest";
import { createChatRepository, CHAT_STORAGE_KEY } from "@/features/chat/api/chat-repository";
import type { TeamQuestion } from "@/features/chat/model/chat";
import { bridgeView } from "@/features/bridge/model/bridge";
import { demoSeed } from "@/features/dashboard/model/demo-data";
import { buildDashboard } from "@/features/dashboard/model/dashboard";
import { createKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
const date = "۱۴۰۵/۰۹/۱۵";
const input = { fromPersonId: "p4", to: "Core", product: "CLC", question: "سؤال نمونه", questionSources: [{ id: "d1", version: "1.0" }] };
function fixture() {
  const values = new Map<string, string>(); let sequence = 0;
  const storage = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } });
  const knowledge = createKnowledgeRepository(storage, () => demoSeed.documents, () => ({ id: `doc-${++sequence}`, date, uploader: "مریم محمدی" }));
  const chat = createChatRepository(storage, () => knowledge.list(), () => ({ id: `q-${++sequence}`, date }), (doc) => knowledge.addBridgeDocument(doc));
  return { chat, knowledge, values };
}
const question = async (chat: ReturnType<typeof fixture>["chat"]) => { await chat.escalate(input); return (await chat.read()).teamQuestions[0]?.id ?? ""; };
describe("V24 Knowledge Bridge", () => {
  it("keeps existing escalations readable and allows only the recipient to answer once", async () => {
    const { chat, values } = fixture(); const id = await question(chat);
    expect(values.get(CHAT_STORAGE_KEY)).toContain('"status":"open"');
    await expect(chat.answerTeamQuestion(id, "p4", "پاسخ", [])).rejects.toThrow();
    await chat.answerTeamQuestion(id, "p7", "  پاسخ تیم  ", [{ id: "d3", version: "2.0" }]);
    expect((await chat.read()).teamQuestions[0]).toMatchObject({ status: "answered", answer: "پاسخ تیم", answerDate: date, answerSources: [{ id: "d3", version: "2.0" }] });
    await expect(chat.answerTeamQuestion(id, "p7", "دوباره", [])).rejects.toThrow();
  });
  it("rejects blank or oversized answers and unpublished references", async () => {
    const { chat } = fixture(); const id = await question(chat);
    await expect(chat.answerTeamQuestion(id, "p7", "   ", [])).rejects.toThrow();
    await expect(chat.answerTeamQuestion(id, "p7", "x".repeat(6001), [])).rejects.toThrow();
    await expect(chat.answerTeamQuestion(id, "p7", "پاسخ", [{ id: "d1", version: "1.1" }])).rejects.toThrow();
    expect((await chat.read()).teamQuestions[0]?.status).toBe("open");
  });
  it("lets only the sender close an answered question and updates open counts", async () => {
    const { chat } = fixture(); const id = await question(chat);
    await expect(chat.closeTeamQuestion(id, "p4")).rejects.toThrow();
    await chat.answerTeamQuestion(id, "p7", "پاسخ", []);
    await expect(chat.closeTeamQuestion(id, "p7")).rejects.toThrow();
    await chat.closeTeamQuestion(id, "p4");
    const { teamQuestions } = await chat.read();
    expect(teamQuestions[0]?.status).toBe("closed");
    expect(buildDashboard({ ...demoSeed, teamQuestions }, "Core").received).toBe(0);
    expect(buildDashboard({ ...demoSeed, teamQuestions }, "Analysis").sent).toBe(0);
  });
  it("converts an answer once to a pending document preserving its two exact references", async () => {
    const { chat, knowledge } = fixture(); const id = await question(chat);
    await expect(chat.publishTeamQuestion(id, "p4")).rejects.toThrow();
    await chat.answerTeamQuestion(id, "p7", "پاسخ نمونه", [{ id: "d3", version: "2.0" }]);
    await expect(chat.publishTeamQuestion(id, "p7")).rejects.toThrow();
    await chat.publishTeamQuestion(id, "p4");
    const docId = (await chat.read()).teamQuestions[0]?.docId;
    const doc = (await knowledge.list()).find((item) => item.id === docId);
    expect(doc?.title).toBe("پرسش تیمی: سؤال نمونه");
    expect(doc?.versions[0]).toMatchObject({ v: "1.0", status: "pending", note: "پاسخ تیم Core", content: "پرسش: سؤال نمونه\nپاسخ: پاسخ نمونه", relatedSources: [{ id: "d1", version: "1.0" }, { id: "d3", version: "2.0" }] });
    expect((await knowledge.sources()).some((item) => item.id === docId)).toBe(false);
    await expect(chat.publishTeamQuestion(id, "p4")).rejects.toThrow();
    expect((await knowledge.list()).filter((item) => item.title === doc?.title)).toHaveLength(1);
  });
  it("can convert an answered closed question as in the prototype", async () => {
    const { chat, knowledge } = fixture(); const id = await question(chat);
    await chat.answerTeamQuestion(id, "p7", "پاسخ", []); await chat.closeTeamQuestion(id, "p4"); await chat.publishTeamQuestion(id, "p4");
    expect((await knowledge.list()).filter((item) => item.title.startsWith("پرسش تیمی:"))).toHaveLength(1);
    expect((await chat.read()).teamQuestions[0]?.status).toBe("closed");
  });
  it("shows all questions while sent and received stay team-specific", () => {
    const base = { product: "CLC", question: "نمونه", questionSources: [], date };
    const records: TeamQuestion[] = [
      { ...base, id: "a", from: "Analysis", to: "Core", status: "open" },
      { ...base, id: "b", from: "Core", to: "QA", status: "answered", answer: "پاسخ", answerDate: date, answerSources: [] },
      { ...base, id: "c", from: "Analysis", to: "QA", status: "closed", answer: "پاسخ", answerDate: date, answerSources: [] },
    ];
    const all = bridgeView(records, "Core", "all");
    expect(all.shown.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(all.counts).toEqual({ open: 1, answered: 1, closed: 1 });
    expect(bridgeView(records, "Core", "received").shown.map((item) => item.id)).toEqual(["a"]);
    expect(bridgeView(records, "Core", "sent").shown.map((item) => item.id)).toEqual(["b"]);
    expect(bridgeView(records, "Core", "open").shown.map((item) => item.id)).toEqual(["a"]);
    expect(bridgeView(records, "QA", "open").shown.map((item) => item.id)).toEqual(["a"]);
    expect(bridgeView(records, "Other", "all").shown.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(bridgeView(records, "Other", "received").shown).toEqual([]);
    expect(bridgeView(records, "Core", "received").counts).toEqual(all.counts);
  });
});
