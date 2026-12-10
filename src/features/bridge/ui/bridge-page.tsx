import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleHelp, Clock3, MessageCircle, Plus, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CHAT_QUERY_KEY, chatRepository } from "@/features/chat/api/chat-repository";
import type { TeamQuestion } from "@/features/chat/model/chat";
import { ChatSourceField } from "@/features/chat/ui/chat-source-field";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { statusLabels } from "@/features/knowledge/model/knowledge";
import { CATALOG_SNAPSHOT_KEY, SourceReferenceLinks } from "@/features/knowledge/ui/source-reference-links";
import type { SelectedSource } from "@/features/knowledge/ui/source-picker";
import { demoTeamPeople, teamPerson } from "@/features/session/model/demo-people";
import type { Person } from "@/features/session/model/roles";
import { useSessionStore } from "@/features/session/model/session-store";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { bridgeFilters, bridgeView, canAnswerQuestion, isQuestionSender, questionLabels, type BridgeFilter } from "../model/bridge";
import { TeamQuestionForm } from "./team-question-form";
import "./bridge.css";

async function refreshBridge(client: QueryClient) {
  await Promise.all([client.invalidateQueries({ queryKey: CHAT_QUERY_KEY }), client.invalidateQueries({ queryKey: ["dashboard"] }), client.invalidateQueries({ queryKey: ["knowledge"] })]);
}
function Stat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number; tone: string }) {
  return <div className="card bridge-stat"><div><strong>{formatNumber(value)}</strong><p>{label}</p></div><span className={`icon-bg bridge-${tone}`}><Icon size={25} aria-hidden="true" /></span></div>;
}
function NewQuestion({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="primary"><Plus size={19} aria-hidden="true" /> پرسش جدید</Button></DialogTrigger><DialogContent title="تعامل درون سازمانی" description="پرسش را برای تیم مرتبط ثبت کن."><TeamQuestionForm onDone={() => { setOpen(false); onDone(); }} onCancel={() => setOpen(false)} /></DialogContent></Dialog>;
}
function AnswerForm({ item, person, onDone }: { item: TeamQuestion; person: Person; onDone: () => void }) {
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<SelectedSource[]>([]);
  const client = useQueryClient();
  const mutation = useMutation({ mutationFn: () => chatRepository.answerTeamQuestion(item.id, person.id, answer, sources), onSuccess: async () => { await refreshBridge(client); toast.success("پاسخ ثبت شد."); onDone(); } });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }
  return <form className="knowledge-form" onSubmit={submit} noValidate><div className="doc-body">{item.question}</div><label className="knowledge-field">پاسخ<textarea required maxLength={6000} rows={5} value={answer} onChange={(event) => setAnswer(event.target.value)} /></label><ChatSourceField label="پیوست پاسخ (اختیاری)" value={sources} onChange={setSources} />{mutation.error && <p className="knowledge-error" role="alert">{mutation.error.message}</p>}<div className="knowledge-form-actions"><Button variant="primary" type="submit" disabled={mutation.isPending}>ثبت پاسخ</Button><Button disabled={mutation.isPending} onClick={onDone}>انصراف</Button></div></form>;
}
function AnswerDialog({ item, person }: { item: TeamQuestion; person: Person }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="primary" size="sm">ثبت پاسخ</Button></DialogTrigger><DialogContent title={`پاسخ به سؤال تیم ${item.from}`} description="پاسخ را برای تیم فرستنده ثبت کن."><AnswerForm item={item} person={person} onDone={() => setOpen(false)} /></DialogContent></Dialog>;
}
function QuestionCard({ item, person }: { item: TeamQuestion; person: Person }) {
  const client = useQueryClient();
  const catalog = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list(), enabled: Boolean(item.docId) });
  const responder = teamPerson(item.answeredByPersonId ?? "");
  const version = catalog.data?.find((doc) => doc.id === item.docId)?.versions.at(-1);
  const close = useMutation({ mutationFn: () => chatRepository.closeTeamQuestion(item.id, person.id), onSuccess: async () => { await refreshBridge(client); toast.success("پرسش بسته شد."); } });
  const publish = useMutation({ mutationFn: () => chatRepository.publishTeamQuestion(item.id, person.id), onSuccess: async () => { await refreshBridge(client); toast.success("سند جدید در انتظار بررسی مدیر ثبت شد."); } });
  return <article className="bridge-question"><div className="card-head bridge-question-head"><div className="row wrap"><span className={`pill bridge-status-${item.status}`}>{questionLabels[item.status]}</span><span className="pill purple">{item.to === person.team ? "دریافتی" : "ارسالی"} · از {item.from} به {item.to}</span><span className="pill teal">{item.product}</span></div><span className="mini">{item.date}</span></div><h3>{item.question}</h3><p className="mini">فرستنده: {teamPerson(item.fromPersonId ?? "")?.name ?? `تیم ${item.from}`} · مقصد: تیم {item.to}</p><SourceReferenceLinks sources={item.questionSources} />{item.answer && <><div className="doc-body bridge-answer"><strong>پاسخ {responder ? `${responder.name} · تیم ${item.to}` : `تیم ${item.to}`}:</strong>{"\n"}{item.answer}</div><SourceReferenceLinks sources={item.answerSources ?? []} /></>}
    <div className="row wrap bridge-actions">
      {canAnswerQuestion(item, person) && <AnswerDialog item={item} person={person} />}
      {item.status === "answered" && isQuestionSender(item, person) && <Button size="sm" disabled={close.isPending || publish.isPending} onClick={() => close.mutate()}>تأیید و بستن</Button>}
      {item.answer && isQuestionSender(item, person) && !item.docId && <Button variant="primary" size="sm" disabled={close.isPending || publish.isPending} onClick={() => publish.mutate()}>تبدیل به سند دانش</Button>}
      {item.docId && <span className={`knowledge-status ${version ? `status-${version.status}` : ""}`}>{version ? statusLabels[version.status] : catalog.isPending ? "در حال دریافت وضعیت سند…" : "وضعیت سند در دسترس نیست"}</span>}
    </div>{(close.error || publish.error) && <p className="knowledge-error" role="alert">{(close.error ?? publish.error)?.message}</p>}
  </article>;
}
export function BridgePage() {
  const team = useSessionStore((state) => state.teamContext);
  const personId = useSessionStore((state) => state.teamPersonId);
  const setPerson = useSessionStore((state) => state.setTeamPerson);
  const person = teamPerson(personId);
  const [filter, setFilter] = useState<BridgeFilter>("all");
  const query = useQuery({ queryKey: CHAT_QUERY_KEY, queryFn: () => chatRepository.read() });
  if (query.isPending) return <LoadingState />;
  if (query.isError || !person) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  const { counts, shown } = bridgeView(query.data.teamQuestions, team, filter);
  return <div className="bridge-page">
    <header className="bridge-heading"><div><h1>تعامل درون سازمانی</h1><p className="muted">سؤال‌هایی که در دانش منتشرشده پاسخ کافی ندارند به تیم مرتبط ارجاع بده؛ پاسخ مفید می‌تواند به دانش سازمانی تبدیل شود.</p></div><NewQuestion onDone={() => setFilter("all")} /></header>
    <section className="card bridge-team"><div><h3>صندوق آزمایشی · {person.name} · تیم {team}</h3><p className="mini">انتخاب کاربر نمونه فقط صندوق آزمایشی را تغییر می‌دهد، نه حساب و نقش ورود را.</p></div><label className="knowledge-field bridge-select">کاربر نمایشی<select value={personId} onChange={(event) => { setPerson(event.target.value); setFilter("all"); }}>{demoTeamPeople.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.team}</option>)}</select></label></section>
    <section className="bridge-stats" aria-label="خلاصه پرسش‌ها"><Stat icon={Clock3} label="در انتظار پاسخ" value={counts.open} tone="gold" /><Stat icon={MessageCircle} label="پاسخ داده شده" value={counts.answered} tone="blue" /><Stat icon={CheckCircle2} label="بسته شده" value={counts.closed} tone="teal" /></section>
    <section className="card bridge-inbox"><div><h2>صندوق پرسش‌های تعامل درون سازمانی</h2><p className="mini">فقط پرسش‌های ارسال‌شده یا دریافت‌شده توسط تیم کاربر فعلی.</p></div><div className="bridge-filters">{bridgeFilters.map((entry) => <Button key={entry.id} size="sm" variant={filter === entry.id ? "primary" : "secondary"} aria-pressed={filter === entry.id} onClick={() => setFilter(entry.id)}>{entry.label}</Button>)}</div><div className="bridge-list">{shown.length ? shown.map((item) => <QuestionCard key={`${personId}:${item.id}`} item={item} person={person} />) : <p className="bridge-empty">هنوز پرسشی در این بخش نیست.</p>}</div></section>
    <div className="notice bridge-notice"><CircleHelp size={17} aria-hidden="true" /><span>ارسال و پاسخ داخل مرورگر انجام می‌شود؛ پیام یا اعلان واقعی به تیم‌ها ارسال نمی‌شود.</span></div>
  </div>;
}
