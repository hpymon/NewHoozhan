import { normalizeDigits, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { parseCatalog, validateDocument, type DocumentInput, type SourceReference, type VersionInput } from "../model/knowledge.ts";
import { checkFile, type CatalogPage, type KnowledgeRepository } from "./knowledge-contract.ts";

// Transport is injected: the domain does not depend on Axios, PHP or a database.
export interface KnowledgeTransport {
  get(path: string, params?: Record<string, string | number>, signal?: AbortSignal): Promise<unknown>;
  post(path: string, body: FormData): Promise<unknown>;
}
const base = "/v1/knowledge/documents";
const dateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" });
function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("پاسخ سرویس دانش معتبر نیست.");
  return value as Record<string, unknown>;
}
function nonnegative(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("شمارنده سرویس دانش معتبر نیست.");
  return value;
}
function parseWireDocuments(data: unknown): KnowledgeDocument[] {
  if (!Array.isArray(data)) throw new Error("پاسخ فهرست اسناد معتبر نیست.");
  const converted = data.map((item: unknown) => {
    const doc = record(item);
    if (!Array.isArray(doc.versions)) throw new Error("تاریخچه سند معتبر نیست.");
    return { ...doc, versions: doc.versions.map((item: unknown) => {
      const version = record(item);
      if (typeof version.date !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(version.date)) throw new Error("تاریخ سرور باید UTC ISO 8601 باشد.");
      const date = new Date(version.date);
      if (!Number.isFinite(date.getTime())) throw new Error("تاریخ نسخه معتبر نیست.");
      return { ...version, date: dateFormatter.format(date) };
    }) };
  });
  return parseCatalog(JSON.stringify(converted));
}
function parsePage(response: unknown, pageSize: number): CatalogPage {
  const body = record(response), meta = record(body.meta), counts = record(meta.counts);
  const items = parseWireDocuments(body.data), total = nonnegative(meta.total), page = nonnegative(meta.page) - 1;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const all = nonnegative(counts.total), published = nonnegative(counts.published), pending = nonnegative(counts.pending);
  if (meta.page_size !== pageSize || page < 0 || page >= pageCount || items.length !== Math.min(pageSize, total - page * pageSize) || total > all || published > all || pending > all) throw new Error("صفحه‌بندی پاسخ معتبر نیست.");
  const lookups = record(meta.lookups);
  function options(value: unknown): string[] {
    if (!Array.isArray(value) || !value.every((item) => typeof item === "string" && item.trim() && item.length <= 120 && item !== "all") || new Set(value).size !== value.length) throw new Error("فهرست گزینه‌های سرویس معتبر نیست.");
    return value as string[];
  }
  return { items, total, page, pageCount, counts: { total: all, published, pending }, lookups: { products: options(lookups.products) } };
}
function parseOne(response: unknown): KnowledgeDocument {
  const doc = parseWireDocuments([record(response).data])[0];
  if (!doc) throw new Error("پاسخ ثبت سند معتبر نیست.");
  return doc;
}
function encodeFields(fields: Record<string, string>, filename: string, file?: File): FormData {
  checkFile(filename, file);
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  if (file) form.set("file", file, file.name);
  return form;
}
function encodeDocument(input: DocumentInput, file?: File): FormData {
  return encodeFields({ title: input.title.trim(), product: input.product, tags: input.tags, content: input.content.trim() }, input.filename, file);
}
function encodeVersion(input: VersionInput, file?: File): FormData {
  return encodeFields({ version: normalizeDigits(input.version.trim()), note: input.note.trim(), content: input.content.trim() }, input.filename, file);
}
function parseSources(response: unknown): SourceReference[] {
  const body = record(response);
  if (!Array.isArray(body.data)) throw new Error("پاسخ منابع معتبر نیست.");
  const seen = new Set<string>();
  return body.data.map((item: unknown) => {
    const entry = record(item);
    const { id, title, product, kind, version, searchable, status } = entry;
    if (typeof id !== "string" || !id || seen.has(id) || typeof title !== "string" || typeof product !== "string" || typeof kind !== "string" || typeof version !== "string" || typeof searchable !== "boolean" || status !== "published") throw new Error("فقط منابع منتشرشده معتبر هستند.");
    seen.add(id);
    return { id, title, product, kind, version, searchable };
  });
}
export function createHttpKnowledgeRepository(transport: KnowledgeTransport): KnowledgeRepository {
  return {
    mode: "http",
    async catalog({ filters, page, pageSize }, signal) {
      const params: Record<string, string | number> = { page: page + 1, page_size: pageSize };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.product !== "all") params.product = filters.product;
      if (filters.status !== "all") params.status = filters.status;
      return parsePage(await transport.get(base, params, signal), pageSize);
    },
    async sources(signal) { return parseSources(await transport.get("/v1/knowledge/sources", undefined, signal)); },
    async add(input, file) {
      validateDocument(input, null);
      return parseOne(await transport.post(base, encodeDocument(input, file)));
    },
    async revise(id, input, file) { return parseOne(await transport.post(`${base}/${encodeURIComponent(id)}/versions`, encodeVersion(input, file))); },
  };
}
