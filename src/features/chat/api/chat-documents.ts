import { z } from "zod";
import { apiClient } from "@/shared/api/client";

const identifierSchema = z.union([z.string().min(1), z.number().int()]);
const documentSchema = z.object({
  // Conversation document_ids must contain published VERSION IDs, not document IDs.
  published_version: z.object({ id: identifierSchema }).passthrough().nullish(),
  title: z.string(),
  description: z.string().nullish(),
  version: z.union([z.string(), z.number()]).optional(),
}).passthrough();

export interface ChatDocument {
  id: string;
  title: string;
  description: string;
  version: string;
}

// Only published_version.id is valid for conversation.document_ids.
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

  return documents.filter((doc) => doc.published_version != null).map((doc) => ({
    id: String(doc.published_version!.id),
    title: doc.title,
    description: doc.description ?? "",
    version: doc.version === undefined ? "1" : String(doc.version),
  }));
}

/**
 * The code page may reuse the chat source selector. Resolve its API at the
 * request boundary, so older callers of fetchChatDocuments cannot accidentally
 * request /documents while the user is in /code.
 * The Knowledge page is unaffected; this function is only used by chat.
 */
export function chatSourceEndpoint(pathname: string): "/v1/codes" | "/v1/documents" {
  return /^\/code(?:\/|$)/.test(pathname) ? "/v1/codes" : "/v1/documents";
}

export async function fetchChatDocuments(folderId: string, signal: AbortSignal): Promise<ChatDocument[]> {
  const pathname = typeof window === "undefined" ? "" : window.location.pathname;
  const { data } = await apiClient.get<unknown>(chatSourceEndpoint(pathname), {
    signal,
    params: folderId === "all" ? {} : { folder_id: folderId },
    headers: { "X-Organization-ID": "1" },
  });
  return parseChatDocuments(data);
}
