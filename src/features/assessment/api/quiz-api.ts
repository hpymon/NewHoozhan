// Quiz API uses the same authenticated client and base URL as the rest of the app.
const base = "/v1/quizzes";
type AnswerValue = string | number;
export interface QuizQuestion { id: AnswerValue | null; text: string; options: string[]; optionValues: AnswerValue[] }
export interface QuizAnswer { question_id: AnswerValue; selected_option: AnswerValue }
export type QuizResult = { status: "pending" } | { status: "ready"; percent: number };
export interface QuizProgress { total: number; completed: number; questions: QuizQuestion[]; status?: "generating" | "ready" | "failed"; error?: string }
export class QuizRequestError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null = null) { super(message); this.name = "QuizRequestError"; this.status = status; }
}
function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
function payload(value: unknown) {
  const root = record(value);
  const data = record(root?.data) ?? root;
  return record(data?.quiz) ?? data;
}
function validId(value: unknown): string {
  const id = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new QuizRequestError("شناسه آزمون در پاسخ سرویس معتبر نیست.");
  return id;
}
export function parseQuizId(value: unknown): string {
  const body = payload(value);
  return validId(body?.quiz_id ?? body?.id);
}
function answerValue(value: unknown): AnswerValue | null {
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  return null;
}
function parseQuestions(value: unknown): QuizQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw: unknown) => {
    const item = record(raw);
    const text = item?.question ?? item?.text ?? item?.question_text;
    const id = answerValue(item?.question_id ?? item?.id);
    const source = item?.options ?? item?.choices;
    const entries = Array.isArray(source) ? source.map((option, index) => [index, option] as const) : Object.entries(record(source) ?? {});
    const options: string[] = [];
    const optionValues: AnswerValue[] = [];
    for (const [key, option] of entries) {
      const entry = record(option);
      const label = typeof option === "string" ? option : entry?.text ?? entry?.label ?? entry?.content;
      options.push(typeof label === "string" ? label : "");
      optionValues.push(answerValue(entry?.option_id ?? entry?.id ?? entry?.value ?? entry?.key) ?? key);
    }
    return { id, text: typeof text === "string" ? text : "", options, optionValues };
  });
}
export function validateWizardQuestions(questions: readonly QuizQuestion[], expected: number): void {
  if (questions.length !== expected || expected <= 0) throw new QuizRequestError("تعداد سوالات دریافتی کامل نیست.");
  const ids = new Set<string>();
  for (const q of questions) {
    if (q.id === null || ids.has(String(q.id)) || !q.text.trim() || q.options.length !== 4 || q.options.some(option => !option.trim()) || q.optionValues.length !== 4 || new Set(q.optionValues.map(String)).size !== 4) {
      throw new QuizRequestError("شناسه یا گزینه‌های یکی از سوالات آزمون معتبر نیست.");
    }
    ids.add(String(q.id));
  }
}
export function buildQuizAnswers(questions: readonly QuizQuestion[], selected: Readonly<Record<string, number>>): QuizAnswer[] {
  validateWizardQuestions(questions, questions.length);
  return questions.map(q => {
    const id = q.id!;
    const index = Object.hasOwn(selected, String(id)) ? selected[String(id)] : undefined;
    const option = typeof index === "number" && Number.isInteger(index) ? q.optionValues[index] : undefined;
    if (option === undefined) throw new QuizRequestError("لطفاً به همه سوالات پاسخ دهید.");
    return { question_id: id, selected_option: option };
  });
}
export function parseQuizProgress(value: unknown): QuizProgress {
  const body = payload(value);
  const rawStatus = body?.status;
  const state = typeof rawStatus === "string" ? rawStatus.toLowerCase() : undefined;
  if (state !== undefined && !["generating", "ready", "failed"].includes(state)) {
    throw new QuizRequestError("وضعیت ساخت آزمون در پاسخ سرویس معتبر نیست.");
  }
  const counts = record(body?.progress) ?? body;
  const rawTotal = counts?.total;
  const rawCompleted = counts?.completed;
  const questions = parseQuestions(body?.questions);
  // Explicit status can arrive without progress counters. For ready, use the
  // actual number of questions instead of falsely showing zero completed.
  const total = rawTotal === undefined && state ? (state === "ready" ? questions.length : 0) : rawTotal;
  const completed = rawCompleted === undefined && state ? (state === "ready" ? total : 0) : rawCompleted;
  if (typeof total !== "number" || typeof completed !== "number" || !Number.isSafeInteger(total) || !Number.isSafeInteger(completed) || total < 0 || completed < 0 || completed > total) {
    throw new QuizRequestError("مقادیر total و completed در پاسخ سرویس آزمون معتبر نیستند.");
  }
  if (state === "failed") {
    const detail = body?.error ?? body?.message;
    return { status: "failed", total, completed, questions, error: typeof detail === "string" && detail.trim() ? detail : "ساخت آزمون ناموفق بود." };
  }
  return { total, completed, questions, ...(state ? { status: state as "generating" | "ready" } : {}) };
}
export function isQuizReady(progress: QuizProgress | undefined): boolean {
  if (!progress || progress.status === "failed" || progress.status === "generating") return false;
  if (progress.status === "ready") return true;
  return progress.total > 0 && progress.completed === progress.total;
}
export function progressPercent(progress: QuizProgress | undefined): number {
  if (!progress) return 0;
  if (isQuizReady(progress)) return 100;
  if (progress.total === 0) return 0;
  return Math.min(99.9, progress.completed / progress.total * 100);
}
// React Query starts the next /run request after the preceding one has settled.
// A successful non-ready response triggers the next request without waiting. Network/API failures retry after a small
// backoff so an unavailable service is not hammered in a tight loop.
export function pollingDelay(progress: QuizProgress | undefined, error: unknown): number | false {
  if (isQuizReady(progress)) return false;
  if (error) return 5000;
  return 0;
}
export function isQuizPollingErrorRecoverable(_error: unknown): boolean {
  return true;
}
async function request(userId: number, path: string, method: "GET" | "POST", fetcher: typeof fetch, signal?: AbortSignal, body?: unknown, allowEmpty = false): Promise<unknown> {
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new QuizRequestError("شناسه کاربر واردشده معتبر نیست.");
  const isQuizRun = method === "POST" && /\/quizzes\/[^/]+\/run$/.test(path);
  // Production requests go through the shared Axios client, which attaches the
  // logged-in user's Bearer token and X-Organization-ID: 1 automatically.
  // The injectable fetcher is retained for isolated contract tests.
  if (fetcher === fetch) {
    const { apiClient } = await import("../../../shared/api/client");
    try {
      const response = await apiClient.request<unknown>({
        url: path,
        method,
        headers: { "X-User-ID": String(userId) },
        ...(body === undefined ? {} : { data: body }),
        ...(signal ? { signal } : {}),
        ...(isQuizRun ? { timeout: 60000 } : {}),
      });
      if (allowEmpty && (response.status === 202 || response.status === 204 || response.data === "")) return undefined;
      if (typeof response.data === "string") {
        try { return JSON.parse(response.data) as unknown; }
        catch { throw new QuizRequestError("پاسخ سرویس آزمون JSON معتبر نیست."); }
      }
      return response.data;
    } catch (error) {
      if (error instanceof QuizRequestError) throw error;
      const response = (error as { response?: { status?: number; data?: unknown } })?.response;
      if (method === "POST" && response?.status === 422 && record(record(response.data)?.error)?.code === "document_not_found") {
        throw new QuizRequestError("نسخه یکی از مستندات در سرویس هوش مصنوعی یافت نشد. پردازش و ثبت نسخه در سرویس RAG را بررسی کنید.", 422);
      }
      if (typeof response?.status === "number") throw new QuizRequestError(`دریافت اطلاعات آزمون ناموفق بود (HTTP ${response.status}).`, response.status);
      throw error;
    }
  }
  const timeout = AbortSignal.timeout(isQuizRun ? 60000 : 15000);
  const result = await fetcher(path, {
    method, credentials: "omit", cache: "no-store", redirect: "error",
    headers: { Accept: "application/json", "X-User-ID": String(userId), "X-Organization-ID": "1", ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!result.ok) {
    if (method === "POST" && result.status === 422) {
      const errorBody: unknown = await result.json().catch(() => undefined);
      if (record(record(errorBody)?.error)?.code === "document_not_found") {
        throw new QuizRequestError("نسخه یکی از مستندات در سرویس هوش مصنوعی یافت نشد. پردازش و ثبت نسخه در سرویس RAG را بررسی کنید.", result.status);
      }
    }
    throw new QuizRequestError(`دریافت اطلاعات آزمون ناموفق بود (HTTP ${result.status}).`, result.status);
  }
  if (allowEmpty) {
    if (method === "GET" && (result.status === 202 || result.status === 204)) return undefined;
    const content = await result.text();
    if (!content.trim()) return undefined;
    try { return JSON.parse(content) as unknown; } catch { throw new QuizRequestError("پاسخ سرویس آزمون JSON معتبر نیست."); }
  }
  try { return await result.json(); } catch { throw new QuizRequestError("پاسخ سرویس آزمون JSON معتبر نیست."); }
}
// API contract: POST /v1/quizzes creates the quiz; POST /v1/quizzes/{id}/run checks generation status.
// Keep contract-specific changes here, not in onboarding or shared API modules.
export async function createQuiz(userId: number, versionIds: readonly string[], fetcher: typeof fetch = fetch): Promise<string> {
  if (!versionIds.length) throw new QuizRequestError("برای ساخت آزمون، مسیر یادگیری باید منبع مستند داشته باشد.");
  return parseQuizId(await request(userId, base, "POST", fetcher, undefined, { title: "آزمون ارزیابی", document_ids: versionIds, question_count: 10, difficulty: "hard" }));
}
export async function getQuiz(userId: number, id: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<QuizProgress> {
  return parseQuizProgress(await request(userId, `${base}/${encodeURIComponent(validId(id))}/run`, "POST", fetcher, signal));
}

// Submit requires an answers dictionary keyed by question ID (confirmed by the API 422 dict_type error).
// Keep the existing option mapping: zero-based indices for string arrays and explicit IDs/keys when provided.
export async function submitQuiz(userId: number, id: string, answers: readonly QuizAnswer[], fetcher: typeof fetch = fetch): Promise<void> {
  if (!answers.length) throw new QuizRequestError("پاسخ‌های آزمون خالی است.");
  const answerDictionary: Record<string, AnswerValue> = Object.fromEntries(
    answers.map(({ question_id, selected_option }) => [String(question_id), selected_option]),
  );
  if (Object.keys(answerDictionary).length !== answers.length) throw new QuizRequestError("شناسه سوالات آزمون تکراری است.");
  await request(userId, `${base}/${encodeURIComponent(validId(id))}/submit`, "POST", fetcher, undefined, { answers: answerDictionary }, true);
}
export function parseQuizResult(value: unknown): QuizResult {
  if (value === undefined) return { status: "pending" };
  const root = payload(value);
  const data = record(root?.result) ?? root;
  const state = String(data?.status ?? root?.status ?? "").toLowerCase();
  if (["failed", "error", "cancelled", "canceled"].includes(state)) throw new QuizRequestError("تصحیح آزمون ناموفق بود.");
  if (["pending", "queued", "processing", "grading", "submitted", "running", "in_progress"].includes(state) || root?.result === null) return { status: "pending" };
  const explicit = data?.percentage ?? data?.score_percentage ?? data?.score_percent ?? data?.percent;
  const correct = data?.correct_count ?? data?.correct_answers ?? data?.correct;
  const total = data?.total_questions ?? data?.total ?? data?.question_count;
  let percent: unknown = explicit;
  if (percent === undefined && typeof correct === "number" && typeof total === "number" && total > 0 && correct >= 0 && correct <= total) percent = correct / total * 100;
  const maxScore = data?.max_score;
  if (percent === undefined && typeof data?.score === "number" && typeof maxScore === "number" && maxScore > 0 && data.score >= 0 && data.score <= maxScore) percent = data.score / maxScore * 100;
  // Bare score is assumed to be a percentage only when no competing scale is present.
  if (percent === undefined && correct === undefined && total === undefined && maxScore === undefined) percent = data?.score;
  if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > 100) throw new QuizRequestError("درصد نتیجه در پاسخ سرویس آزمون معتبر نیست.");
  return { status: "ready", percent };
}
export async function getQuizResult(userId: number, id: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<QuizResult> {
  return parseQuizResult(await request(userId, `${base}/${encodeURIComponent(validId(id))}/result`, "GET", fetcher, signal, undefined, true));
}
export function resultPollingDelay(result: QuizResult | undefined, error: unknown): number | false {
  if (result?.status === "ready") return false;
  if (!error) return 2000;
  if (error instanceof QuizRequestError && (error.status === null || (error.status < 500 && error.status !== 408 && error.status !== 429))) return false;
  return 5000;
}
