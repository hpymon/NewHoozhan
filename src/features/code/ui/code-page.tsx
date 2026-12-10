import { useAuthStore } from "@/features/session/model/auth-store";
import { AlertTriangle, Check, CircleCheck, CodeXml, GitCommitHorizontal, Layers, MessageCircle, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { codeCases, codeReference, copyCodeReference, initialCodeState, selectCodePreset, submitCodeQuestion, toggleCodeEvidence, type CodeScenario, type CodeState } from "../model/code";
import "./code.css";

// Keep the V24 page's local interaction state when navigating between modules.
interface CodeUIState { state: CodeState; setState: (state: CodeState) => void }
const useCodeStore = create<CodeUIState>((set) => ({ state: initialCodeState(), setState: (state) => set({ state }) }));
useAuthStore.subscribe((state, previous) => {
  if (state.session !== previous.session || state.organizationId !== previous.organizationId) useCodeStore.getState().setState(initialCodeState());
});
const scenarios: readonly CodeScenario[] = ["accident", "premium", "claim"];

function ReferenceCopy({ scenario }: { scenario: CodeScenario }) {
  const [fallback, setFallback] = useState(false);
  const [reference, setReference] = useState("");
  async function copy() {
    const text = codeReference(scenario);
    // Browser clipboard access may be denied or unavailable. Never report success on failure.
    const copied = await copyCodeReference(scenario, navigator.clipboard?.writeText?.bind(navigator.clipboard));
    if (copied) { toast.success("رفرنس کد کپی شد."); }
    else { setReference(text); setFallback(true); }
  }
  return <Dialog open={fallback} onOpenChange={setFallback}>
    <DialogTrigger asChild><Button variant="ghost" onClick={(event) => { event.preventDefault(); void copy(); }}>کپی رفرنس</Button></DialogTrigger>
    <DialogContent title="رفرنس کد" description="رفرنس نمونه را انتخاب و به‌صورت دستی کپی کنید.">
      <pre className="code-sample code-copy-reference">{reference}</pre>
      <Button variant="primary" onClick={() => setFallback(false)}>بستن</Button>
    </DialogContent>
  </Dialog>;
}
function TechnicalDetails({ scenario }: { scenario: CodeScenario }) {
  const item = codeCases[scenario];
  return <div id="code-technical-details" className="code-details">
    <div className="code-evidence-grid">
      <section className="card pad"><h3 className="row"><Layers size={19} aria-hidden="true" /> مراحل اجرا</h3><ol className="code-list">{item.flow.map((step, index) => <li className="code-list-row" key={step}><span className="icon-bg code-step-number" aria-hidden="true">{formatNumber(index + 1)}</span><strong>{step}</strong></li>)}</ol></section>
      <section className="card pad"><h3 className="row"><Check size={19} aria-hidden="true" /> اعتبارسنجی‌ها</h3><ul className="code-list">{item.valid.map((validation) => <li className="code-list-row" key={validation}><CircleCheck size={18} aria-hidden="true" /><span>{validation}</span></li>)}</ul></section>
    </div>
    <h3>قطعه کد مرتبط (نمونه)</h3><pre className="code-sample" dir="ltr"><code>{item.code}</code></pre>
  </div>;
}
export function CodePage() {
  const { state, setState } = useCodeStore();
  const item = codeCases[state.scenario];
  const [draft, setDraft] = useState(state.question);
  function select(scenario: CodeScenario) { const next = selectCodePreset(scenario); setState(next); setDraft(next.question); }
  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const next = submitCodeQuestion(state, draft); setState(next); setDraft(next.question);
  }
  return <div className="code-page stack">
    <header className="code-page-head"><div><span className="overline">هوژان / عضو تیم</span><h1>پرسش از سورس کد</h1><p>به‌جای پنل پیچیده تحلیل کد، سؤال بپرس و در صورت نیاز فایل و متد منبع را باز کن.</p></div><span className="pill code-gold">خروجی نمونه</span></header>
    <section className="code-hero"><span className="code-hero-icon"><CodeXml size={27} aria-hidden="true" /></span><div className="code-hero-copy"><h2>کد چه کاری انجام می‌دهد؟</h2><p>پرسش ساده، پاسخ قابل‌فهم، و یک دکمه برای دیدن شواهد فنی.</p></div></section>
    <section className="card pad-lg"><div className="card-head"><div><h2 className="code-section-title"><MessageCircle size={20} aria-hidden="true" /> چه چیزی از کد می‌خواهی بدانی؟</h2><p className="code-section-hint">یکی از نمونه‌ها را انتخاب کن؛ تحلیل واقعی پس از اتصال Git در Agent Studio فعال خواهد شد.</p></div></div>
      <div className="code-chips">{scenarios.map((scenario) => <button type="button" className={`code-chip ${state.scenario === scenario ? "active" : ""}`} aria-pressed={state.scenario === scenario} key={scenario} onClick={() => select(scenario)}>{codeCases[scenario].name}</button>)}</div>
      <form className="code-question-form" onSubmit={analyze}><input aria-label="سؤال از کد" value={draft} onChange={(event) => setDraft(event.target.value)} /><Button variant="primary" type="submit"><Sparkles size={18} aria-hidden="true" /> تحلیل نمونه</Button></form>
    </section>
    {state.noMatch ? <div className="notice code-warning" role="status"><AlertTriangle size={18} aria-hidden="true" /><span>در سه سناریوی نمونه، مورد مرتبط پیدا نشد. یکی از نمونه‌ها را انتخاب کن.</span></div> : <section className="card pad-lg" aria-labelledby="code-answer-title"><div className="card-head"><div><h2 id="code-answer-title" className="code-section-title"><CircleCheck size={20} aria-hidden="true" /> پاسخ کوتاه و قابل فهم</h2><p className="code-section-hint">بر اساس مثال آموزشی؛ مخزن کد متصل نیست.</p></div><span className="pill purple">نمونه توضیح</span></div>
      <p className="code-answer" aria-live="polite">{item.answer}</p><div className="notice code-reference"><GitCommitHorizontal size={18} aria-hidden="true" /><div><strong>ارجاع کد:</strong> <bdi className="code-source-meta" dir="ltr">{codeReference(state.scenario)}</bdi></div></div>
      <div className="code-form-foot"><Button aria-expanded={state.evidence} aria-controls={state.evidence ? "code-technical-details" : undefined} onClick={() => { const next = toggleCodeEvidence(state); setState(next); setDraft(next.question); }}>{state.evidence ? "بستن" : "نمایش"} جزئیات فنی</Button><ReferenceCopy key={state.scenario} scenario={state.scenario} /></div>
      {state.evidence && <TechnicalDetails scenario={state.scenario} />}
    </section>}
  </div>;
}
