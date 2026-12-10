import type { KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import type { CatalogLookups, FolderOption } from "../model/knowledge.ts";
import { object } from "./documents-mapping.ts";

export function mapFolders(raw: unknown): FolderOption[] {
  const rows = Array.isArray(raw) ? raw : object(raw).data;
  if (!Array.isArray(rows)) throw new Error("فهرست محصولات معتبر نیست.");
  const folders = new Map<string, FolderOption>();
  for (const row of rows) {
    const { id, name } = object(row);
    if (typeof id !== "string" || !id.trim() || typeof name !== "string" || !name.trim()) throw new Error("مشخصات محصول معتبر نیست.");
    folders.set(id, { id, name });
  }
  return [...folders.values()];
}
export function folderLookups(folders: readonly FolderOption[]): CatalogLookups {
  return { products: folders.map(folder => folder.id), folders };
}
export function withFolderName(doc: KnowledgeDocument, folders: readonly FolderOption[]): KnowledgeDocument {
  return { ...doc, product: folders.find(folder => folder.id === doc.folderId)?.name ?? doc.product };
}
export function filterFolder(docs: readonly KnowledgeDocument[], id: string): KnowledgeDocument[] {
  return docs.filter(doc => id === "all" || doc.folderId === id);
}
export function appendFolder(body: FormData, id: string): void {
  if (!id.trim()) throw new Error("محصول معتبر انتخاب کن.");
  body.set("folder_id", id);
}
