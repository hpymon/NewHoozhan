import type { KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { validateAttachment, type CatalogLookups, type DocumentFilters, type DocumentInput, type SourceReference, type VersionInput } from "../model/knowledge.ts";
export const KNOWLEDGE_QUERY_KEY = ["knowledge", "documents"] as const;
export interface CatalogRequest { filters: DocumentFilters; page: number; pageSize: number }
export interface CatalogPage { items: KnowledgeDocument[]; page: number; pageCount: number; total: number; counts: { total: number; published: number; pending: number }; lookups: CatalogLookups }
export interface KnowledgeRepository {
  readonly mode: "demo" | "http";
  catalog(request: CatalogRequest, signal?: AbortSignal): Promise<CatalogPage>;
  sources(signal?: AbortSignal): Promise<SourceReference[]>;
  add(input: DocumentInput, file?: File): Promise<KnowledgeDocument>;
  revise(id: string, input: VersionInput, file?: File): Promise<KnowledgeDocument>;
}
export function checkFile(filename: string, file?: File): void {
  if (filename !== (file?.name ?? "")) throw new Error("فایل انتخاب‌شده با مشخصات ثبت‌شده مطابقت ندارد.");
  if (file) { const problem = validateAttachment(file.name, file.size); if (problem) throw new Error(problem); }
}
