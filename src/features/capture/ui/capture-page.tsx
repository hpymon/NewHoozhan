import { useAuthStore } from "@/features/session/model/auth-store";
import { workspaceRoleFor } from "@/features/session/model/workspace-role";
import { canAccess } from "@/features/session/model/permissions";
import { roleLabels } from "@/features/session/model/roles";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, CircleHelp, ClipboardList, FileText, MessageCircle, Mic, Send, Sparkles, Upload } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { create } from "zustand";
import { ChatSourceField } from "@/features/chat/ui/chat-source-field";
import { products } from "@/features/knowledge/model/knowledge";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { captureRepository } from "../api/capture-repository";
import { advanceCapture, applyFile, blankCapture, captureQuestions, parseTask, setCaptureValue, skipCapture, taskSample, validateCaptureFile, type CaptureDraft, type CaptureMode } from "../model/capture";
import "./capture.css";

const modes = [
  { id: "chat", title: "گفت‌وگو با هوژان", description: "چند سؤال کوتاه و مرحله‌ای", icon: MessageCircle, tone: "purple" },
  { id: "file", title: "آپلود فایل", description: "صوت، متن، PDF یا تصویر", icon: Upload, tone: "teal" },
  { id: "task", title: "متن تسک / کامنت", description: "از شرح تسک و کامنت‌ها شروع کن", icon: ClipboardList, tone: "gold" },
] as const;
interface ModeProps { draft: CaptureDraft; update: (next: CaptureDraft) => void; busy: boolean }
export function GuidedChat({ draft, update, busy, onSave }: ModeProps & { onSave: () => void }) {
  const question = captureQuestions[draft.index];
  const [answerError, setAnswerError] = useState("");
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => { if (draft.index > 0 && frame.current) frame.current.scrollTop = frame.current.scrollHeight; }, [draft.index]);
  function answer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = advanceCapture(draft, draft.values[draft.index] ?? "");
    if (next === draft) { setAnswerError("پاسخت را وارد کن."); return; }
    setAnswerError(""); update(next);
  }
  return <>
    <div className="card-head"><div><h2 className="row"><MessageCircle size={20} aria-hidden="true" /> گفت‌وگوی هدایت‌شده</h2><p className="mini">فقط سؤال‌های کوتاه؛ تکمیل موارد اختیاری اجباری نیست.</p></div><span className="pill purple">{formatNumber(Math.min(draft.index + 1, 5))} از ۵ سؤال</span></div>
    <div className="chat-frame capture-conversation" ref={frame} aria-live="polite"><div className="capture-messages">{captureQuestions.map((item, index) => index < draft.index && draft.values[index] ? <Fragment key={item.label}><div className="chat-bubble"><strong>{item.title}</strong></div><div className="chat-bubble chat-me">{draft.values[index]}</div></Fragment> : null)}{question ? <div className="chat-bubble"><strong>{question.title}</strong><p className="mini">{question.hint}</p></div> : <div className="chat-bubble"><strong>تمام شد!</strong><p>حالا خلاصه سمت چپ را بررسی و ثبت کن.</p></div>}</div></div>
    {question ? <><form className="chat-form" onSubmit={answer}><input aria-label="پاسخ سؤال" placeholder="پاسخت را همین‌جا بنویس..." value={draft.values[draft.index] ?? ""} maxLength={2000} onChange={(event) => update({ ...draft, values: setCaptureValue(draft.values, draft.index, event.target.value) })} required disabled={busy} /><Button variant="primary" type="submit" disabled={busy}><Send size={17} aria-hidden="true" /> ادامه</Button></form>{answerError && <p className="knowledge-error" role="alert">{answerError}</p>}<div className="row wrap">{draft.index >= 3 && <Button size="sm" disabled={busy} onClick={() => { setAnswerError(""); update(skipCapture(draft)); }}>رد کردن سؤال</Button>}{draft.index > 0 && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setAnswerError(""); update({ ...draft, index: draft.index - 1 }); }}>سؤال قبل</Button>}</div></> : <div className="row wrap"><Button variant="primary" disabled={busy} onClick={onSave}>ثبت تجربه</Button><Button disabled={busy} onClick={() => update({ ...draft, index: 4 })}>ویرایش پاسخ‌ها</Button></div>}
  </>;
}
export function FileMode({ draft, update, busy, note, setNote }: ModeProps & { note: string; setNote: (value: string) => void }) {
  const [error, setError] = useState("");
  return <>
    <div><h2 className="row"><Upload size={20} aria-hidden="true" /> فایل تجربه را اضافه کن</h2><p className="mini">فایل یا متن تجربه را اضافه کن. پردازش خودکار فایل در حال حاضر در دسترس نیست.</p></div>
    <div className="capture-file-zone"><span className="icon-bg purple"><Mic size={24} aria-hidden="true" /></span><h3>صوت، PDF، Word، تصویر یا متن</h3><p className="mini">نیازی نیست همه جزئیات را دوباره بنویسی.</p><input aria-label="انتخاب فایل تجربه" type="file" accept="audio/*,.pdf,.docx,.doc,.txt,.md,image/*" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; const problem = file ? validateCaptureFile(file.name, file.size, file.type) : undefined; setError(problem ?? ""); if (problem) event.target.value = ""; update({ ...draft, attachment: problem ? "" : file?.name ?? "" }); }} /><p className="mini capture-filename">{draft.attachment ? `فایل انتخاب‌شده: ${draft.attachment}` : "هنوز فایلی انتخاب نشده است."}</p></div>
    <label className="knowledge-field">یک توضیح کوتاه (اختیاری)<textarea rows={3} maxLength={2000} placeholder="مثلاً توضیحات جلسه بررسی خطای سرویس" value={note} disabled={busy} onChange={(event) => setNote(event.target.value)} /></label>
    <div className="row"><Button variant="primary" disabled={busy} onClick={() => { try { update({ ...draft, values: applyFile(draft.values, draft.attachment, note) }); setError(""); toast.success("اطلاعات فایل به خلاصه نمایشی اضافه شد."); } catch (problem) { setError(problem instanceof Error ? problem.message : "افزودن اطلاعات ناموفق بود."); } }}>افزودن اطلاعات به خلاصه</Button></div>
    {error && <p className="knowledge-error" role="alert">{error}</p>}
    <div className="notice capture-warning"><AlertTriangle size={17} aria-hidden="true" /><span>در این نمونه فایل به سرور ارسال نمی‌شود و فایل صوتی تبدیل به متن نمی‌شود. نتیجه واقعی فقط بعد از اتصال Backend و AI خواهد بود.</span></div>
  </>;
}
function TaskMode({ draft, update, busy, text, setText, issue, setIssue }: ModeProps & { text: string; setText: (value: string) => void; issue: string; setIssue: (value: string) => void }) {
  const [error, setError] = useState("");
  function parse() {
    if (!text.trim()) { setError("متن تسک را وارد کن."); return; }
    const values = parseTask(text, issue);
    values[3] = draft.values[3];
    update({ ...draft, values }); setError(""); toast.success("خلاصه اولیه از متن تسک آماده شد.");
  }
  return <>
    <div><h2 className="row"><ClipboardList size={20} aria-hidden="true" /> متن تسک و کامنت‌ها</h2><p className="mini">متن Jira را کپی کن؛ مرحله استخراج واقعی از Jira بعد از اتصال Agent فعال می‌شود.</p></div>
    <label className="knowledge-field">شناسه تسک<input placeholder="RITS-5401" value={issue} maxLength={2000} disabled={busy} onChange={(event) => setIssue(event.target.value)} /></label>
    <label className="knowledge-field">شرح تسک و کامنت‌ها<textarea className="capture-task-text" rows={8} maxLength={60000} placeholder="شرح مشکل، اقدام انجام‌شده، نتیجه و کامنت‌ها را وارد کن..." value={text} disabled={busy} onChange={(event) => setText(event.target.value)} /></label>
    <div className="row wrap"><Button variant="primary" disabled={busy} onClick={parse}><Sparkles size={17} aria-hidden="true" /> ساخت خلاصه از متن</Button><Button disabled={busy} onClick={() => { setText(taskSample); setIssue("RITS-5401"); update({ ...draft, values: setCaptureValue(draft.values, 4, "RITS-5401") }); setError(""); }}>قرار دادن نمونه</Button></div>{error && <p className="knowledge-error" role="alert">{error}</p>}
    <div className="notice"><CircleHelp size={17} aria-hidden="true" /><span>در نمونه فعلی، متن به‌صورت ساده برای ساخت خلاصه استفاده می‌شود؛ تشخیص هوشمند واقعی مسئله و راه‌حل در Backend پیاده‌سازی خواهد شد.</span></div>
  </>;
}
// Like V24's in-memory UI state, keep an unfinished draft while navigating pages.
interface CaptureUIState {
  draft: CaptureDraft; fileNote: string; taskText: string; issue: string; resetKey: number;
  setDraft: (next: CaptureDraft | ((current: CaptureDraft) => CaptureDraft)) => void;
  setFileNote: (value: string) => void; setTaskText: (value: string) => void; setIssue: (value: string) => void; resetDraft: () => void;
}
const useCaptureStore = create<CaptureUIState>((set) => ({
  draft: blankCapture(), fileNote: "", taskText: "", issue: "", resetKey: 0,
  setDraft: (next) => set((state) => ({ draft: typeof next === "function" ? next(state.draft) : next })),
  setFileNote: (fileNote) => set({ fileNote }), setTaskText: (taskText) => set({ taskText }), setIssue: (issue) => set({ issue }),
  resetDraft: () => set((state) => ({ draft: { ...blankCapture(), product: state.draft.product }, fileNote: "", taskText: "", issue: "", resetKey: state.resetKey + 1 })),
}));
// Do not carry an unfinished draft into another authenticated workspace.
useAuthStore.subscribe((state, previous) => {
  if (state.session !== previous.session || state.organizationId !== previous.organizationId) useCaptureStore.getState().resetDraft();
});
export function CapturePage() {
  const { draft, fileNote, taskText, issue, resetKey, setDraft, setFileNote, setTaskText, setIssue, resetDraft } = useCaptureStore();
  const navigate = useNavigate();
  const role = useAuthStore((state) => workspaceRoleFor(state.session, state.organizationId));
  const client = useQueryClient();
  const save = useMutation({ mutationFn: (input: CaptureDraft) => captureRepository.save(input), onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ["knowledge"] }), client.invalidateQueries({ queryKey: ["dashboard"] })]); resetDraft(); toast.success("تجربه ثبت شد و برای بررسی مدیر ارسال شد."); if (canAccess(role, "docs")) navigate("/docs"); } });
  function submit() { if (!save.isPending) save.mutate(draft); }
  function changeMode(mode: CaptureMode) { if (mode === "task" && draft.mode !== "task" && !issue) setIssue(draft.values[4]); setDraft({ ...draft, mode }); }
  function reset() { resetDraft(); save.reset(); }
  return <div className="capture-page">
    <header className="capture-heading"><div><span className="overline">هوژان / {role ? roleLabels[role] : "فضای کاری"}</span><h1>اشتراک تجربه</h1><p className="mini">از کاربر نمی‌خواهیم هر بار یک فرم طولانی پر کند؛ تجربه از گفت‌وگو، فایل یا متن تسک جمع‌آوری می‌شود.</p></div><span className="pill purple">دستیار جمع‌آوری تجربه</span></header>
    <section className="capture-hero"><div className="capture-hero-copy"><span className="capture-hero-icon"><MessageCircle size={27} aria-hidden="true" /></span><div className="capture-hero-text"><h2>تجربه را بگو؛ هوژان مرتبش می‌کند.</h2><p>سؤال‌های ضروری را می‌پرسیم، اطلاعات مسئله و راه‌حل را جدا می‌کنیم و در پایان یک خلاصه برای ثبت می‌سازیم.</p></div></div><span className="pill capture-hero-pill"><Sparkles size={15} aria-hidden="true" /> کمترین ورود دستی</span></section>
    <section className="capture-modes" aria-label="روش ثبت تجربه">{modes.map(({ id, title, description, icon: Icon, tone }) => <button key={id} type="button" className={`capture-mode ${draft.mode === id ? "active" : ""}`} aria-pressed={draft.mode === id} disabled={save.isPending} onClick={() => changeMode(id)}><span className={`icon-bg ${tone}`}><Icon size={24} aria-hidden="true" /></span><span><strong>{title}</strong><small>{description}</small></span></button>)}</section>
    <div className="capture-columns"><section className="card capture-panel" key={`${draft.mode}-${resetKey}`}>{draft.mode === "chat" ? <GuidedChat draft={draft} update={setDraft} busy={save.isPending} onSave={submit} /> : draft.mode === "file" ? <FileMode draft={draft} update={setDraft} busy={save.isPending} note={fileNote} setNote={setFileNote} /> : <TaskMode draft={draft} update={setDraft} busy={save.isPending} text={taskText} setText={setTaskText} issue={issue} setIssue={setIssue} />}</section>
      <div className="stack"><section className="card capture-panel capture-summary"><div><h2 className="row"><FileText size={20} aria-hidden="true" /> خلاصه دانش در حال آماده‌سازی</h2><p className="mini">قبل از ذخیره، ببین چه چیزهایی ثبت شده‌اند.</p></div><ChatSourceField label="پیوست اسناد مرتبط (اختیاری)" value={draft.sources} onChange={(sources) => setDraft((current) => ({ ...current, sources }))} />
        <div className="capture-fields">{captureQuestions.map((item, index) => <label key={item.label} className="knowledge-field">{item.label}{index === 0 || index === 2 ? " *" : ""}<textarea rows={2} maxLength={2000} required={index === 0 || index === 2} value={draft.values[index] ?? ""} placeholder={index === 2 ? "راه‌حل را قبل از ثبت کامل کن" : "در صورت نیاز ویرایش کن"} disabled={save.isPending} onChange={(event) => setDraft({ ...draft, values: setCaptureValue(draft.values, index, event.target.value) })} /></label>)}</div>
        <div className="capture-context"><label className="knowledge-field">محصول<select value={draft.product} disabled={save.isPending} onChange={(event) => setDraft({ ...draft, product: event.target.value })}>{products.map((product) => <option key={product}>{product}</option>)}</select></label></div>
        {save.error && <p className="knowledge-error" role="alert">{save.error.message}</p>}<div className="row wrap"><Button variant="primary" disabled={save.isPending} onClick={submit}><Check size={17} aria-hidden="true" /> ثبت تجربه</Button><Button disabled={save.isPending} onClick={reset}>شروع دوباره</Button></div>
      </section><div className="notice capture-note"><CircleHelp size={17} aria-hidden="true" /><span>ثبت تجربه، یک سند جدید در وضعیت <strong>«در انتظار بررسی مدیر»</strong> ایجاد می‌کند. در نسخه واقعی، تبدیل صوت و خواندن فایل با سرویس AI انجام می‌شود.</span></div></div></div>
  </div>;
}
