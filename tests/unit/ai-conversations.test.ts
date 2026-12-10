import { describe, expect, it } from "vitest";
import { parseAiConversationList, parseConversationId, parseConversationMessages } from "../../src/features/chat/api/ai-conversations";

describe("AI conversation API response adapters", () => {
  it("reads the id from wrapped and direct create responses", () => {
    expect(parseConversationId({ id: "abc-123" })).toBe("abc-123");
    expect(parseConversationId({ data: { id: 42 } })).toBe("42");
    expect(parseConversationId({ data: { conversation: { id: "c1" } } })).toBe("c1");
    expect(() => parseConversationId({ data: {} })).toThrow();
  });
  it("reads message history and preserves ordering", () => {
    expect(parseConversationMessages({ data: { messages: [
      { id: 1, role: "user", content: "سلام" },
      { id: 2, role: "assistant", content: "درود" },
    ] } })).toEqual([
      { id: "1", role: "user", content: "سلام" },
      { id: "2", role: "assistant", content: "درود" },
    ]);
  });
  it("reads recent conversations from direct and paginated lists", () => {
    expect(parseAiConversationList([{ id: "c1", title: "سؤال بیمه" }])).toEqual([{ id: "c1", title: "سؤال بیمه" }]);
    expect(parseAiConversationList({ data: { items: [{ id: 2, name: "پاسخ مشتری", updated_at: "2026-12-10T09:00:00Z" }] } })).toEqual([
      { id: "2", title: "پاسخ مشتری", updatedAt: "2026-12-10T09:00:00Z" },
    ]);
    expect(parseAiConversationList({ data: { conversations: [{ conversation_id: "c3" }] } })).toEqual([
      { id: "c3", title: "گفت‌وگو بدون عنوان" },
    ]);
    expect(() => parseAiConversationList({ unknown: [] })).toThrow();
  });
  it("also reads paired question/answer history", () => {
    expect(parseConversationMessages({ messages: [{ id: 4, question: "Q", answer: "A" }] })).toEqual([
      { id: "4-user", role: "user", content: "Q" },
      { id: "4-assistant", role: "assistant", content: "A" },
    ]);
  });
});
