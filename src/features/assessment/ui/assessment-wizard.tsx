import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, ArrowRight, Send } from "lucide-react";
import { useRef } from "react";
import { useAuthStore } from "@/features/session/model/auth-store";
import { Button } from "@/shared/ui/button";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { buildQuizAnswers, getQuizResult, QuizRequestError, resultPollingDelay, submitQuiz, type QuizQuestion } from "../api/quiz-api";

interface Attempt {
  index: number;
  selected: Record<string, number>;
  phase: "draft" | "grading" | "uncertain";
}
const emptyAttempt = (): Attempt => ({ index: 0, selected: {}, phase: "draft" });

export function AssessmentWizard({ organizationId, userId, quizId, questions }: {
  organizationId: number; userId: number; quizId: string; questions: readonly QuizQuestion[];
}) {
  const client = useQueryClient();
  const key = ["assessment", organizationId, userId, "attempt", quizId] as const;
  const resultKey = ["assessment", organizationId, userId, "result", quizId] as const;
  const mutationKey = ["assessment", organizationId, userId, "submit", quizId] as const;
  // Same in-memory, user/organization-scoped cache used for quiz creation. Never save answers in browser storage.
  const attemptQuery = useQuery<Attempt>({ queryKey: key, queryFn: async () => emptyAttempt(), initialData: emptyAttempt, enabled: false, staleTime: Infinity, gcTime: Infinity });
  const attempt = attemptQuery.data ?? emptyAttempt();
  const locked = useRef(false);
  const submitting = useIsMutating({ mutationKey }) > 0;
  const update = (next: (current: Attempt) => Attempt) => client.setQueryData<Attempt>(key, previous => next(previous ?? emptyAttempt()));
  const result = useQuery({
    queryKey: resultKey,
    queryFn: ({ signal }) => getQuizResult(userId, quizId, signal),
    enabled: attempt.phase !== "draft" && !submitting,
    retry: false, staleTime: query => query.state.data?.status === "ready" ? Infinity : 0,
    gcTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false,
    refetchInterval: query => attempt.phase !== "draft" ? resultPollingDelay(query.state.data, query.state.error) : false,
    refetchIntervalInBackground: true,
  });
  const mutation = useMutation({
    mutationKey, retry: false,
    mutationFn: async (selected: Record<string, number>) => {
      const before = useAuthStore.getState();
      const sameScope = () => {
        const current = useAuthStore.getState();
        return !!before.session && current.session === before.session && current.session.user.id === userId && current.organizationId === organizationId && organizationId > 0;
      };
      if (!sameScope()) throw new QuizRequestError("کاربر یا سازمان فعال تغییر کرده است.", 403);
      const answers = buildQuizAnswers(questions, selected);
      try {
        await submitQuiz(userId, quizId, answers);
        if (sameScope()) update(current => ({ ...current, phase: "grading" }));
      } catch (error) {
        // A timeout/connection failure may have occurred after the server accepted the POST.
        // Check result instead of automatically sending the same attempt again.
        if (sameScope() && (!(error instanceof QuizRequestError) || error.status === null || error.status >= 500 || [408, 409, 429].includes(error.status))) {
          update(current => ({ ...current, phase: "uncertain" }));
        }
        throw error;
      }
    },
    onSettled: () => { locked.current = false; },
  });
  const index = Math.max(0, Math.min(attempt.index, questions.length - 1));
  const question = questions[index];
  const answered = questions.filter(q => Object.hasOwn(attempt.selected, String(q.id)) && q.optionValues[attempt.selected[String(q.id)] ?? -1] !== undefined).length;
  const selectedIndex = question && Object.hasOwn(attempt.selected, String(question.id)) ? attempt.selected[String(question.id)] : undefined;
  const last = index === questions.length - 1;
  function submit() {
    if (!last || answered !== questions.length || locked.current || client.isMutating({ mutationKey }) > 0 || client.getQueryData<Attempt>(key)?.phase !== "draft") return;
    locked.current = true;
    mutation.mutate({ ...attempt.selected });
  }
  if (result.data?.status === "ready" && !result.error) {
    return <section className="card pad-lg assessment-result" aria-live="polite">
      <h2>نتیجه ارزیابی</h2>
      <div className="assessment-result-score" aria-label={`درصد نمره ${fmt(result.data.percent)}`}>
        <svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="69" className="assessment-score-track"/><circle cx="80" cy="80" r="69" className="assessment-score-fill" pathLength="100" strokeDasharray={`${result.data.percent} 100`} transform="rotate(-90 80 80)"/></svg>
        <div><strong>{fmt(Math.round(result.data.percent * 100) / 100)}٪</strong><span>نمره آزمون</span></div>
      </div>
      <p>تصحیح آزمون به پایان رسید.</p>
    </section>;
  }
  if (submitting || attempt.phase !== "draft") {
    return <section className="card pad-lg assessment-grading" aria-busy={submitting || (!result.error && result.data?.status !== "ready")}>
      <div className="assessment-brand-loader"><img src="/hoozhan-logo.png" alt="نشان هوژان" /></div>
      <h2 role="status">{submitting || !result.error ? "آزمون در حال تصحیح است، منتظر بمانید" : "دریافت نتیجه آزمون"}</h2>
      {(!result.error || result.isFetching || submitting) && <div className="assessment-grading-track" role="progressbar" aria-label="تصحیح آزمون"><span /></div>}
      {attempt.phase === "uncertain" && <p className="mini">وضعیت ثبت پاسخ‌ها قطعی نیست؛ برای جلوگیری از ثبت تکراری، ابتدا نتیجه بررسی می‌شود.</p>}
      {result.error && <div role="alert" className="assessment-error"><AlertCircle size={18}/><span>{result.error instanceof Error ? result.error.message : "دریافت نتیجه ناموفق بود."}</span><Button size="sm" disabled={result.isFetching} onClick={() => { void result.refetch(); }}>تلاش مجدد</Button></div>}
    </section>;
  }
  if (!question) return <section className="card pad-lg"><p>سوالات آزمون موجود نیست.</p></section>;
  return <section className="card pad-lg assessment-wizard">
    <div className="assessment-wizard-meta"><span className="assessment-wizard-step">سؤال {fmt(index + 1)} از {fmt(questions.length)}</span><span className="mini">{fmt(answered)} از {fmt(questions.length)} پاسخ داده شده</span></div>
    <fieldset className="assessment-wizard-fieldset" key={String(question.id)}>
      <legend className="assessment-wizard-question" aria-live="polite">{question.text}</legend>
      <div className="assessment-wizard-options">
        {question.options.map((option, optionIndex) => <label className={`assessment-option${selectedIndex === optionIndex ? " is-selected" : ""}`} key={optionIndex}>
          <input type="radio" name={`assessment-${quizId}-${index}`} checked={selectedIndex === optionIndex} onChange={() => { mutation.reset(); update(current => ({ ...current, selected: { ...current.selected, [String(question.id)]: optionIndex } })); }} />
          <span className="assessment-option-text">{option}</span>
        </label>)}
      </div>
    </fieldset>
    {mutation.error && <div role="alert" className="assessment-error"><AlertCircle size={18}/><span>{mutation.error instanceof Error ? mutation.error.message : "ثبت آزمون ناموفق بود."}</span></div>}
    <div className="assessment-wizard-actions">
      <Button disabled={index === 0} onClick={() => update(current => ({ ...current, index: Math.max(0, index - 1) }))}><ArrowRight size={17} aria-hidden="true" /> قبلی</Button>
      {last ? <Button variant="primary" disabled={answered !== questions.length || submitting} onClick={submit}>ثبت آزمون <Send size={17} aria-hidden="true" /></Button> : <Button variant="primary" disabled={selectedIndex === undefined} onClick={() => update(current => ({ ...current, index: index + 1 }))}>بعدی <ArrowLeft size={17} aria-hidden="true" /></Button>}
    </div>
  </section>;
}
