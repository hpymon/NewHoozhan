import { type FormEvent, useState } from "react";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import { SourcePicker } from "@/features/knowledge/ui/source-picker";
import { gitLearningSources, learningSourceRefs } from "@/features/onboarding/model/learning-source-options";
import type { AssignedTask, JourneyState, LearningStage } from "@/features/onboarding/model/onboarding";
import { initials, type Person } from "@/features/session/model/roles";
import { Button } from "@/shared/ui/button";
import { DialogClose } from "@/shared/ui/dialog";
import type { MentorTaskInput } from "../model/mentor";

export function MentorTaskForm({ person, state, docs, stages, stageId, task, onSave }: { person: Person; state: JourneyState; docs: readonly KnowledgeDocument[]; stages: readonly LearningStage[]; stageId: string; task?: AssignedTask; onSave: (input: MentorTaskInput) => void }) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [stage, setStage] = useState(task?.stageId ?? stageId);
  const [sources, setSources] = useState(() => learningSourceRefs(state, docs, task));
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { onSave({ title, stageId: stage, sources, ...(task ? { taskId: task.id } : {}) }); }
    catch (err) { setError(err instanceof Error ? err.message : "ذخیره فعالیت ناموفق بود."); }
  }
  return <form className="stack mentor-task-form" onSubmit={submit}>
    <div className="mentor-form-person"><span className="mentee-avatar avatar-tone-0">{initials(person.name)}</span><div><strong>{person.name}</strong><small>{person.job} · فعالیتی ویژه همین همکار</small></div></div>
    <div className="mentor-form-grid"><label className="field"><span>عنوان فعالیت</span><input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="مثلاً بررسی یک نمونه واقعی از سرویس خسارت" /></label><label className="field"><span>ایستگاه مسیر</span><select value={stage} onChange={event => setStage(event.target.value)} required>{stages.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label></div>
    <section className="mentor-source-field" aria-label="منابع یادگیری"><div className="row wrap"><div className="grow"><strong>منابع یادگیری (اختیاری)</strong><p className="mini">سند منتشرشده یا مرجع نسخه Git</p></div><SourcePicker value={sources} onChange={setSources} extraSources={gitLearningSources} /></div><div className="row wrap">{sources.length ? sources.map(ref => <span className="pill teal" key={ref.id}>{gitLearningSources.find(git => git.id === ref.id)?.title ?? docs.find(doc => doc.id === ref.id)?.title ?? "منبع ناموجود"} · <bdi>{ref.id.startsWith("git:") ? "Commit " : "v"}{ref.version}</bdi></span>) : <span className="mini">منبعی انتخاب نشده است.</span>}</div></section>
    {error && <p className="knowledge-error" role="alert">{error}</p>}
    <div className="row wrap"><Button type="submit" variant="primary">{task ? "ذخیره تغییرات" : "ثبت فعالیت تکمیلی"}</Button><DialogClose asChild><Button>انصراف</Button></DialogClose></div>
  </form>;
}
