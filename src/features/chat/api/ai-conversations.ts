import { apiClient } from "@/shared/api/client";
import { env } from "@/shared/config/env";
import { authenticatedApiHeaders } from "@/shared/api/auth-headers";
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
  // AI conversation endpoints require ai_response.id, not the internal chat.id.
  const id = object(payload?.ai_response)?.id;
  if ((typeof id !== "string" && typeof id !== "number") || !String(id).trim()) {
    throw new Error("شناسه مکالمه AI (ai_response.id) در پاسخ سرور موجود نیست.");
  }
  return String(id);
}
// Keep the first question as the visible conversation title, with a compact preview.
export function conversationTitleFromQuestion(firstQuestion: string): string {
  const normalized = firstQuestion.trim().replace(/\s+/g, " ");
  if (!normalized) throw new Error("برای ایجاد مکالمه، اولین سؤال الزامی است.");
  return normalized.length > 100 ? `${normalized.slice(0, 100).trimEnd()}…` : normalized;
}
export type AiConversationSourceType = "document" | "code";

export async function createAiConversation(documentIds: string[], firstQuestion: string, sourceType: AiConversationSourceType = "document"): Promise<string> {
  const title = conversationTitleFromQuestion(firstQuestion);
  const { data } = await apiClient.post<unknown>("/v1/ai/conversations", { document_ids: documentIds, title, source_type: sourceType });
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
  const items = Array.isArray(payload) ? payload : root?.items ?? root?.messages ?? root?.history ?? object(root?.conversation)?.messages;
  if (!Array.isArray(items)) return [];
  const orderedItems = [...items].sort((a, b) => {
    const left = object(a)?.sequence;
    const right = object(b)?.sequence;
    if (typeof left !== "number" || typeof right !== "number") return 0;
    return left - right;
  });
  return orderedItems.flatMap((raw, index): AiMessage[] => {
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
    const rawId = object(item.ai_response)?.id ?? item.id ?? item.conversation_id ?? object(item.chat)?.external_id;
    if ((typeof rawId !== "string" && typeof rawId !== "number") || !String(rawId).trim()) return [];
    const title = [item.title, object(item.chat)?.title, item.name, item.subject, item.first_message].find((value) => typeof value === "string" && value.trim());
    const updated = item.updated_at ?? object(item.chat)?.updated_at ?? item.last_message_at ?? item.created_at;
    return [{
      id: String(rawId),
      title: typeof title === "string" ? title : "گفت‌وگو بدون عنوان",
      ...(typeof updated === "string" && updated ? { updatedAt: updated } : {}),
    }];
  });
}

export async function fetchAiConversations(signal?: AbortSignal, sourceType: AiConversationSourceType = "document"): Promise<AiConversationSummary[]> {
  const { data } = await apiClient.get<unknown>("/v1/ai/conversations", { params: { source_type: sourceType }, ...(signal ? { signal } : {}) });
  return parseAiConversationList(data);
}

export async function fetchAiConversation(id: string, signal?: AbortSignal): Promise<AiMessage[]> {
  // Conversation details and conversation messages are different endpoints.
  // The /messages response uses { conversation_id, items, next_after_sequence }.
  const collected: AiMessage[] = [];
  let afterSequence = 0;
  const seenCursors = new Set<number>();
  while (true) {
    const { data } = await apiClient.get<unknown>(`/v1/ai/conversations/${encodeURIComponent(id)}/messages`, {
      ...(signal ? { signal } : {}),
      params: { limit: 100, after_sequence: afterSequence },
    });
    collected.push(...parseConversationMessages(data));
    const root = object(unwrap(data));
    const cursor = root?.next_after_sequence;
    if (typeof cursor !== "number" || !Number.isInteger(cursor) || cursor <= afterSequence || seenCursors.has(cursor)) break;
    seenCursors.add(cursor);
    afterSequence = cursor;
  }
  return collected;
}

// Stream events are emitted to the UI as soon as the server sends them.
export type AiStreamEvent =
  | { type: "connected" }
  | { type: "sources"; count: number; labels: string[] }
  | { type: "token"; text: string }
  | { type: "done" };

export function parseAiStreamEvent(block: string): AiStreamEvent | null {
  const lines = block.split(/\r?\n/);
  const event = lines.find((line) => line.startsWith("event:"))?.slice(6).trim().toLowerCase();
  const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
  if (event === "done" || data === "[DONE]") return { type: "done" };
  if (event === "error") {
    let message = data;
    try { const parsed = object(JSON.parse(data)); message = String(parsed?.message ?? parsed?.error ?? data); } catch { /* use raw error */ }
    throw new Error(message || "خطای سرویس پاسخ‌گویی");
  }
  if (event === "start" || event === "connected") return { type: "connected" };
  if (!data) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(data); } catch { return event === "token" ? { type: "token", text: data } : null; }
  const item = object(parsed);
  if (item?.error) throw new Error(typeof item.error === "string" ? item.error : "خطای سرویس پاسخ‌گویی");
  if (event === "sources") {
    const sources = Array.isArray(item?.items) ? item.items : Array.isArray(item?.sources) ? item.sources : [];
    const labels = sources.slice(0, 8).map((source) => {
      const entry = object(source);
      return String(entry?.title ?? entry?.citation_id ?? entry?.file_name ?? "منبع");
    });
    return { type: "sources", count: sources.length, labels };
  }
  if (event === "metadata") return null;
  const choice = Array.isArray(item?.choices) ? object(item.choices[0]) : null;
  const tokenText = item?.text ?? item?.delta ?? item?.token ?? item?.content ?? object(choice?.delta)?.content ?? item?.answer;
  if (typeof tokenText === "string" && (event === "token" || !event)) return { type: "token", text: tokenText };
  return null;
}

// A streaming POST uses fetch rather than Axios so chunks can be rendered immediately.
export async function streamAiMessage(id: string, message: string, onEvent: (event: AiStreamEvent) => void, signal?: AbortSignal): Promise<void> {
  const authenticatedHeaders = authenticatedApiHeaders();
  const token = useAuthStore.getState().session!.token;
  const base = env.VITE_API_BASE_URL.replace(/\/$/, "");
  const url = `${base}/v1/ai/conversations/${encodeURIComponent(id)}/messages/stream`;
  const response = await fetch(url, {
    method: "POST", ...(signal ? { signal } : {}),
    headers: { ...authenticatedHeaders, "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ question: message }),
  });
  if (response.status === 401) {
    if (useAuthStore.getState().session?.token === token) useAuthStore.getState().clearSession();
    throw new Error("نشست کاربر منقضی شده است. دوباره وارد شوید.");
  }
  if (!response.ok) throw new Error(`ارسال پیام ناموفق بود (HTTP ${response.status}).`);
  onEvent({ type: "connected" });
  if (!response.body) throw new Error("پاسخ جریانی از سرور دریافت نشد.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const isSse = response.headers.get("content-type")?.includes("text/event-stream") ?? false;
  let buffer = "";
  let finished = false;
  const consume = (block: string): void => {
    const parsed = parseAiStreamEvent(block);
    if (parsed) {
      onEvent(parsed);
      if (parsed.type === "done") finished = true;
    }
  };
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      if (!isSse) { onEvent({ type: "token", text: chunk }); continue; }
      buffer += chunk.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        consume(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (finished) break;
        boundary = buffer.indexOf("\n\n");
      }
    }
    buffer += decoder.decode();
    if (isSse && buffer.trim() && !finished) consume(buffer);
    // Stream completion without the explicit done event is still a valid EOF.
    if (!finished) onEvent({ type: "done" });
  } finally { reader.releaseLock(); }
}
