import { apiClient } from "@/shared/api/client";
import { parseChatDocuments, type ChatDocument } from "./chat-documents";

/** Code-source choices for the embedded chat on /code only. */
export async function fetchChatCodes(folderId: string, signal: AbortSignal): Promise<ChatDocument[]> {
  const { data } = await apiClient.get<unknown>("/v1/codes", {
    signal,
    params: folderId === "all" ? {} : { folder_id: folderId },
    headers: { "X-Organization-ID": "1" },
  });
  return parseChatDocuments(data);
}
