import { z } from "zod";
import { apiClient } from "@/shared/api/client";

const folderSchema = z.object({
  id: z.union([z.string().min(1), z.number().int()]),
  name: z.string().min(1),
});

export interface ChatFolder { id: string; name: string }

// Accept a plain collection and common paginated API envelopes.
export function parseFolders(payload: unknown): ChatFolder[] {
  const envelope = z.union([
    z.array(folderSchema),
    z.object({ data: z.union([
      z.array(folderSchema),
      z.object({ items: z.array(folderSchema) }),
      z.object({ data: z.array(folderSchema) }),
    ]) }),
  ]).parse(payload);
  const folders = Array.isArray(envelope) ? envelope :
    Array.isArray(envelope.data) ? envelope.data :
    "items" in envelope.data ? envelope.data.items : envelope.data.data;
  return folders.map((folder) => ({ id: String(folder.id), name: folder.name }));
}

export async function fetchChatFolders(signal: AbortSignal): Promise<ChatFolder[]> {
  const { data } = await apiClient.get<unknown>("/v1/folders", {
    signal,
    headers: { "X-Organization-ID": "1" },
  });
  return parseFolders(data);
}
