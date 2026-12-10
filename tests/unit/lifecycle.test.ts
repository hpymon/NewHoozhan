import { describe, expect, it } from "vitest";
import type { DocumentVersion, KnowledgeDocument } from "@/entities/knowledge/model/document";
import { buildLifecycle } from "@/features/lifecycle/model/lifecycle";
import { createKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
const version = (v: string, status: DocumentVersion["status"], date = "۱۴۰۵/۰۹/۰۱"): DocumentVersion => ({ v, status, date, content: `body ${v}`, note: `note ${v}` });
const doc = (id: string, versions: DocumentVersion[]): KnowledgeDocument => ({ id, title: id, product: "CLC", tags: [], uploader: "demo", kind: "متن", versions });
describe("V24 lifecycle", () => {
  it("counts active/pending documents and individual rejected versions", () => {
    const view = buildLifecycle([doc("a", [version("1.0", "published"), version("1.1", "rejected"), version("1.2", "rejected"), version("1.3", "pending")]), doc("b", [version("1.0", "pending")]), doc("c", [version("1.0", "archived")])]);
    expect(view.counts).toEqual({ active: 1, pending: 2, rejected: 2 });
    expect(view.rows.map((r) => [r.doc.id, r.active?.v, r.pending?.v])).toEqual([["a", "1.0", "1.3"], ["b", undefined, "1.0"], ["c", undefined, undefined]]);
  });
  it("uses the latest published revision without mutating history", () => {
    const docs = [doc("a", [version("2.0", "published", "۱۴۰۵/۰۹/۰۲"), version("1.0", "published", "1405/09/01"), version("3.0", "pending", "1405/09/03")])];
    const snapshot = structuredClone(docs);
    expect(buildLifecycle(docs).rows[0]?.active?.v).toBe("2.0");
    expect(docs).toEqual(snapshot);
    expect(buildLifecycle(docs).counts.active).toBe(1);
  });
  it("handles an empty catalog", () => {
    expect(buildLifecycle([])).toEqual({ counts: { active: 0, pending: 0, rejected: 0 }, rows: [] });
  });
  it("reflects proposals from the existing repository without changing the active source", async () => {
    const storage = new Map<string, string>();
    const repo = createKnowledgeRepository(() => ({ getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); } }), () => [doc("a", [version("1.0", "published")])], () => ({ id: "b", date: "۱۴۰۵/۰۹/۰۲", uploader: "demo" }));
    expect(buildLifecycle(await repo.list()).counts.pending).toBe(0);
    await repo.revise("a", { version: "1.1", note: "changed", content: "new content", filename: "" });
    const view = buildLifecycle(await repo.list());
    expect(view.counts).toEqual({ active: 1, pending: 1, rejected: 0 });
    expect(view.rows[0]?.active?.content).toBe("body 1.0");
    expect(view.rows[0]?.pending?.content).toBe("new content");
    expect((await repo.sources()).map((s) => s.version)).toEqual(["1.0"]);
  });
});
