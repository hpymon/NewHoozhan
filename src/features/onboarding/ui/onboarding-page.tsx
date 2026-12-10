import { useAuthStore } from "@/features/session/model/auth-store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, ClipboardList, Code2, Compass, FileText, Sparkles, Users } from "lucide-react";
import { type CSSProperties, useRef, useState } from "react";
import { toast } from "sonner";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import { type Person } from "@/features/session/model/roles";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { AssessmentLaunch } from "@/features/assessment/ui/assessment-launch";
import { assessmentDocumentIds } from "@/features/assessment/model/assessment";
import { canFinishStage, canVisitStage, saveResourceProgress } from "../model/learning-flow";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { buildJourney, type JourneyStage, type JourneyState, setTaskDone, toggleResourceRead } from "../model/onboarding";
import { addJourney, emptyState, onboardingApi, personFor, useOnboardingScope } from "../api/onboarding-api";
import "./onboarding.css";

import { ResourcePreview } from "./resource-preview";
const stageIcons = [Users, BookOpen, Code2, Award];
type JourneyView = ReturnType<typeof buildJourney>;
const percentWidth = (percent: number): CSSProperties => ({ width: `${percent}%` });

function JourneyHero({ person, view, resume, accountName }: { person: Person; view: JourneyView; resume: () => void; accountName: string }) {
  const first = accountName.trim().split(/\s+/)[0];
  return <section className="journey-hero">
    <div className="journey-hero-copy">
      <span className="journey-welcome"><Sparkles size={17} aria-hidden="true" /> سفر یادگیری تو در هوژان</span>
      <h2>{view.finished ? `تبریک ${first}!` : `سلام ${first}،`}<span>{view.finished ? "به مقصد رسیدی!" : "آماده یک سفر تازه‌ای؟"}</span></h2>
      <p>{view.finished ? "همه کارهای مسیرت را انجام دادی. دستاوردهایت را مرور کن." : "هوژی در این سفر همراه توست؛ با هر قدم، یک مهارت تازه و شناخت عمیق‌تری از تیم و محصولت به دست می‌آوری."}</p>
      <div className="journey-progress-panel">
        <progress className="sr-only" aria-label="پیشرفت مسیر یادگیری" value={view.percent} max={100}>{view.percent}%</progress>
        <div className="journey-progress-ring" style={{ "--progress": `${view.percent}%` } as CSSProperties} aria-hidden="true"><div><strong>{fmt(view.percent)}<span>٪</span></strong><small>پیشرفت</small></div></div>
        <div className="journey-progress-info"><span className="journey-next-label">{view.finished ? "دستاورد نهایی" : "ایستگاه فعلی تو"}</span><strong>{view.finished ? "تکمیل مسیر یادگیری" : view.stages[view.activeIndex]?.title ?? "شروع مسیر"}</strong><span>{fmt(view.count)} از {fmt(view.total)} فعالیت · {fmt(view.completedStages)} از {fmt(view.stages.length)} ایستگاه تکمیل شده</span><div className="journey-mini-bar" aria-hidden="true"><span style={percentWidth(view.percent)} /></div></div>
      </div>
      <div className="journey-hero-actions"><button type="button" className="journey-resume" onClick={resume}>{view.finished ? "مرور دستاوردها" : "ادامه سفر یادگیری"}<ArrowLeft size={18} aria-hidden="true" /></button><div className="journey-job"><Compass size={15} aria-hidden="true" /> {person.job}</div></div>
    </div>
    <div className="journey-illustration" aria-hidden="true"><img src="/hoozhi-journey.svg" alt="" width={480} height={300} /><div className="journey-mascot-label"><span className="journey-online-dot" /><span><b>هوژی</b><small>همراه مسیر یادگیری تو</small></span></div></div>
  </section>;
}
function routePaths(stages: readonly JourneyStage[], active: number) {
  const points = stages.map((_, i) => ({ x: 1000 - (i + .5) * 1000 / stages.length, y: i % 2 ? 78 : 45 }));
  const first = points[0], last = points.at(-1);
  if (!first || !last) return { base: "", lit: "" };
  const allDone = stages.every((stage) => stage.completed);
  let base = `M 1000 ${first.y} L ${first.x} ${first.y}`;
  let lit = base;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (!a || !b) continue;
    const mid = (a.x + b.x) / 2;
    const segment = ` C ${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`;
    base += segment;
    if (i <= active || allDone) lit += segment;
  }
  base += ` L 0 ${last.y}`;
  if (allDone) lit += ` L 0 ${last.y}`;
  return { base, lit };
}
function JourneyMap({ view, selected, select }: { view: JourneyView; selected: number; select: (index: number) => void }) {
  const { base, lit } = routePaths(view.stages, view.activeIndex);
  return <section className="journey-map card" aria-label="نقشه مسیر یادگیری">
    <div className="journey-map-head"><div><span className="journey-map-eyebrow"><Compass size={16} aria-hidden="true" /> نقشه سفر</span><h2>از اولین قدم تا آمادگی برای شروع کار</h2><p>هر ایستگاه، یک تجربه تازه؛ برای دیدن فعالیت‌ها روی ایستگاه‌های بازشده کلیک کن.</p></div><div className="journey-legend"><span><i className="done" /> طی‌شده</span><span><i className="active" /> جاری</span><span><i className="future" /> پیش رو</span></div></div>
    <div className="journey-map-track" style={{ "--stage-count": Math.max(1, view.stages.length) } as CSSProperties}>
      <svg className="journey-route" viewBox="0 0 1000 114" preserveAspectRatio="none" aria-hidden="true"><path d={base} fill="none" stroke="#e1e9ed" strokeWidth={13} strokeLinecap="round" /><path d={base} fill="none" stroke="#fff" strokeWidth={3} strokeDasharray="3 8" strokeLinecap="round" /><path d={lit} fill="none" stroke="#1db5a0" strokeWidth={9} strokeLinecap="round" /><path d={lit} fill="none" stroke="#c5fff0" strokeWidth={2.5} strokeDasharray="4 10" strokeLinecap="round" /></svg>
      {view.stages.map((stage, index) => {
        const active = !view.finished && index === view.activeIndex;
        const state = stage.completed ? "complete" : active ? "active" : "future";
        const Icon = stage.completed ? Check : stageIcons[index % stageIcons.length] ?? Compass;
        return <button key={stage.id} type="button" className={`journey-stop ${state}${selected === index ? " selected" : ""}`} disabled={!canVisitStage(view.stages, index)} aria-pressed={selected === index} aria-current={active ? "step" : undefined} onClick={() => select(index)} style={{ "--pin-top": `${index % 2 ? 49 : 16}px` } as CSSProperties}>
          <span className="journey-pin-wrap"><span className="journey-pin"><Icon size={27} aria-hidden="true" /><span className="journey-pin-number">{fmt(index + 1)}</span></span></span>
          <span className="journey-stop-card"><span className="journey-stop-tag">{stage.completed ? "تکمیل شده" : active ? "ایستگاه فعلی" : "در مسیر پیش رو"}{selected === index && <span className="journey-viewing">در حال مشاهده</span>}</span><strong>{stage.title}</strong><small>{fmt(stage.count)} از {fmt(stage.total)} فعالیت</small><span className="journey-stop-bar" aria-hidden="true"><i style={percentWidth(stage.percent)} /></span></span>
        </button>;
      })}
    </div>
    <div className="journey-map-foot"><span><Compass size={16} aria-hidden="true" /> مبدأ: شروع همکاری</span><span><Award size={16} aria-hidden="true" /> مقصد: آمادگی برای شروع کار</span></div>
  </section>;
}
function StageDetails({ stage, state, person, docs, index, view, select, update, busy }: { stage: JourneyStage; state: JourneyState; person: Person; docs: readonly KnowledgeDocument[]; index: number; view: JourneyView; select: (index: number) => void; update: (next: (current: JourneyState) => JourneyState) => void; busy: boolean }) {
  const length = view.stages.length;
  const done = new Set(state.done[person.id] ?? []), read = new Set(state.read[person.id] ?? []);
  const resources = (ids: readonly string[]) => [...new Set(ids)].flatMap((id) => state.resources.find((resource) => resource.id === id) ?? []);
  const suggested = resources(stage.tasks.flatMap((task) => task.resourceIds));
  return <div className="stack">
    <div className="journey-detail-heading"><div className="journey-detail-icon"><Compass size={25} aria-hidden="true" /></div><div className="grow"><span className="overline">ایستگاه {fmt(index + 1)} از {fmt(length)}</span><h2>{stage.title}</h2><p>{stage.subtitle}</p></div><div className="journey-detail-count"><strong>{fmt(stage.percent)}٪</strong><small>تکمیل مرحله</small></div></div>
    <section className="card pad-lg journey-checklist" aria-label="چک‌لیست مرحله"><div className="journey-section-head"><h3 className="row"><ClipboardList size={20} aria-hidden="true" /> چک‌لیست: {stage.title}</h3><p className="mini">برای رفتن به مرحله بعد، همه تسک‌های این مرحله را تکمیل کن.</p></div>
      {stage.tasks.length ? stage.tasks.map((task) => <div key={task.id} className={`journey-task-row${done.has(task.id) ? " done" : ""}`}><label className="journey-task-check"><input type="checkbox" disabled={busy} checked={done.has(task.id)} onChange={(event) => { const checked = event.currentTarget.checked; update((current) => setTaskDone(current, person, task.id, checked)); }} /><span className="sr-only">{task.title}</span></label><div className="grow"><strong>{task.title} {task.custom && <span className="pill purple">فعالیت تکمیلی</span>}</strong><div className="mini">{task.resourceIds.length ? `${fmt(task.resourceIds.length)} منبع پیشنهادی` : "بدون منبع پیوست"}</div><div className="row wrap journey-resource-chips">{resources(task.resourceIds).map((resource) => <ResourcePreview key={resource.id} resource={resource} docs={docs} chip />)}</div></div><span className={`pill ${done.has(task.id) ? "journey-done" : "journey-open"}`}>{done.has(task.id) ? "انجام شد" : "باز"}</span></div>) : <p className="journey-empty">تسکی برای این مرحله تعریف نشده است.</p>}
      <div className="journey-pagination row wrap">{index > 0 ? <Button disabled={busy} onClick={() => select(index - 1)}><ArrowRight size={17} aria-hidden="true" /> مرحله قبل</Button> : <span aria-hidden="true" />}<span className="pill teal">مرحله {fmt(index + 1)} از {fmt(length)}</span>{index < length - 1 ? <Button variant="primary" disabled={busy || !canFinishStage(stage) || !canVisitStage(view.stages, index + 1)} onClick={() => select(index + 1)}>مرحله بعد <ArrowLeft size={17} aria-hidden="true" /></Button> : <AssessmentLaunch disabled={busy || !view.finished} pathId={view.path?.id ?? ""} documentIds={assessmentDocumentIds(view.stages.flatMap(item => item.tasks), state.resources)} />}</div>
    </section>
    <section className="card pad-lg" aria-label="منابع پیشنهادی این مرحله"><div className="journey-section-head"><h3 className="row"><BookOpen size={20} aria-hidden="true" /> منابع پیشنهادی این مرحله</h3><p className="mini">با ثبت مطالعه همه منابع مرتبط با یک تسک، آن تسک به‌صورت خودکار تکمیل می‌شود.</p></div>{suggested.length ? suggested.map((resource) => <div key={resource.id} className="journey-resource-row"><span className="icon-bg journey-source-icon"><FileText size={19} aria-hidden="true" /></span><div className="grow"><strong>{resource.title}</strong><div className="mini">{resource.time} · {resource.gitKey ? "Git" : docs.find((doc) => doc.id === resource.docId)?.title ?? "منبع آموزشی"}</div></div><ResourcePreview resource={resource} docs={docs} /><Button size="sm" disabled={busy} variant={read.has(resource.id) ? "ghost" : "secondary"} aria-pressed={read.has(resource.id)} onClick={() => update((current) => toggleResourceRead(current, person, resource.id))}>{read.has(resource.id) ? "مطالعه شده" : "مطالعه کردم"}</Button></div>) : <p className="journey-empty">برای این مرحله منبعی ثبت نشده است.</p>}</section>
  </div>;
}
function JourneySidebar({ view }: { view: JourneyView }) {
  return <div className="stack"><section className="journey-side-card journey-achievements"><div className="row journey-pagination"><h3>دستاوردهای مسیر</h3><Award size={22} aria-hidden="true" /></div><div className="journey-medals">{view.stages.map((stage, index) => { const Icon = stage.completed ? Award : stageIcons[index % stageIcons.length] ?? Compass; return <span key={stage.id} className={`journey-medal${stage.completed ? " earned" : ""}`} title={`${stage.title}: ${stage.completed ? "به دست آمده" : "هنوز کامل نشده"}`}><Icon size={23} aria-hidden="true" /></span>; })}</div><strong>{fmt(view.completedStages)} از {fmt(view.stages.length)} نشان</strong><p>با تکمیل فعالیت‌های هر ایستگاه، نشان همان ایستگاه روشن می‌شود.</p></section></div>;
}
export function OnboardingPage() {
  const session = useAuthStore((state) => state.session);
  const accountName = session?.user.name;
  const queryClient = useQueryClient();
  const {org,user,key} = useOnboardingScope();
  const queryKey = [...key,"me"];
  const query = useQuery({ queryKey, queryFn: () => onboardingApi.me(org) });
  const [busy,setBusy] = useState(false);
  const busyRef = useRef(false);
  const [selected, setSelected] = useState<number | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  if (!query.data.assigned || !query.data.path) return <div className="stack"><h1>مسیر یادگیری من</h1><p>هنوز مسیر یادگیری به شما تخصیص داده نشده است.</p></div>;
  const journey = query.data;
  const person=personFor(String(user),accountName??"",query.data.path.job);
  const state=addJourney(emptyState(),person.id,journey), view=buildJourney(state,person);
  if (!view.stages.length) return <div className="stack"><h1>مسیر یادگیری من</h1><p>مرحله‌ای تعریف نشده است.</p></div>;
  const index = selected !== null && canVisitStage(view.stages, selected) ? selected : view.activeIndex;
  const stage = view.stages[index];
  if (!stage) return <div className="card pad">مرحله‌ای تعریف نشده است.</div>;
  function select(index: number) {
    if (!busyRef.current && canVisitStage(view.stages, index)) setSelected(index);
  }
  async function update(transform: (current: JourneyState) => JourneyState) {
    if (busyRef.current) return;
    const next=transform(state);
    const beforeDone=state.done[person.id]??[], afterDone=next.done[person.id]??[];
    const beforeRead=state.read[person.id]??[], afterRead=next.read[person.id]??[];
    const changedTask=[...new Set([...beforeDone,...afterDone])].find(id=>beforeDone.includes(id)!==afterDone.includes(id));
    const changedResource=[...new Set([...beforeRead,...afterRead])].find(id=>beforeRead.includes(id)!==afterRead.includes(id));
    if(!changedTask&&!changedResource)return;
    const isCurrentScope = () => {
      const current = useAuthStore.getState();
      return current.session === session && current.organizationId === org && current.session?.user.id === user;
    };
    function requireCurrentScope() {
      if (!isCurrentScope()) throw new Error("سازمان یا کاربر فعال تغییر کرده است.");
    }
    if (!isCurrentScope()) return;
    busyRef.current = true;
    setSelected(index);
    setBusy(true);
    try {
      await queryClient.cancelQueries({ queryKey, exact: true });
      requireCurrentScope();
      if (changedTask) {
        const result = await onboardingApi.completion(org, changedTask, afterDone.includes(changedTask));
        if (isCurrentScope()) queryClient.setQueryData(queryKey, result);
      } else if (changedResource) {
        await saveResourceProgress(journey, view.stages.flatMap(item => item.tasks), changedResource, afterRead.includes(changedResource), {
          read: (id, value) => { requireCurrentScope(); return onboardingApi.read(org, id, value); },
          completion: (id, value) => { requireCurrentScope(); return onboardingApi.completion(org, id, value); },
          publish: result => { if (isCurrentScope()) queryClient.setQueryData(queryKey, result); },
        });
      }
      if (!isCurrentScope()) return;
      setSelected(index);
      toast.success("وضعیت به‌روز شد.");
    }
    catch(error){
      if (!isCurrentScope()) return;
      toast.error(error instanceof Error?error.message:"ذخیره اطلاعات ناموفق بود.");
      // A read may have succeeded before completion failed. Reload the server truth.
      await queryClient.invalidateQueries({ queryKey, exact: true });
    }
    finally{busyRef.current=false;setBusy(false);}
  }
  return <div className="journey-page"><header className="journey-page-head"><div><h1>مسیر یادگیری من</h1></div><span className="journey-page-pill"><Compass size={16} aria-hidden="true" /> مسیر شخصی یادگیری</span></header>
    <JourneyHero person={person} accountName={accountName ?? person.name} view={view} resume={() => { if (busyRef.current) return; select(view.activeIndex); detail.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }} />
    <JourneyMap view={view} selected={index} select={select} />
    <div className="journey-detail-grid" id="journey-tasks" ref={detail}><StageDetails stage={stage} state={state} person={person} docs={[]} index={index} view={view} select={select} update={update} busy={busy} /><JourneySidebar view={view} /></div>
  </div>;
}
