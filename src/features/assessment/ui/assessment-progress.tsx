import { AlertCircle, ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/shared/ui/button";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { isQuizPollingErrorRecoverable, isQuizReady, progressPercent, type QuizProgress } from "../api/quiz-api";
import { displayedProgressPercent, interpolateProgress, progressAnimationDuration } from "../model/progress-animation";
import "./assessment.css";

function useAnimatedPercent(target: number): number {
  // Reopening a completed quiz should not replay its animation.
  const [shown, setShown] = useState(target);
  const latest = useRef(target);
  useEffect(() => {
    const from = latest.current;
    if (from === target) return;
    if (target < from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      latest.current = target;
      setShown(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const duration = progressAnimationDuration(from, target);
    function tick(now: number) {
      const next = interpolateProgress(from, target, now - start, duration);
      latest.current = next;
      setShown(next);
      if (next !== target) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return Math.min(target, shown);
}

export function AssessmentProgress({ progress, error, polling, onStart }: {
  progress: QuizProgress | undefined; error: unknown; polling: boolean; onStart?: () => void;
}) {
  const animatedPercent = useAnimatedPercent(progressPercent(progress));
  const percent = displayedProgressPercent(animatedPercent);
  const retryingAutomatically = polling && Boolean(error) && isQuizPollingErrorRecoverable(error);
  const failure = polling ? null : error;
  const ready = isQuizReady(progress) && percent === 100;
  return <div className="assessment-progress" dir="rtl">
    <div className="assessment-progress-heading">
      <span className={`assessment-progress-icon${ready ? " ready" : ""}`}>
        <img src="/assessment-creation.webp" alt="" className="assessment-creation-art" />
      </span>
      <strong aria-live="polite">{ready ? "آزمون آماده است" : "در حال ایجاد آزمون"}</strong>
      <b className="assessment-percent">{fmt(percent)}٪</b>
    </div>
    <div className={`assessment-track${!ready && (!failure || retryingAutomatically) ? " is-generating" : ""}`} role="progressbar" aria-label="پیشرفت ایجاد آزمون" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${animatedPercent}%` }} /></div>
    {progress && <div className="assessment-caption">{fmt(progress.completed)} از {fmt(progress.total)} تکمیل شده</div>}
    {retryingAutomatically && <div role="status" className="assessment-caption">درخواست بررسی وضعیت موقتاً ناموفق بود؛ تلاش خودکار ادامه دارد.</div>}
    {Boolean(failure) && !retryingAutomatically && <div role="alert" className="assessment-error"><AlertCircle size={18} aria-hidden="true" /><span>{failure instanceof Error ? failure.message : "ارتباط با سرویس آزمون ناموفق بود."}</span></div>}
    {ready && onStart && <div className="assessment-actions"><Button variant="primary" onClick={onStart}>مشاهده آزمون <ArrowLeft size={17} aria-hidden="true" /></Button></div>}
  </div>;
}
