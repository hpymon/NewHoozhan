import { getPublished, normalizeDigits, type DocumentVersion, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";

export const products = ["CLC", "هوژان", "BPM"] as const;
export interface FolderOption { id: string; name: string }
export interface CatalogLookups { products: readonly string[]; folders?: readonly FolderOption[] }
export const demoLookups: CatalogLookups = { products };
export const versionStatuses = ["published", "pending", "rejected", "archived"] as const;
export const MAX_CONTENT_LENGTH = 60_000;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = ".pdf,.docx,.doc,.xls,.xlsx,.zip,.txt,.md,.png,.jpg,.jpeg";
const extensions = ATTACHMENT_ACCEPT.split(",");
export const statusLabels: Record<DocumentVersion["status"], string> = {
  published: "منتشرشده", pending: "در انتظار مدیر", rejected: "ردشده", archived: "آرشیوشده",
};
export interface DocumentFilters { search: string; product: string; status: string }
export const emptyFilters: DocumentFilters = { search: "", product: "all", status: "all" };
export interface DocumentInput { title: string; product: string; tags: string; content: string; filename: string }
export interface VersionInput { version: string; note: string; content: string; filename: string }
export interface DocumentMeta { id: string; uploader: string; date: string }
export interface SourceReference { id: string; title: string; product: string; kind: string; version: string; searchable: boolean }
export class KnowledgeValidationError extends Error {
  readonly field: string;
  constructor(field: string, message: string) { super(message); this.name = "KnowledgeValidationError"; this.field = field; }
}
function invalid(field: string, message: string): never { throw new KnowledgeValidationError(field, message); }
export function normalizeSearch(value: string): string {
  return normalizeDigits(value.normalize("NFKC").toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[ۀة]/g, "ه").replace(/[\u064b-\u065f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ")).trim();
}
export function pendingVersion(doc: KnowledgeDocument): DocumentVersion | undefined { return doc.versions.find((v) => v.status === "pending"); }
export function filterDocuments(docs: readonly KnowledgeDocument[], filters: DocumentFilters): KnowledgeDocument[] {
  const query = normalizeSearch(filters.search);
  return docs.filter((doc) => {
    const published = getPublished(doc);
    const hay = normalizeSearch([doc.title, doc.product, doc.uploader, doc.kind, ...doc.tags, published?.content ?? "", published?.filename ?? ""].join(" "));
    return (!query || query.split(" ").every((term) => hay.includes(term))) &&
      (filters.product === "all" || doc.product === filters.product) &&
      (filters.status === "all" || doc.versions.some((v) => v.status === filters.status));
  });
}
export function pageDocuments<T>(rows: readonly T[], requestedPage: number, size: number) {
  if (!Number.isInteger(size) || size < 1) throw new Error("Invalid page size");
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.max(0, Math.min(Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 0, pageCount - 1));
  return { page, pageCount, items: rows.slice(page * size, (page + 1) * size), total: rows.length };
}
export function splitTags(value: string): string[] {
  return [...new Set(value.split(/[,،]/).map((tag) => tag.trim()).filter(Boolean))];
}
export function validAttachmentName(filename: string): boolean {
  return Boolean(filename.trim()) && filename.length <= 255 && !filename.includes("/") && !filename.includes("\\") && filename !== "." && filename !== "..";
}
export function validateAttachment(filename: string, size: number): string | undefined {
  const suffix = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  if (filename.length > 255 || filename.includes("/") || filename.includes("\\") || !extensions.includes(suffix)) return "فرمت یا نام فایل مجاز نیست.";
  if (!Number.isFinite(size) || size <= 0 || size > MAX_ATTACHMENT_BYTES) return "فایل باید غیرخالی و حداکثر ۱۰ مگابایت باشد.";
  return undefined;
}
function checkPayload(content: string, filename: string) {
  if (content.length > MAX_CONTENT_LENGTH) invalid("content", "متن حداکثر ۶۰ هزار کاراکتر است.");
  if (filename) { const error = validateAttachment(filename, 1); if (error) invalid("filename", error); }
  if (!content.trim() && !filename) invalid("content", "متن یا فایل سند را وارد کن.");
}
export function validateDocument(input: DocumentInput, lookups: CatalogLookups | null = demoLookups, allowUnassignedProduct = false): void {
  if (!input.title.trim() || input.title.length > 160) invalid("title", "عنوان الزامی و حداکثر ۱۶۰ کاراکتر است.");
  if (!(allowUnassignedProduct && input.product === "") && (!input.product.trim() || input.product.length > 120 || (lookups && !lookups.products.includes(input.product)))) invalid("product", "محصول معتبر انتخاب کن.");
  if (input.tags.length > 200) invalid("tags", "برچسب‌ها حداکثر ۲۰۰ کاراکتر هستند.");
  checkPayload(input.content, input.filename);
}
function validVersion(value: string): boolean { return /^(?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){1,3}$/.test(value); }
function compareVersions(a: string, b: string): number {
  const left = a.split(".").map(Number), right = b.split(".").map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) { const d = (left[i] ?? 0) - (right[i] ?? 0); if (d) return d; }
  return 0;
}
export function nextVersion(doc: KnowledgeDocument): string {
  const last = doc.versions.map((v) => v.v).sort(compareVersions).at(-1) ?? "0.0";
  const parts = last.split(".").map(Number);
  for (let i = parts.length - 1; i >= 0; i--) { const part = parts[i] ?? 0; if (part < 999999) { parts[i] = part + 1; return parts.join("."); } parts[i] = 0; }
  return "";
}
export function validateRevision(doc: KnowledgeDocument, input: VersionInput): void {
  if (pendingVersion(doc)) invalid("version", "ابتدا منتظر تصمیم مدیر برای نسخه قبلی بمانید.");
  const version = normalizeDigits(input.version.trim());
  if (!validVersion(version)) invalid("version", "شماره نسخه مانند ۱.۲ یا ۲.۰.۱ باشد.");
  if (doc.versions.some((v) => compareVersions(v.v, version) >= 0)) invalid("version", "شماره نسخه باید از تمام نسخه‌های قبلی بزرگ‌تر باشد.");
  if (!input.note.trim() || input.note.length > 500) invalid("note", "شرح تغییرات الزامی و حداکثر ۵۰۰ کاراکتر است.");
  checkPayload(input.content, input.filename);
}
export function createDocument(input: DocumentInput, meta: DocumentMeta): KnowledgeDocument {
  validateDocument(input, demoLookups, true);
  const filename = input.filename;
  return { id: meta.id, title: input.title.trim(), product: input.product || "—", tags: splitTags(input.tags), uploader: meta.uploader, kind: filename ? filename.split(".").at(-1)?.toUpperCase() ?? "فایل" : "متن", versions: [{ v: "1.0", status: "pending", date: meta.date, note: "سند جدید", content: input.content.trim(), ...(filename ? { filename } : {}) }] };
}
export function submitVersion(doc: KnowledgeDocument, input: VersionInput, date: string): KnowledgeDocument {
  validateRevision(doc, input);
  const next: DocumentVersion = { v: normalizeDigits(input.version.trim()), status: "pending", date, note: input.note.trim(), content: input.content.trim(), ...(input.filename ? { filename: input.filename } : {}) };
  return { ...doc, versions: [...doc.versions, next] };
}
export interface ReviewInput { decision: "approve" | "reject"; reviewNote: string }
export function reviewVersion(doc: KnowledgeDocument, version: string, input: ReviewInput, reviewer: string, date: string): KnowledgeDocument {
  const pending = pendingVersion(doc);
  if (!pending || pending.v !== version) invalid("version", "نسخه مشخص‌شده دیگر در انتظار بررسی نیست.");
  if (input.decision !== "approve" && input.decision !== "reject") invalid("decision", "تصمیم معتبر نیست.");
  const note = input.reviewNote.trim();
  if (input.reviewNote.length > 500) invalid("reviewNote", "یادداشت مدیر حداکثر ۵۰۰ کاراکتر است.");
  if (input.decision === "reject" && !note) invalid("reviewNote", "علت رد نسخه الزامی است.");
  return { ...doc, versions: doc.versions.map((item): DocumentVersion => {
    if (item.v === version) return { ...item, status: input.decision === "approve" ? "published" : "rejected", reviewNote: note, reviewedBy: reviewer, reviewDate: date };
    if (input.decision === "approve" && item.status === "published") return { ...item, status: "archived" };
    return item;
  }) };
}
export function publishedSources(docs: readonly KnowledgeDocument[]): SourceReference[] {
  return docs.flatMap((doc) => {
    const version = getPublished(doc);
    return version ? [{ id: doc.id, title: doc.title, product: doc.product, kind: doc.kind, version: version.v, searchable: Boolean(version.content.trim()) }] : [];
  });
}
function object(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function isVersion(value: unknown): value is DocumentVersion {
  return object(value) && typeof value.v === "string" && validVersion(value.v) && versionStatuses.some((s) => s === value.status) &&
    typeof value.date === "string" && /^\d{4}\/\d{2}\/\d{2}$/.test(normalizeDigits(value.date)) && typeof value.note === "string" && typeof value.content === "string" && value.content.length <= MAX_CONTENT_LENGTH &&
    (value.filename === undefined || (typeof value.filename === "string" && (!validateAttachment(value.filename, 1) || (value.note.startsWith("تجربه ثبت‌شده از ") && validAttachmentName(value.filename))))) && (value.reviewNote === undefined || typeof value.reviewNote === "string") &&
    (value.reviewedBy === undefined || typeof value.reviewedBy === "string") && (value.reviewDate === undefined || typeof value.reviewDate === "string") &&
    (value.relatedSources === undefined || (Array.isArray(value.relatedSources) && value.relatedSources.every((ref: unknown) => object(ref) && typeof ref.id === "string" && typeof ref.version === "string")));
}
function isDocument(value: unknown): value is KnowledgeDocument {
  if (!object(value)) return false;
  const { id, title, product, uploader, kind, tags, versions } = value;
  if (!(typeof id === "string" && id.length > 0 && typeof title === "string" && title.trim().length > 0 && typeof product === "string" && typeof uploader === "string" && typeof kind === "string" && Array.isArray(tags) && tags.every((tag) => typeof tag === "string") && Array.isArray(versions) && versions.length && versions.every(isVersion))) return false;
  const valid = versions as DocumentVersion[];
  return new Set(valid.map((v) => v.v)).size === valid.length && valid.filter((v) => v.status === "pending").length <= 1;
}
export function parseCatalog(raw: string): KnowledgeDocument[] {
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data) || !data.every(isDocument) || new Set(data.map((doc) => doc.id)).size !== data.length) throw new Error("ساختار کتابخانه ذخیره‌شده معتبر نیست.");
  return data.map((doc) => {
    const normalized: KnowledgeDocument & { project?: unknown } = { ...doc };
    delete normalized.project;
    return normalized;
  });
}
