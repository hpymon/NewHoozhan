import { getPublished, type KnowledgeDocument, type DocumentVersion } from "../../../entities/knowledge/model/document.ts";
import { validateQuestion } from "../../dashboard/model/dashboard.ts";
import { products } from "../../knowledge/model/knowledge.ts";
import { canAnswerQuestion, isQuestionSender } from "../../bridge/model/bridge.ts";
import { demoTeams, teamPerson } from "../../session/model/demo-people.ts";
import { feedbackReasons, makeAnswer, type ChatEntry, type ChatMeta, type ChatScope, type ChatSource, type ChatState, type TeamQuestionInput } from "../model/chat.ts";
import { demoKnowledgeRepository } from "../../knowledge/api/knowledge-repository.ts";

export const CHAT_QUERY_KEY = ["chat", "local"] as const;
export const CHAT_STORAGE_KEY = "hoozhan:chat:demo";
export { demoTeams };
interface StorageAdapter { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface ChatRepository {
  read(): Promise<ChatState>;
  source(id: string, version: string): Promise<{ document: KnowledgeDocument; version: DocumentVersion } | null>;
  ask(question: string, scope: ChatScope): Promise<ChatEntry>;
  rate(answerId: string, stars: number, reason: string, note: string): Promise<void>;
  clear(): Promise<void>;
  escalate(input: TeamQuestionInput): Promise<void>;
  answerTeamQuestion(id: string, personId: string, answer: string, sources: readonly ChatSource[]): Promise<void>;
  closeTeamQuestion(id: string, personId: string): Promise<void>;
  publishTeamQuestion(id: string, personId: string): Promise<void>;
}
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function isText(value: unknown): value is string { return typeof value === "string"; }
function isReference(value: unknown) { return isRecord(value) && isText(value.id) && isText(value.version); }
function isScope(value: unknown) { return isRecord(value) && isText(value.product) && Array.isArray(value.sources) && value.sources.every(isReference); }
function isMatch(value: unknown) { return isRecord(value) && isText(value.docId) && isText(value.version) && isText(value.title) && isText(value.excerpt); }
function isEntry(value: unknown) { return isRecord(value) && isText(value.id) && isText(value.question) && isText(value.answer) && isText(value.date) && isScope(value.scope) && Array.isArray(value.matches) && value.matches.every(isMatch); }
function isFeedback(value: unknown) { return isRecord(value) && isText(value.answerId) && (value.docId === null || isText(value.docId)) && (value.version === null || isText(value.version)) && typeof value.stars === "number" && Number.isInteger(value.stars) && value.stars >= 1 && value.stars <= 5 && isText(value.reason) && isText(value.note) && isText(value.date); }
function isTeamQuestion(value: unknown) {
  return isRecord(value) && isText(value.id) && isText(value.date) && isText(value.from) && isText(value.to) && isText(value.product) && isText(value.question) && Array.isArray(value.questionSources) && value.questionSources.every(isReference) &&
    (value.status === "open" || ((value.status === "answered" || value.status === "closed") && isText(value.answer) && isText(value.answerDate) && Array.isArray(value.answerSources) && value.answerSources.every(isReference))) &&
    (value.docId === undefined || isText(value.docId)) && (value.fromPersonId === undefined || isText(value.fromPersonId)) && (value.answeredByPersonId === undefined || isText(value.answeredByPersonId));
}
function parseState(raw: string): ChatState {
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || !Array.isArray(value.entries) || !value.entries.every(isEntry) || !Array.isArray(value.feedback) || !value.feedback.every(isFeedback) || !Array.isArray(value.teamQuestions) || !value.teamQuestions.every(isTeamQuestion)) throw new Error("Invalid demo conversation");
  const state = value as unknown as ChatState;
  return { ...state,
    entries: state.entries.map((entry) => ({ ...entry, scope: { product: entry.scope.product, sources: entry.scope.sources } })),
    teamQuestions: state.teamQuestions.map((item) => {
      const normalized: typeof item & { project?: unknown } = { ...item };
      delete normalized.project;
      return normalized;
    }),
  };
}

// No HTTP calls. The view consumes a local repository, which can later be replaced.
export function createChatRepository(storage: () => StorageAdapter, documents: () => Promise<KnowledgeDocument[]>, meta: () => ChatMeta, saveBridgeDocument?: (doc: KnowledgeDocument) => Promise<KnowledgeDocument>): ChatRepository {
  function read(): ChatState {
    try { const raw = storage().getItem(CHAT_STORAGE_KEY); return raw === null ? { entries: [], feedback: [], teamQuestions: [] } : parseState(raw); }
    catch (error) { throw new Error("خواندن گفت‌وگوی محلی ناموفق بود. اطلاعات موجود بازنویسی نشده است.", { cause: error }); }
  }
  function write(state: ChatState) {
    try { storage().setItem(CHAT_STORAGE_KEY, JSON.stringify(state)); }
    catch (error) { throw new Error("ذخیره محلی ناموفق بود.", { cause: error }); }
  }
  async function checkSources(sources: readonly ChatSource[]) {
    const docs = await documents();
    if (!sources.every((source) => docs.some((doc) => doc.id === source.id && getPublished(doc)?.v === source.version))) throw new Error("منابع انتخاب‌شده دیگر معتبر نیستند.");
  }
  return {
    async read() { return read(); },
    async source(id, version) {
      const document = (await documents()).find((doc) => doc.id === id);
      const revision = document?.versions.find((item) => item.v === version && (item.status === "published" || item.status === "archived"));
      return document && revision ? { document, version: revision } : null;
    },
    async ask(question, scope) {
      const entry = makeAnswer(await documents(), question, scope, meta());
      const state = read(); write({ ...state, entries: [...state.entries, entry] }); return entry;
    },
    async rate(answerId, stars, reason, note) {
      const state = read(); const entry = state.entries.find((item) => item.id === answerId);
      if (!entry || state.feedback.some((item) => item.answerId === answerId)) throw new Error("این پاسخ در دسترس نیست یا بازخورد آن ثبت شده است.");
      if (!Number.isInteger(stars) || stars < 1 || stars > 5 || !feedbackReasons.some((item) => item === reason)) throw new Error("برای گزارش دقیق‌تر، دلیل امتیاز را انتخاب کن.");
      const source = entry.matches[0];
      write({ ...state, feedback: [...state.feedback, { answerId, docId: source?.docId ?? null, version: source?.version ?? null, stars, reason, note: note.trim(), date: meta().date }] });
    },
    async clear() { const state = read(); write({ ...state, entries: [] }); },
    async escalate(input) {
      const problem = validateQuestion(input.question); if (problem) throw new Error(problem);
      const person = teamPerson(input.fromPersonId);
      if (!person) throw new Error("کاربر فرستنده معتبر نیست.");
      if (!demoTeams.includes(input.to) || person.team === input.to) throw new Error("تیم مقصد معتبر انتخاب کن.");
      if (!products.some((item) => item === input.product)) throw new Error("محصول معتبر انتخاب کن.");
      await checkSources(input.questionSources);
      const state = read(); write({ ...state, teamQuestions: [{ fromPersonId: person.id, from: person.team, to: input.to, product: input.product, questionSources: [...input.questionSources], question: input.question.trim(), ...meta(), status: "open" }, ...state.teamQuestions] });
    },
    async answerTeamQuestion(id, personId, answer, sources) {
      const text = answer.trim();
      if (!text || text.length > 6000) throw new Error("پاسخ الزامی و حداکثر ۶۰۰۰ کاراکتر است.");
      await checkSources(sources);
      const state = read();
      const item = state.teamQuestions.find((question) => question.id === id);
      const person = teamPerson(personId);
      if (!item || !person || !canAnswerQuestion(item, person)) throw new Error("این پرسش برای پاسخ تیم انتخاب‌شده در دسترس نیست.");
      write({ ...state, teamQuestions: state.teamQuestions.map((question) => question.id === id ? { ...question, answer: text, answerSources: [...sources], answerDate: meta().date, answeredByPersonId: person.id, status: "answered" } : question) });
    },
    async closeTeamQuestion(id, personId) {
      const state = read();
      const item = state.teamQuestions.find((question) => question.id === id);
      const person = teamPerson(personId);
      if (!item || !person || !isQuestionSender(item, person) || item.status !== "answered") throw new Error("فقط فرستنده می‌تواند پرسش پاسخ‌داده‌شده را ببندد.");
      write({ ...state, teamQuestions: state.teamQuestions.map((question) => question.id === id ? { ...question, status: "closed" } : question) });
    },
    async publishTeamQuestion(id, personId) {
      const item = read().teamQuestions.find((question) => question.id === id);
      const person = teamPerson(personId);
      if (!item || !person || !isQuestionSender(item, person) || !item.answer || item.status === "open" || item.docId) throw new Error("این پرسش برای تبدیل به سند در دسترس نیست.");
      if (!saveBridgeDocument) throw new Error("مستندات سازمانی در دسترس نیست.");
      const docId = `bridge-${item.id}`;
      const uploader = person.name;
      await saveBridgeDocument({ id: docId, title: `پرسش تیمی: ${item.question.slice(0, 65)}`, product: item.product, tags: ["تعامل درون سازمانی", item.to], uploader, kind: "متن", versions: [{ v: "1.0", status: "pending", date: meta().date, note: `پاسخ تیم ${item.to}`, relatedSources: [...item.questionSources, ...(item.answerSources ?? [])], content: `پرسش: ${item.question}\nپاسخ: ${item.answer}` }] });
      const state = read();
      write({ ...state, teamQuestions: state.teamQuestions.map((question) => question.id === id ? { ...question, docId } : question) });
    },
  };
}
export const chatRepository = createChatRepository(() => globalThis.localStorage, () => demoKnowledgeRepository.list(), () => ({ id: globalThis.crypto.randomUUID(), date: new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }), (doc) => demoKnowledgeRepository.addBridgeDocument(doc));
