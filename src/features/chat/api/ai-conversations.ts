import { apiClient } from "@/shared/api/client";
import { env } from "@/shared/config/env";
import { useAuthStore } from "@/features/session/model/auth-store";

export interface AiMessage { id: string; role: "user" | "assistant"; content: string }

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function unwrap(value: unknown): unknown {
  const record = object(value);
  return record && "data" in record && record.data !== undefined ? record.data : value;
}
export function parseConversationId(response: unknown): string {
  const payload = object(unwrap(response));
  const nested = object(payload?.conversation);
  const id = payload?.id ?? payload?.conversation_id ?? nested?.id;
  if ((typeof id !== "string" && typeof id !== "number") || !String(id).trim()) throw new Error("شناسه گفت‌وگوی جدید در پاسخ سرور موجود نیست.");
  return String(id);
}
export async function createAiConversation(documentIds: string[]): Promise<string> {
  const { data } = await apiClient.post<unknown>("/v1/ai/conversations", { document_ids: documentIds });
  return parseConversationId(data);
}
function parseRole(raw: unknown): AiMessage["role"] | null {
  if (raw === "user" || raw === "human") return "user";
  if (raw === "assistant" || raw === "ai" || raw === "bot") return "assistant";
  return null;
}
export function parseConversationMessages(response: unknown): AiMessage[] {
  const payload = unwrap(response);
  const root = object(payload);
  const items = Array.isArray(payload) ? payload : root?.messages ?? root?.history ?? object(root?.conversation)?.messages;
  if (!Array.isArray(items)) return [];
  return items.flatMap((raw, index): AiMessage[] => {
    const item = object(raw);
    if (!item) return [];
    const role = parseRole(item.role ?? item.sender ?? item.type);
    const value = item.content ?? item.text ?? item.message;
    const content = typeof value === "string" ? value : object(value)?.text;
    if (role && typeof content === "string") return [{ id: String(item.id ?? index), role, content }];
    // Some backends return one history record per question/answer pair.
    if (typeof item.question === "string") {
      const pair: AiMessage[] = [{ id: `${String(item.id ?? index)}-user`, role: "user", content: item.question }];
      if (typeof item.answer === "string") pair.push({ id: `${String(item.id ?? index)}-assistant`, role: "assistant", content: item.answer });
      return pair;
    }
    return [];
  });
}
export interface AiConversationSummary {
  id: string;
  title: string;
  updatedAt?: string;
}

// The list API may return a direct array or a paginated data/items envelope.
export function parseAiConversationList(response: unknown): AiConversationSummary[] {
  const payload = unwrap(response);
  const root = object(payload);
  const nested = object(root?.conversations);
  const items = Array.isArray(payload) ? payload
    : Array.isArray(root?.conversations) ? root.conversations
    : Array.isArray(root?.items) ? root.items
    : Array.isArray(root?.results) ? root.results
    : Array.isArray(root?.data) ? root.data
    : Array.isArray(nested?.data) ? nested.data
    : Array.isArray(nested?.items) ? nested.items : null;
  if (!items) throw new Error("ساختار فهرست مکالمات در پاسخ سرور قابل شناسایی نیست.");
  return items.flatMap((raw): AiConversationSummary[] => {
    const item = object(raw);
    if (!item) return [];
    const rawId = item.id ?? item.conversation_id;
    if ((typeof rawId !== "string" && typeof rawId !== "number") || !String(rawId).trim()) return [];
    const title = [item.title, item.name, item.subject, item.first_message].find((value) => typeof value === "string" && value.trim());
    const updated = item.updated_at ?? item.last_message_at ?? item.created_at;
    return [{
      id: String(rawId),
      title: typeof title === "string" ? title : "گفت‌وگو بدون عنوان",
      ...(typeof updated === "string" && updated ? { updatedAt: updated } : {}),
    }];
  });
}

export async function fetchAiConversations(signal?: AbortSignal): Promise<AiConversationSummary[]> {
  const { data } = await apiClient.get<unknown>("/v1/ai/conversations", { signal });
  return parseAiConversationList(data);
}

export async function fetchAiConversation(id: string, signal?: AbortSignal): Promise<AiMessage[]> {
  const { data } = await apiClient.get<unknown>(`/v1/ai/conversations/${encodeURIComponent(id)}`, { signal });
  return parseConversationMessages(data);
}

// Fetch is used here rather than Axios so streamed chunks can be rendered as they arrive.
// The Vite base URL already includes /api (default), matching apiClient's paths.
export async function streamAiMessage(id: string, message: string, onDelta: (delta: string) => void, signal?: AbortSignal): Promise<void> {
  const token = useAuthStore.getState().session?.token;
  if (!token) throw new Error("نشست کاربر منقضی شده است. دوباره وارد شوید.");
  const base = env.VITE_API_BASE_URL.replace(/\/$/, "");
  const url = `${base}/v1/ai/conversations/${encodeURIComponent(id)}/messages/stream`;
  const response = await fetch(url, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", Accept: "text/event-stream", Authorization: `Bearer ${token}`, "X-Organization-ID": "1" },
    body: JSON.stringify({ message }),
  });
  if (response.status === 401) {
    if (useAuthStore.getState().session?.token === token) useAuthStore.getState().clearSession();
    throw new Error("نشست کاربر منقضی شده است. دوباره وارد شوید.");
  }
  if (!response.ok) throw new Error(`ارسال پیام ناموفق بود (HTTP ${response.status}).`);
  if (!response.body) throw new Error("پاسخ جریانی از سرور دریافت نشد.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const isSse = response.headers.get("content-type")?.includes("text/event-stream") ?? false;
  let buffer = "";
  let finished = false;
  function consumeSse(block: string): void {
    const lines = block.split(/\r?\n/);
    const event = lines.find((line) => line.startsWith("event:"))?.slice(6).trim();
    const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
    if (!data || data === "[DONE]" || event === "done") { if (data === "[DONE]" || event === "done") finished = true; return; }
    if (event === "error") throw new Error(data);
    let parsed: unknown;
    try { parsed = JSON.parse(data); } catch { onDelta(data); return; }
    const item = object(parsed);
    if (item?.error) throw new Error(typeof item.error === "string" ? item.error : "خطای سرویس پاسخ‌گویی");
    // Common SSE chunk envelopes; ignore metadata/start/complete events.
    const choice = Array.isArray(item?.choices) ? object(item.choices[0]) : null;
    const deltaObject = object(choice?.delta);
    const tokenText = item?.delta ?? item?.token ?? item?.content ?? item?.text ?? deltaObject?.content ?? item?.answer;
    if (typeof tokenText === "string" && event !== "metadata" && event !== "start") onDelta(tokenText);
  }
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      if (!isSse) { onDelta(chunk); continue; }
      buffer += chunk.replace(/\r\n/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        consumeSse(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (finished) break;
        boundary = buffer.indexOf("\n\n");
      }
    }
    if (isSse && buffer.trim() && !finished) consumeSse(buffer);
  } finally { reader.releaseLock(); }
}
