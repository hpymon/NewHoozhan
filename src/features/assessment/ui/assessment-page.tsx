import { AlertCircle, ClipboardCheck, LoaderCircle } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/shared/ui/button";
import { useActiveQuiz, useAssessmentScope, useQuizStatus } from "../model/use-assessment";
import { isQuizReady, validateWizardQuestions } from "../api/quiz-api";
import { AssessmentWizard } from "./assessment-wizard";
import "./assessment.css";

export function AssessmentPage() {
  const { organizationId, userId } = useAssessmentScope();
  const active = useActiveQuiz(organizationId, userId);
  const status = useQuizStatus(organizationId, userId, active.data?.id, !!active.data);
  const ready = isQuizReady(status.data) && !status.error;
  let questionError: string | undefined;
  if (ready && status.data) {
    try { validateWizardQuestions(status.data.questions, status.data.total); }
    catch (error) { questionError = error instanceof Error ? error.message : "اطلاعات سوالات معتبر نیست."; }
  }
  return <div className="assessment-page stack" dir="rtl">
    <header className="row wrap"><ClipboardCheck size={25} aria-hidden="true" /><h1>ارزیابی</h1></header>
    {!active.data ? <section className="card pad-lg stack"><h2>هنوز آزمونی آماده نشده است.</h2><p>پس از تکمیل مسیر یادگیری، از دکمه ارزیابی برای ایجاد آزمون استفاده کنید.</p><div><Link className="btn primary" to="/onboard">مسیر یادگیری من</Link></div></section> :
      ready && status.data && !questionError ? <AssessmentWizard key={`${organizationId}:${userId}:${active.data.id}`} organizationId={organizationId} userId={userId} quizId={active.data.id} questions={status.data.questions} /> :
      <section className="card pad-lg stack">
        {status.error || questionError ? <div role="alert" className="assessment-error"><AlertCircle size={18}/><span>{questionError ?? (status.error instanceof Error ? status.error.message : "دریافت آزمون ناموفق بود.")}</span><Button size="sm" disabled={status.isFetching} onClick={() => { void status.refetch(); }}>تلاش مجدد</Button></div> : <div className="row" role="status"><LoaderCircle size={20} className="assessment-spin" aria-hidden="true" /> آزمون هنوز در حال ایجاد است.</div>}
      </section>}
  </div>;
}
