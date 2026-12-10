import { ChartNoAxesCombined, CheckCircle2, Clock3 } from "lucide-react";
import type { ReactNode } from "react";
import type { buildJourney, JourneyState } from "@/features/onboarding/model/onboarding";
import type { Person } from "@/features/session/model/roles";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import "./mentor.css";

export function IndividualReport({ person, view, state, trigger }: { person: Person; view: ReturnType<typeof buildJourney>; state: JourneyState; trigger?: ReactNode }) {
  const done = new Set(state.done[person.id] ?? []), tasks = view.stages.flatMap(stage => stage.tasks);
  return <Dialog><DialogTrigger asChild>{trigger ?? <Button size="sm"><ChartNoAxesCombined size={17} aria-hidden="true" /> گزارش فردی</Button>}</DialogTrigger><DialogContent title={`گزارش فردی: ${person.name}`} description={`${person.job} · لیدر: ${person.leader} · منتور: ${person.mentor}`}><div className="stack"><div className="row wrap"><strong>پیشرفت کلی {fmt(view.percent)}٪</strong><span className="mini">{fmt(view.count)} از {fmt(view.total)} فعالیت</span></div><span className="mentee-meter" aria-hidden="true"><i style={{ width: `${view.percent}%` }} /></span><div className="mentor-report-metrics"><div><small>کل تسک‌ها</small><strong>{fmt(view.total)}</strong></div><div><small>انجام‌شده</small><strong>{fmt(view.count)}</strong></div><div><small>تسک اختصاصی منتور</small><strong>{fmt(tasks.filter(task => task.custom).length)}</strong></div></div><h3>وضعیت تسک‌ها</h3>{tasks.map(task => <div className="mentor-task-item" key={task.id}><span className={`mentor-task-status${done.has(task.id) ? " complete" : ""}`}>{done.has(task.id) ? <CheckCircle2 size={20} aria-hidden="true" /> : <Clock3 size={20} aria-hidden="true" />}</span><div className="grow"><strong>{task.title}</strong><small>{task.custom ? "فقط برای این فرد" : "قالب مشترک"}</small></div><span className={`pill ${done.has(task.id) ? "teal" : "gold"}`}>{done.has(task.id) ? "انجام‌شده" : "باز"}</span></div>)}<DialogClose asChild><Button>بستن</Button></DialogClose></div></DialogContent></Dialog>;
}
