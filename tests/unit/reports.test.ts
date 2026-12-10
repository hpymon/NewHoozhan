import { describe, expect, it } from "vitest";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import { createChatRepository } from "@/features/chat/api/chat-repository";
import { defaultScope, feedbackReasons } from "@/features/chat/model/chat";
import { demoSeed } from "@/features/dashboard/model/demo-data";
import { buildKnowledgeReport, paginateReport, reportPageSize } from "@/features/reports/model/reports";
const feedback = (docId: string | null, version: string | null, stars: number, reason = "reason") => ({ docId, version, stars, reason });
const docs = demoSeed.documents;
function firstDocument(): KnowledgeDocument {
  const doc = docs.find((d) => d.id === "d1");
  if (!doc) throw new Error("Missing V24 seed document");
  return doc;
}
describe("V24 knowledge report", () => {
  it("calculates the seeded report by original document and version", () => {
    const view = buildKnowledgeReport(docs, demoSeed.feedback);
    expect(view.metrics).toEqual({ average: 3.8, total: 8, good: 5, bad: 2, satisfaction: 63 });
    expect(view.distribution).toEqual([{ stars: 5, count: 3 }, { stars: 4, count: 2 }, { stars: 3, count: 1 }, { stars: 2, count: 2 }, { stars: 1, count: 0 }]);
    expect(view.lowCount).toBe(3);
    expect(view.reasons).toHaveLength(3);
    expect(view.rows.map((r) => [r.doc.id, r.version, r.count, r.average])).toEqual([["d1", "1.0", 2, 3.5], ["d2", "1.0", 2, 4.5], ["d3", "2.0", 2, 2.5], ["d4", "1.0", 2, 4.5]]);
  });
  it("includes three stars in low reasons but not in bad answers", () => {
    const view = buildKnowledgeReport([], [feedback(null, null, 3, "a"), feedback(null, null, 5, "b"), feedback(null, null, 1, "b"), feedback(null, null, 2, "a"), feedback(null, null, 3, ""), feedback(null, null, 4, "a")]);
    expect(view.metrics).toEqual({ average: 3, total: 6, good: 2, bad: 2, satisfaction: 33 });
    expect(view.lowCount).toBe(4);
    expect(view.reasons).toEqual([{ name: "a", count: 2 }, { name: "b", count: 1 }]);
    expect(view.rows).toEqual([]);
  });
  it("preserves archived and missing references without substituting a new active version", () => {
    const first = firstDocument();
    const doc: KnowledgeDocument = { ...first, versions: first.versions.map((v) => ({ ...v, status: v.v === "1.0" ? "archived" : "published" })) };
    const input = [feedback("d1", "1.0", 1), feedback("d1", "1.1", 5), feedback("d1", "1.0", 3), feedback("d1", "0.9", 4), feedback("missing", "1.0", 4), feedback(null, null, 2)];
    const snapshot = structuredClone([doc, input]);
    const view = buildKnowledgeReport([doc], input);
    expect(view.metrics.total).toBe(6);
    expect(view.rows.map((r) => [r.version, r.revision?.status, r.count, r.average])).toEqual([["1.0", "archived", 2, 2], ["1.1", "published", 1, 5], ["0.9", undefined, 1, 4]]);
    expect([doc, input]).toEqual(snapshot);
  });
  it("does not fabricate an average, satisfaction percentage or sources when empty", () => {
    const view = buildKnowledgeReport([], []);
    expect(view.metrics).toEqual({ average: null, total: 0, good: 0, bad: 0, satisfaction: null });
    expect(view.lowCount).toBe(0); expect(view.reasons).toEqual([]); expect(view.rows).toEqual([]);
    expect(view.distribution.map((x) => x.count)).toEqual([0, 0, 0, 0, 0]);
  });
  it("paginates by V24 desktop height and clamps obsolete pages", () => {
    expect([768, 790, 900, 960, 1080].map(reportPageSize)).toEqual([3, 5, 5, 7, 7]);
    expect(paginateReport([1, 2, 3, 4], 9, 3)).toEqual({ rows: [4], page: 1, pageCount: 2, total: 4 });
    expect(paginateReport([1, 2, 3, 4], 1, 5)).toEqual({ rows: [1, 2, 3, 4], page: 0, pageCount: 1, total: 4 });
    expect(paginateReport([], 9, 3)).toEqual({ rows: [], page: 0, pageCount: 1, total: 0 });
  });
  it("includes actual local feedback even after the conversation is cleared", async () => {
    const store = new Map<string, string>();
    const repo = createChatRepository(() => ({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); } }), async () => docs, () => ({ id: "answer-1", date: "2026-12-06" }));
    const entry = await repo.ask(firstDocument().title, { ...defaultScope, sources: [{ id: "d1", version: "1.0" }] });
    expect(entry.matches[0]?.docId).toBe("d1");
    await repo.rate(entry.id, 2, feedbackReasons[1], "");
    await repo.clear();
    const chat = await repo.read();
    expect(chat.entries).toHaveLength(0);
    const view = buildKnowledgeReport(docs, [...demoSeed.feedback, ...chat.feedback]);
    expect(view.metrics).toEqual({ average: 3.6, total: 9, good: 5, bad: 3, satisfaction: 56 });
    expect(view.rows[0]?.doc.id).toBe("d1"); expect(view.rows[0]?.count).toBe(3); expect(view.rows[0]?.average).toBe(3);
  });
});
