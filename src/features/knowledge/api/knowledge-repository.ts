import { activeTeamPerson } from "../../session/model/demo-identity.ts";
import { demoSeed } from "../../dashboard/model/demo-data.ts";
import { getPublished, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { createDocument, demoLookups, filterDocuments, pageDocuments, parseCatalog, pendingVersion, publishedSources, reviewVersion, submitVersion, type DocumentMeta, type ReviewInput } from "../model/knowledge.ts";
import type { Person } from "../../session/model/roles.ts";
import { checkFile, type KnowledgeRepository } from "./knowledge-contract.ts";
export const KNOWLEDGE_STORAGE_KEY = "hoozhan:knowledge:v1:demo";
interface StorageAdapter { getItem(key: string): string | null; setItem(key: string, value: string): void }
// Demo adapter only. No bytes are uploaded, no API or server-side authorization is simulated.
export function createKnowledgeRepository(storage: () => StorageAdapter, seed: () => KnowledgeDocument[], meta: () => DocumentMeta): KnowledgeRepository & { list(): Promise<KnowledgeDocument[]>; addBridgeDocument(doc: KnowledgeDocument): Promise<KnowledgeDocument>; review(id: string, version: string, input: ReviewInput, actor: Pick<Person, "appRole" | "name">): Promise<KnowledgeDocument> } {
  function read(): KnowledgeDocument[] {
    try { const raw = storage().getItem(KNOWLEDGE_STORAGE_KEY); return raw === null ? parseCatalog(JSON.stringify(seed())) : parseCatalog(raw); }
    catch (error) { throw new Error("خواندن کتابخانه محلی ناموفق بود. اطلاعات موجود بازنویسی نشده است.", { cause: error }); }
  }
  function write(docs: KnowledgeDocument[]) {
    try { storage().setItem(KNOWLEDGE_STORAGE_KEY, JSON.stringify(docs)); }
    catch (error) { throw new Error("ذخیره محلی ناموفق بود؛ فضای مرورگر یا دسترسی آن را بررسی کن.", { cause: error }); }
  }
  return {
    mode: "demo",
    async list() { return read(); },
    async catalog({ filters, page, pageSize }) {
      const docs = read();
      return { ...pageDocuments(filterDocuments(docs, filters), page, pageSize), lookups: demoLookups, counts: { total: docs.length, published: docs.filter((doc) => getPublished(doc)).length, pending: docs.filter((doc) => pendingVersion(doc)).length } };
    },
    async sources() { return publishedSources(read()); },
    async add(input, file) {
      checkFile(input.filename, file);
      const docs = read(), next = createDocument(input, meta());
      if (docs.some((doc) => doc.id === next.id)) throw new Error("شناسه تکراری سند.");
      write([next, ...docs]); return next;
    },
    async addBridgeDocument(doc) {
      const docs = read();
      const previous = docs.find((item) => item.id === doc.id);
      // A retry after the conversation write fails must not duplicate a derived document.
      if (previous) {
        if (previous.versions[0]?.content !== doc.versions[0]?.content || previous.title !== doc.title) throw new Error("شناسه تکراری سند.");
        return previous;
      }
      const next = parseCatalog(JSON.stringify([doc, ...docs]));
      const normalized = next[0];
      if (!normalized) throw new Error("سند معتبر نیست.");
      write(next); return normalized;
    },
    async review(id, version, input, actor) {
      if (actor.appRole !== "manager" || !actor.name.trim()) throw new Error("فقط مدیر تیم می‌تواند نسخه را بررسی کند.");
      const docs = read(), doc = docs.find((d) => d.id === id);
      if (!doc) throw new Error("سند پیدا نشد.");
      const next = reviewVersion(doc, version, input, actor.name, meta().date);
      write(docs.map((d) => d.id === id ? next : d)); return next;
    },
    async revise(id, input, file) {
      checkFile(input.filename, file);
      const docs = read(), doc = docs.find((d) => d.id === id);
      if (!doc) throw new Error("سند پیدا نشد.");
      const next = submitVersion(doc, input, meta().date);
      write(docs.map((d) => d.id === id ? next : d)); return next;
    },
  };
}
// Uploader is the selected demo member, never a real user credential.
export const demoKnowledgeRepository = createKnowledgeRepository(() => globalThis.localStorage, () => demoSeed.documents, () => ({ id: globalThis.crypto.randomUUID(), uploader: activeTeamPerson().name, date: new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }));
