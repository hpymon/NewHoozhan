import { describe, expect, it } from "vitest";
import { demoSeed } from "../../src/features/dashboard/model/demo-data";
import { getPublished } from "../../src/entities/knowledge/model/document";
import { createHttpKnowledgeRepository } from "../../src/features/knowledge/api/http-knowledge-repository";
import { createKnowledgeRepository } from "../../src/features/knowledge/api/knowledge-repository";
import { createDocument, emptyFilters, filterDocuments, publishedSources, submitVersion, validateAttachment } from "../../src/features/knowledge/model/knowledge";
const input = { title: "سند تست", product: "CLC", tags: "تست، تست", content: "متن", filename: "" };
const meta = { id: "local-test", uploader: "demo", date: "۱۴۰۵/۰۹/۱۵" };
const seed = () => structuredClone(demoSeed.documents);
const first = () => { const doc = seed()[0]; if (!doc) throw Error("Missing fixture"); return doc; };
const active = () => { const doc = seed().find((item) => item.id === "d3"); if (!doc) throw Error("Missing fixture"); return doc; };
const wire = () => { const doc = first(); return { ...doc, versions: doc.versions.map((version) => ({ ...version, date: "2026-12-06T00:00:00Z" })) }; };
describe("knowledge library", () => {
  it("creates pending documents and deduplicates tags", () => { const doc = createDocument(input, meta); expect(doc.tags).toEqual(["تست"]); expect(getPublished(doc)).toBeUndefined(); });
  it("keeps the previous published version active", () => { const doc = submitVersion(active(), { version: "2.1", note: "اصلاح", content: "جدید", filename: "" }, meta.date); expect(getPublished(doc)?.v).toBe("2.0"); expect(doc.versions.at(-1)?.status).toBe("pending"); });
  it("rejects a second pending version", () => { expect(() => submitVersion(first(), { version: "2.1", note: "اصلاح", content: "جدید", filename: "" }, meta.date)).toThrow(); });
  it("normalizes search and never selects a pending-only document", () => { expect(filterDocuments(seed(), { ...emptyFilters, search: "راهنماي" }).length).toBeGreaterThan(0); expect(publishedSources(seed()).some((doc) => doc.id === "d5")).toBe(false); });
  it("rejects disallowed extensions and oversized files", () => { expect(validateAttachment("x.exe", 10)).toBeTruthy(); expect(validateAttachment("x.pdf", 11 * 1024 * 1024)).toBeTruthy(); });
  it("reports failed storage without returning a successful mutation", async () => { const repo = createKnowledgeRepository(() => ({ getItem: () => null, setItem: () => { throw Error("quota"); } }), seed, () => meta); await expect(repo.add(input)).rejects.toThrow(); });
});
describe("PHP-compatible transport", () => {
  it("sends actual file bytes and does not send identity or approval", async () => {
    const repo = createHttpKnowledgeRepository({ get: async () => null, post: async (path, body) => {
      expect(path).toBe("/v1/knowledge/documents"); expect(body.has("status")).toBe(false); expect(body.has("uploader")).toBe(false);
      const file = body.get("file"); expect(file).toBeInstanceOf(File); if (!(file instanceof File)) throw Error("File missing"); expect(await file.text()).toBe("sample"); return { data: wire() };
    } });
    await repo.add({ ...input, filename: "test.pdf" }, new File(["sample"], "test.pdf", { type: "application/pdf" }));
  });
  it("rejects an invalid response", async () => { const repo = createHttpKnowledgeRepository({ get: async () => ({ data: [], meta: {} }), post: async () => null }); await expect(repo.catalog({ filters: emptyFilters, page: 0, pageSize: 4 })).rejects.toThrow(); });
});
