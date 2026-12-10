import { getPublished, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { suggestedQuestions } from "../../dashboard/model/demo-data.ts";
import { validateQuestion } from "../../dashboard/model/dashboard.ts";
import { normalizeSearch } from "../../knowledge/model/knowledge.ts";

export interface ChatSource { id: string; version: string }
export interface ChatScope { product: string; sources: readonly ChatSource[] }
export const defaultScope: ChatScope = { product: "all", sources: [] };
export interface ChatMatch { docId: string; version: string; title: string; excerpt: string }
export interface ChatEntry { id: string; question: string; answer: string; date: string; scope: ChatScope; matches: ChatMatch[] }
export const feedbackReasons = ["پاسخ دقیق بود", "پاسخ ناقص بود", "منبع قدیمی بود", "منبع نامرتبط بود", "ارجاع کافی نبود"] as const;
export interface ChatFeedback { answerId: string; docId: string | null; version: string | null; stars: number; reason: string; note: string; date: string }
export interface TeamQuestionInput { fromPersonId: string; to: string; product: string; question: string; questionSources: readonly ChatSource[] }
export interface TeamQuestion extends Omit<TeamQuestionInput, "fromPersonId"> { from: string; fromPersonId?: string; answeredByPersonId?: string; id: string; date: string; status: "open" | "answered" | "closed"; answer?: string; answerDate?: string; answerSources?: readonly ChatSource[]; docId?: string }
export interface ChatState { entries: ChatEntry[]; feedback: ChatFeedback[]; teamQuestions: TeamQuestion[] }
export interface ChatMeta { id: string; date: string }
const stopWords = new Set("از به در با برای که و یا را یک این آن چه چرا چطور چگونه چیست کجاست کدام کجا انجام می شود میشود شده کنیم کنم است هست هستم داریم زمانی مورد درباره مربوط لطفا لطفاً من روی های هایی نحوه روش توضیح بده بگو استفاده باید آیا روند".split(" "));
const words = (value: string) => normalizeSearch(value).split(" ").filter((word) => word.length > 1 && !stopWords.has(word));
const guideIds = ["hz-guide-overview", "hz-guide-library", "hz-guide-bridge", "hz-guide-experience"];

function excerpt(content: string, tokens: readonly string[]): string {
  if (content.length <= 1100) return content;
  let best = { start: 0, part: content.slice(0, 1050), score: -1 };
  for (let start = 0; start < content.length; start += 750) {
    const part = content.slice(start, start + 1050);
    const terms = new Set(words(part));
    const score = tokens.filter((token) => terms.has(token)).length;
    if (score > best.score) best = { start, part, score };
    if (start + 1050 >= content.length) break;
  }
  return `${best.start ? "…" : ""}${best.part}${best.start + best.part.length < content.length ? "…" : ""}`;
}

// V24's local token matching. Only the active published revision can answer.
export function retrieve(documents: readonly KnowledgeDocument[], question: string, scope: ChatScope): ChatMatch[] {
  const tokens = [...new Set(words(question))];
  if (!tokens.length) return [];
  const candidates = documents.flatMap((doc) => {
    const version = getPublished(doc);
    if (!version?.content.trim() || (scope.product !== "all" && doc.product !== scope.product)) return [];
    if (scope.sources.length && !scope.sources.some((source) => source.id === doc.id && source.version === version.v)) return [];
    const heading = new Set(words([doc.title, ...doc.tags].join(" ")));
    const body = new Set(words(version.content));
    const hits = tokens.filter((token) => heading.has(token) || body.has(token));
    const score = hits.reduce((sum, token) => sum + (heading.has(token) ? 5 : 2), 0);
    if (score < 2 || hits.length < Math.min(2, tokens.length)) return [];
    return [{ docId: doc.id, version: version.v, title: doc.title, excerpt: excerpt(version.content, tokens), score }];
  }).sort((a, b) => b.score - a.score).slice(0, 3);
  const preferred = guideIds[suggestedQuestions.findIndex((q) => normalizeSearch(q) === normalizeSearch(question))];
  const match = candidates.findIndex((candidate) => candidate.docId === preferred);
  if (match > 0) candidates.unshift(...candidates.splice(match, 1));
  return candidates.map(({ docId, version, title, excerpt: text }) => ({ docId, version, title, excerpt: text }));
}

export function makeAnswer(documents: readonly KnowledgeDocument[], question: string, scope: ChatScope, meta: ChatMeta): ChatEntry {
  const problem = validateQuestion(question);
  if (problem) throw new Error(problem);
  const matches = retrieve(documents, question.trim(), scope);
  return { ...meta, question: question.trim(), scope: { product: scope.product, sources: structuredClone(scope.sources) }, matches, answer: matches[0]?.excerpt ?? "در منابع منتشرشده و قابل جست‌وجوی این محدوده، متن مرتبط کافی پیدا نشد. می‌توانید محدوده را تغییر دهید یا سؤال را برای تیم مرتبط ثبت کنید." };
}
