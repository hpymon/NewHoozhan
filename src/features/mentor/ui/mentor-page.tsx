import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Award, BookOpen, Check, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clock3, Code2, FileText, Pencil, Plus, Shield, Sparkles, Users } from "lucide-react";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import { codeCases } from "@/features/code/model/code";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { pageDocuments } from "@/features/knowledge/model/knowledge";
import { CATALOG_SNAPSHOT_KEY } from "@/features/knowledge/ui/source-reference-links";
import { type AssignedTask, buildJourney, JOURNEY_QUERY_KEY, journeyRepository, type JourneyState, resolveResource } from "@/features/onboarding/model/onboarding";
import { ResourcePreview } from "@/features/onboarding/ui/resource-preview";
import { demoPeople } from "@/features/session/model/demo-people";
import { initials, type Person } from "@/features/session/model/roles";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { type MentorTaskInput, menteesFor, saveMentorTask } from "../model/mentor";
import { buildProgressReport } from "@/features/progress-reports/model/progress-report";
import { IndividualReport } from "./individual-report";
import { MentorTaskForm } from "./mentor-task-form";
import "./mentor.css";

type View = ReturnType<typeof buildJourney>;
const icons = [Users, BookOpen, Code2, Award];
function subscribeHeight(listener: () => void) { window.addEventListener("resize", listener); return () => window.removeEventListener("resize", listener); }
function height() { return window.innerHeight; }
function serverHeight() { return 900; }
function Meter({ value, stage = false }: { value: number; stage?: boolean }) { return <span className={stage ? "mentor-stage-meter" : "mentee-meter"} aria-hidden="true"><i style={{ width: `${value}%` }} /></span>; }
function Pager({ page, pageCount, change, label }: { page: number; pageCount: number; change: (page: number) => void; label: string }) {
  if (pageCount <= 1) return null;
  return <div className="mentor-pager"><Button size="sm" variant="ghost" aria-label={`قبلی ${label}`} disabled={page === 0} onClick={() => change(page - 1)}><ChevronRight size={15} aria-hidden="true" /> قبلی</Button><span aria-live="polite">{fmt(page + 1)} از {fmt(pageCount)}</span><Button size="sm" variant="ghost" aria-label={`بعدی ${label}`} disabled={page + 1 >= pageCount} onClick={() => change(page + 1)}>بعدی <ChevronLeft size={15} aria-hidden="true" /></Button></div>;
}
function MentorHero({ mentor, people, state }: { mentor: Person; people: readonly Person[]; state: JourneyState }) {
  const { metrics } = buildProgressReport(state, people);
  return <section className="mentor-command"><div className="mentor-command-copy"><div className="mentor-kicker"><Sparkles size={16} aria-hidden="true" /> فضای راهنمایی و رشد تیم</div><h1>سلام {mentor.name.split(" ")[0]}، <span>هر قدم تو، یک مسیر تازه می‌سازد.</span></h1><p>همراه نیروهای جدید باش؛ پیشرفتشان را ببین و برای هر نفر فرصت‌های یادگیری متناسب با نیازش بساز.</p><div className="mentor-command-metrics"><div><strong>{fmt(people.length)}</strong><small>همراه یادگیری</small></div><div><strong>{fmt(metrics.average)}٪</strong><small>میانگین پیشرفت</small></div><div><strong>{fmt(metrics.completed)}</strong><small>مسیر تکمیل‌شده</small></div></div></div><div className="mentor-orbit" aria-hidden="true"><img src="/hoozhi-journey.svg" alt="" width={480} height={300} /><span className="mentor-orbit-tag">هوژی · همراه مسیر یادگیری</span></div></section>;
}
function MenteeCard({ person, view, index, active, select }: { person: Person; view: View; index: number; active: boolean; select: () => void }) {
  return <button type="button" className={`mentee-card${active ? " selected" : ""}`} aria-pressed={active} onClick={select}><div className="mentee-top"><span className={`mentee-avatar avatar-tone-${index % 4}`}>{initials(person.name)}</span><div className="grow"><strong>{person.name}</strong><small>{person.job} · {person.team}</small></div>{active && <CheckCircle2 className="mentee-check" size={19} aria-hidden="true" />}</div><div className="mentee-current"><span>{view.finished ? "مسیر تکمیل شد" : view.stages[view.activeIndex]?.title ?? "شروع مسیر"}</span><b>{fmt(view.percent)}٪</b></div><Meter value={view.percent} /><div className="mentee-bottom"><small>{fmt(view.count)} از {fmt(view.total)} فعالیت</small><span aria-hidden="true">{view.stages.map((stage, i) => <i key={stage.id} className={stage.completed ? "complete" : i === view.activeIndex ? "active" : ""} title={stage.title} />)}</span></div></button>;
}
function TaskDialog({ person, view, state, docs, stageId, task, trigger, onSave }: { person: Person; view: View; state: JourneyState; docs: readonly KnowledgeDocument[]; stageId: string; task?: AssignedTask; trigger: ReactNode; onSave: (input: MentorTaskInput) => void }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild>{trigger}</DialogTrigger><DialogContent title={task ? "ویرایش فعالیت تکمیلی" : "افزودن فعالیت تکمیلی"} description="فعالیت‌های تکمیلی فقط در مسیر همین نیرو ثبت می‌شوند."><MentorTaskForm person={person} state={state} docs={docs} stages={view.stages} stageId={stageId} {...(task ? {task} : {})} onSave={input => { onSave(input); setOpen(false); }} /></DialogContent></Dialog>;
}
function MentorDetail({ person, state, docs, itemSize, save }: { person: Person; state: JourneyState; docs: readonly KnowledgeDocument[]; itemSize: number; save: (input: MentorTaskInput) => void }) {
  const view = buildJourney(state, person);
  const [selected, setSelected] = useState<number | null>(null);
  const [taskPage, setTaskPage] = useState(0), [resourcePage, setResourcePage] = useState(0);
  const index = selected !== null && view.stages[selected] ? selected : view.activeIndex;
  const stage = view.stages[index];
  if (!stage || !view.path) return <section className="card mentor-detail"><p className="empty">برای {person.name} هنوز مسیر یادگیری تعریف نشده است.</p></section>;
  const taskRows = pageDocuments(stage.tasks, taskPage, itemSize);
  const resourceIds = [...new Set(stage.tasks.flatMap(task => task.resourceIds))];
  const resources = resourceIds.flatMap(id => state.resources.find(resource => resource.id === id) ?? []);
  const resourceRows = pageDocuments(resources, resourcePage, itemSize);
  const done = new Set(state.done[person.id] ?? []);
  function selectStage(i: number) { setSelected(i); setTaskPage(0); setResourcePage(0); }
  function onSave(input: MentorTaskInput) { save(input); selectStage(view.stages.findIndex(item => item.id === input.stageId)); if (!input.taskId) setTaskPage(Number.MAX_SAFE_INTEGER); }
  return <section className="card mentor-detail" aria-label={`مسیر یادگیری ${person.name}`}>
    <div className="mentor-detail-top"><div className="row"><span className="mentee-avatar avatar-tone-0 large">{initials(person.name)}</span><div><span className="overline">مسیر یادگیری فرد انتخاب‌شده</span><h2>{person.name}</h2><p>{person.job} · {person.team} · {view.path.title}</p></div></div><div className="mentor-detail-actions"><IndividualReport person={person} view={view} state={state} /><TaskDialog person={person} view={view} state={state} docs={docs} stageId={stage.id} trigger={<Button variant="primary" className="mentor-add"><Plus size={17} aria-hidden="true" /> افزودن فعالیت تکمیلی</Button>} onSave={onSave} /></div></div>
    <div className="mentor-path-overview"><div className="mentor-progress-copy"><span>پیشرفت کلی مسیر</span><progress className="sr-only" aria-label="پیشرفت کلی مسیر" value={view.percent} max={100}>{view.percent}%</progress><strong>{fmt(view.percent)}٪</strong><small>{fmt(view.count)} از {fmt(view.total)} فعالیت</small></div><div className="mentor-stage-strip">{view.stages.map((item, i) => { const Icon = item.completed ? Check : icons[i % icons.length] ?? Users; return <button key={item.id} type="button" className={`mentor-stage ${item.completed ? "complete" : i === view.activeIndex ? "active" : "future"}${i === index ? " selected" : ""}`} aria-pressed={i === index} aria-current={i === view.activeIndex && !item.completed ? "step" : undefined} onClick={() => selectStage(i)}><span className="mentor-stage-pin"><Icon size={19} aria-hidden="true" /></span><strong>{item.title}</strong><small>{fmt(item.count)} از {fmt(item.total)}</small><Meter value={item.percent} stage /></button>; })}</div></div>
    <div className="mentor-stage-heading"><div><span className="overline">ایستگاه {fmt(index + 1)} از {fmt(view.stages.length)}</span><h3>{stage.title}</h3></div><span className="pill teal">{fmt(stage.percent)}٪ تکمیل</span></div>
    <div className="mentor-activity-grid"><section className="mentor-activities"><h3><ClipboardList size={18} aria-hidden="true" /> فعالیت‌های مرحله <span className="mentor-list-total">{fmt(stage.total)}</span></h3>{taskRows.items.length ? taskRows.items.map(task => <div className="mentor-task-item" key={task.id}><span className={`mentor-task-status${done.has(task.id) ? " complete" : ""}`}>{done.has(task.id) ? <CheckCircle2 size={20} aria-hidden="true" /> : <Clock3 size={20} aria-hidden="true" />}</span><div className="grow"><strong title={task.title}>{task.title}</strong><small>{task.custom ? "فعالیت تکمیلی" : "مسیر مشترک"}{task.resourceIds.length > 0 && ` · ${fmt(task.resourceIds.length)} منبع`}</small></div>{task.custom && <TaskDialog person={person} view={view} state={state} docs={docs} stageId={stage.id} task={task} trigger={<Button size="sm" variant="ghost" aria-label="ویرایش فعالیت تکمیلی"><Pencil size={15} aria-hidden="true" /></Button>} onSave={onSave} />}<span className={`pill ${done.has(task.id) ? "teal" : "gold"}`}>{done.has(task.id) ? "انجام شد" : "در انتظار"}</span></div>) : <p className="empty">فعالیتی در این مرحله تعریف نشده است.</p>}<Pager page={taskRows.page} pageCount={taskRows.pageCount} change={setTaskPage} label="فعالیت‌ها" /></section>
    <section className="mentor-resources"><h3><BookOpen size={18} aria-hidden="true" /> منابع یادگیری <span className="mentor-list-total">{fmt(resources.length)}</span></h3>{resourceRows.items.length ? resourceRows.items.map(resource => { const source = resolveResource(resource, docs), git = resource.gitKey ? codeCases[resource.gitKey] : undefined; return <ResourcePreview key={resource.id} resource={resource} docs={docs} trigger={<button type="button" className="mentor-resource"><span className="mentor-file-icon"><FileText size={19} aria-hidden="true" /></span><span className="grow"><strong title={resource.title}>{resource.title}</strong><small>{git ? `Git · ${git.commit}` : `${source?.doc.kind ?? "منبع"}${source ? ` · v${source.version.v}` : ""}`}</small></span><ArrowLeft size={16} aria-hidden="true" /></button>} />; }) : <p className="empty">منبعی به فعالیت‌های این مرحله اضافه نشده است.</p>}<Pager page={resourceRows.page} pageCount={resourceRows.pageCount} change={setResourcePage} label="منابع" /></section></div>
    <div className="mentor-detail-foot"><Shield size={16} aria-hidden="true" /> فعالیت‌های تکمیلی فقط در مسیر همین نیرو ثبت می‌شوند.</div>
  </section>;
}
export function MentorPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: JOURNEY_QUERY_KEY, queryFn: () => journeyRepository.read() });
  const catalog = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list() });
  const [personId, setPersonId] = useState("");
  const [rosterPage, setRosterPage] = useState(0);
  const viewportHeight = useSyncExternalStore(subscribeHeight, height, serverHeight);
  if (query.isPending || catalog.isPending) return <LoadingState />;
  if (query.isError || catalog.isError || !query.data || !catalog.data) return <ErrorState onRetry={() => { void query.refetch(); void catalog.refetch(); }} />;
  const mentor = demoPeople.find(p => p.appRole === "mentor");
  if (!mentor) return <div className="card pad"><p>منتوری ثبت نشده است.</p></div>;
  const people = menteesFor(demoPeople, mentor), person = people.find(p => p.id === personId) ?? people[0];
  const rosterRows = pageDocuments(people, rosterPage, viewportHeight <= 800 ? 2 : viewportHeight <= 960 ? 3 : 4);
  const itemSize = viewportHeight <= 800 ? 2 : viewportHeight <= 960 ? 4 : 5;
  const state = query.data, docs = catalog.data;
  return <div className="mentor-workspace"><MentorHero mentor={mentor} people={people} state={state} />{person ? <div className="mentor-grid"><aside className="card mentor-roster"><div className="mentor-block-head"><div><span className="overline">همراهان یادگیری</span><h2>نیروهای تحت راهنمایی</h2></div><span className="mentor-count">{fmt(people.length)}</span></div><div className="mentor-roster-list">{rosterRows.items.map(p => <MenteeCard key={p.id} person={p} view={buildJourney(state, p)} index={people.indexOf(p)} active={p.id === person.id} select={() => setPersonId(p.id)} />)}</div><Pager page={rosterRows.page} pageCount={rosterRows.pageCount} change={setRosterPage} label="نیروها" /></aside><MentorDetail key={person.id} person={person} state={state} docs={docs} itemSize={itemSize} save={input => { const next = saveMentorTask(journeyRepository.read(), demoPeople, mentor, person.id, input, docs); journeyRepository.write(next); client.setQueryData(JOURNEY_QUERY_KEY, next); toast.success(input.taskId ? "فعالیت تکمیلی به‌روز شد." : `فعالیت تکمیلی به مسیر ${person.name} اضافه شد.`); }} /></div> : <section className="card pad"><p className="empty">هنوز نیروی جدیدی به شما اختصاص داده نشده است.</p></section>}</div>;
}
