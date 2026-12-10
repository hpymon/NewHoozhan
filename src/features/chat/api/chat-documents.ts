import { z } from "zod";
import { apiClient } from "@/shared/api/client";

const documentSchema = z.object({
  id: z.union([z.string().min(1), z.number().int()]),
  title: z.string(),
  description: z.string().nullish(),
  version: z.union([z.string(), z.number()]).optional(),
});

export interface ChatDocument {
  id: string;
  title: string;
  description: string;
  version: string;
}

// Supports both direct lists and common API pagination envelopes.
export function parseChatDocuments(payload: unknown): ChatDocument[] {
  const parsed = z.union([
    z.array(documentSchema),
    z.object({ data: z.union([
      z.array(documentSchema),
      z.object({ items: z.array(documentSchema) }),
      z.object({ data: z.array(documentSchema) }),
    ]) }),
  ]).parse(payload);
  const documents = Array.isArray(parsed) ? parsed :
    Array.isArray(parsed.data) ? parsed.data :
    "items" in parsed.data ? parsed.data.items : parsed.data.data;
  return documents.map((doc) => ({
    id: String(doc.id),
    title: doc.title,
    description: doc.description ?? "",
    // SelectedSource expects an id/version pair. Older API responses may omit version.
    version: doc.version === undefined ? "1" : String(doc.version),
  }));
}

export async function fetchChatDocuments(folderId: string, signal: AbortSignal): Promise<ChatDocument[]> {
  const { data } = await apiClient.get<unknown>("/v1/documents", {
    signal,
    params: folderId === "all" ? {} : { folder_id: folderId },
    headers: { "X-Organization-ID": "1" },
  });
  return parseChatDocuments(data);
}
