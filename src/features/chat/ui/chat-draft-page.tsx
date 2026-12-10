import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bot, FileText, MessageCircle, Send, ShieldCheck, Sparkles, Star } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { MAX_QUESTION_LENGTH } from "@/features/dashboard/model/dashboard";
import { suggestedQuestions } from "@/features/dashboard/model/demo-data";
import { products, statusLabels } from "@/features/knowledge/model/knowledge";
import type { SelectedSource } from "@/features/knowledge/ui/source-picker";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { CHAT_QUERY_KEY, chatRepository } from "../api/chat-repository";
import { defaultScope, feedbackReasons, type ChatEntry, type ChatFeedback, type ChatMatch, type ChatScope } from "../model/chat";
import { ChatSourceField } from "./chat-source-field";
import { TeamQuestionForm } from "@/features/bridge/ui/team-question-form";
import "./chat.css";

async function refreshConversation(client: QueryClient) {
  await Promise.all([client.invalidateQueries({ queryKey: CHAT_QUERY_KEY }), client.invalidateQueries({ queryKey: ["dashboard"] })]);
}
function Failure({ error }: { error: Error | null }) {
  return error ? <p className="knowledge-error" role="alert">{error.message}</p> : null;
}
function SourceVersion({ match }: { match: ChatMatch }) {
  const query = useQuery({ queryKey: ["chat", "citation", match.docId, match.version], queryFn: () => chatRepository.source(match.docId, match.version), staleTime: 0 });
  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  if (!query.data) return <p>نسخه مورد نظر در داده‌های فعلی موجود نیست.</p>;
  const { document, version } = query.data;
  return <div className="stack"><div className="row wrap"><span className={`knowledge-status status-${version.status}`}>{statusLabels[version.status]}</span><span className="pill"><bdi>v{version.v}</bdi></span><span className="pill teal">{document.product}</span></div><p className="mini">{version.date} · {document.uploader}</p>{version.filename && <div className="notice"><FileText size={17} aria-hidden="true" /><span>نام فایل: {version.filename} (فایل اصلی ذخیره نشده است)</span></div>}<div><h3>محتوای ثبت‌شده نسخه</h3><div className="doc-body">{version.content || "متن قابل مطالعه یا جست‌وجو برای این نسخه ثبت نشده است."}</div></div><div><h3>یادداشت تغییرات</h3><p>{version.note || "—"}</p></div>{version.reviewNote && <div className="notice">{version.reviewNote}</div>}</div>;
}
function Citation({ match, primary }: { match: ChatMatch; primary: boolean }) {
  return <Dialog><DialogTrigger asChild><button type="button" className="chat-cite-card"><FileText size={19} aria-hidden="true" /><span className="grow"><strong>{primary ? "منبع:" : "منبع مرتبط دیگر:"} {match.title}</strong><small className="mini">نسخه <bdi>{match.version}</bdi>{primary && " · مرجع همین پاسخ"}</small></span><ArrowLeft size={17} aria-hidden="true" /></button></DialogTrigger><DialogContent title={match.title} description={`نسخه ${match.version} · مرجع پاسخ`}><SourceVersion match={match} /></DialogContent></Dialog>;
}
function Feedback({ entry, saved }: { entry: ChatEntry; saved?: ChatFeedback | undefined }) {
  const client = useQueryClient();
  const [stars, setStars] = useState(0);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const mutation = useMutation({ mutationFn: () => chatRepository.rate(entry.id, stars, reason, note), onSuccess: async () => { await refreshConversation(client); toast.success("بازخورد ثبت شد."); } });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }
  return <section className="chat-feedback"><div className="chat-feedback-head"><strong className="row"><Star size={18} aria-hidden="true" /> این پاسخ چقدر کمک کرد؟</strong><span className={`pill ${saved ? "teal" : ""}`}>{saved ? "بازخورد ثبت شد" : "بازخورد اختیاری"}</span></div>{saved ? <div className="row wrap mt-2"><span className="pill chat-gold">{formatNumber(saved.stars)} از ۵ ستاره</span><span className="pill teal">{saved.reason}</span><span className="mini">{saved.note}</span></div> : <><fieldset className="chat-rating-stars" aria-label="امتیاز پاسخ">{[1, 2, 3, 4, 5].map((number) => <button key={number} type="button" aria-label={`${number} ستاره`} aria-pressed={stars === number} disabled={mutation.isPending} className={stars >= number ? "selected" : ""} onClick={() => { setStars(number); mutation.reset(); }}>★</button>)}</fieldset>{stars > 0 && <form className="stack mt-2" onSubmit={submit}><label className="knowledge-field">دلیل امتیاز<select value={reason} disabled={mutation.isPending} onChange={(event) => { setReason(event.target.value); mutation.reset(); }}><option value="">یک دلیل انتخاب کن...</option>{feedbackReasons.map((value) => <option key={value}>{value}</option>)}</select></label>{stars <= 3 && <div className="notice chat-purple"><Sparkles size={16} aria-hidden="true" /><span>هوژان می‌پرسد: برای بهتر شدن این پاسخ دقیقاً چه چیزی کم بود؟</span></div>}<label className="knowledge-field">توضیح تکمیلی (اختیاری)<textarea rows={2} disabled={mutation.isPending} placeholder="مثلاً تاریخ نسخه جدیدتر است یا یک مرحله توضیح داده نشده..." value={note} onChange={(event) => setNote(event.target.value)} /></label><Failure error={mutation.error} /><div><Button variant="primary" type="submit" disabled={mutation.isPending}>ثبت بازخورد</Button></div></form>}</>}</section>;
}
function Escalate({ entry }: { entry: ChatEntry }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button size="sm">ارجاع سؤال به تیم مرتبط</Button></DialogTrigger><DialogContent title="ارجاع سؤال به تیم" description="پرسش و زمینه لازم برای پاسخ را بنویس."><TeamQuestionForm prefill={entry.question} onDone={() => { setOpen(false); navigate("/team-qa"); }} onCancel={() => setOpen(false)} /></DialogContent></Dialog>;
}
function ConversationEntry({ entry, saved }: { entry: ChatEntry; saved?: ChatFeedback | undefined }) {
  return <article className="chat-entry"><div className="chat-bubble chat-me"><p>{entry.question}</p></div><div className="chat-bubble"><div className="chat-answer-head row wrap"><Bot size={19} aria-hidden="true" /><strong>دستیار هوژان</strong><span className={`pill ${entry.matches.length ? "purple" : "chat-gold"}`}>{entry.matches.length ? "متن بازیابی‌شده" : "منبع کافی نیست"}</span></div><p>{entry.answer}</p>{entry.matches.map((match, index) => <Citation key={`${match.docId}:${match.version}`} match={match} primary={index === 0} />)}{!entry.matches.length && <div className="mt-2"><Escalate entry={entry} /></div>}</div><Feedback entry={entry} saved={saved} /></article>;
}
function ClearConversation() {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const mutation = useMutation({ mutationFn: () => chatRepository.clear(), onSuccess: async () => { await refreshConversation(client); setOpen(false); toast.success("گفت‌وگو پاک شد."); } });
  return <Dialog open={open} onOpenChange={(value) => { if (!mutation.isPending) { setOpen(value); mutation.reset(); } }}><DialogTrigger asChild><Button size="sm">پاک کردن گفت‌وگو</Button></DialogTrigger><DialogContent title="پاک کردن گفت‌وگو" description="تمام سؤال‌ها و پاسخ‌های نمایشی پاک شوند؟ بازخوردهای ثبت‌شده برای گزارش باقی می‌مانند."><div className="stack"><Failure error={mutation.error} /><div className="row wrap"><Button className="chat-danger" disabled={mutation.isPending} onClick={() => mutation.mutate()}>پاک کردن گفت‌وگو</Button><Button disabled={mutation.isPending} onClick={() => setOpen(false)}>انصراف</Button></div></div></DialogContent></Dialog>;
}
// Keep the existing lazy route entry; the previously draft-only page is now the V24 local conversation.
export function ChatDraftPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: CHAT_QUERY_KEY, queryFn: () => chatRepository.read() });
  const [product, setProduct] = useState(defaultScope.product);
  const [sources, setSources] = useState<SelectedSource[]>([]);
  const [question, setQuestion] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const conversation = query.data;
  const entryCount = conversation?.entries.length ?? 0;
  useEffect(() => { if (entryCount && threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight; }, [entryCount]);
  const ask = useMutation({ mutationFn: ({ text, scope }: { text: string; scope: ChatScope }) => chatRepository.ask(text, scope), onSuccess: async () => { setQuestion(""); await refreshConversation(client); inputRef.current?.focus(); } });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!ask.isPending) ask.mutate({ text: question, scope: { product, sources } }); }
  function suggest(value: string) { setQuestion(value); ask.reset(); inputRef.current?.focus(); }
  return <div className="chat-page"><header className="chat-heading"><div><h1>از هوژان بپرس</h1><p className="muted">سؤال را به زبان خودت بپرس؛ سپس منبع و نسخه‌ای که پاسخ بر اساس آن تولید شده را ببین.</p></div><span className="pill teal">منابع منتشرشده</span></header><div className="chat-columns"><section className="card chat-panel"><div className="card-head chat-card-head"><div><h2 className="row"><MessageCircle size={20} aria-hidden="true" /> گفت‌وگو با هوژان</h2><p className="mini">پاسخ را همراه با متن و نسخه منبع بررسی کن.</p></div><ClearConversation /></div><div className="knowledge-form-grid"><label className="knowledge-field knowledge-full">محدوده محصول<select value={product} onChange={(event) => setProduct(event.target.value)}><option value="all">همه محصولات</option>{products.map((value) => <option key={value}>{value}</option>)}</select></label></div><ChatSourceField label="محدوده اسناد (اختیاری)" value={sources} onChange={setSources} /><div className="chat-frame" ref={threadRef} role="log" aria-label="گفت‌وگو">{query.isPending ? <LoadingState /> : query.isError || !conversation ? <ErrorState onRetry={() => { void query.refetch(); }} /> : conversation.entries.length ? conversation.entries.map((entry) => <ConversationEntry key={entry.id} entry={entry} saved={conversation.feedback.find((item) => item.answerId === entry.id)} />) : <div className="chat-empty"><MessageCircle size={40} aria-hidden="true" /><strong>گفت‌وگو را از یک سؤال شروع کن</strong><p>جست‌وجوی محلی در متن نسخه‌های منتشرشده انجام می‌شود و نتیجه با نسخه منبع نمایش داده می‌شود.</p></div>}</div><form className="chat-form" noValidate onSubmit={submit}><input ref={inputRef} aria-label="سؤال" name="question" value={question} disabled={ask.isPending} onChange={(event) => { setQuestion(event.target.value); ask.reset(); }} aria-invalid={Boolean(ask.error)} maxLength={MAX_QUESTION_LENGTH} placeholder="مثلاً در ثبت حادثه چه اعتبارسنجی‌هایی داریم؟" autoComplete="off" /><Button variant="primary" type="submit" disabled={ask.isPending || query.isError || query.isPending}><Send size={17} aria-hidden="true" /> ارسال سؤال</Button></form><Failure error={ask.error} /></section><div className="stack chat-side"><section className="card pad"><div className="card-head"><div><h2 className="row"><Sparkles size={19} aria-hidden="true" /> پیشنهاد سؤال</h2><p className="mini">برای شروع سریع‌تر یکی را انتخاب کن.</p></div></div><div className="chat-suggestions">{suggestedQuestions.map((value) => <button type="button" className="chat-question-card" key={value} disabled={ask.isPending} onClick={() => suggest(value)}>{value}<ArrowLeft size={16} aria-hidden="true" /></button>)}</div></section><section className="card pad"><div className="card-head"><h2 className="row"><ShieldCheck size={19} aria-hidden="true" /> پاسخ قابل اعتماد یعنی چه؟</h2></div><div className="chat-trust"><div className="row"><ShieldCheck size={17} aria-hidden="true" /><span>استناد به سند <b>منتشرشده</b></span></div><div className="row"><FileText size={17} aria-hidden="true" /><span>نمایش شماره نسخه و لینک سند</span></div><div className="row"><Star size={17} aria-hidden="true" /><span>امتیاز و دلیل قابل ثبت توسط کاربر</span></div></div></section></div></div></div>;
}
