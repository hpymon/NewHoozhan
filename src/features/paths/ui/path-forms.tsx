import { Layers, TriangleAlert } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import { SourcePicker } from "@/features/knowledge/ui/source-picker";
import type { JourneyState, LearningStage, LearningTask } from "@/features/onboarding/model/onboarding";
import { gitLearningSources, learningSourceRefs } from "@/features/onboarding/model/learning-source-options";
import { Button } from "@/shared/ui/button";
import { DialogClose } from "@/shared/ui/dialog";
import type { TemplateTaskInput } from "../model/paths";

function errorMessage(error: unknown) { return error instanceof Error ? error.message : "ذخیره تغییرات ناموفق بود."; }
function Actions({ label, busy = false }: { label: string; busy?: boolean }) { return <div className="row wrap"><Button type="submit" variant="primary" disabled={busy}>{label}</Button><DialogClose asChild><Button>انصراف</Button></DialogClose></div>; }
export function PathNameForm({ job, title, save }: { job?: string; title?: string; save: (value: string) => void }) {
  const [name, setName] = useState(title ?? ""); const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); try { save(name); } catch (err) { setError(errorMessage(err)); } }
  return <form className="stack" onSubmit={submit}><label className="path-field"><span>{job ? `نام مسیر ${job}` : "نام نقش شغلی جدید"} *</span><input required value={name} onChange={event => setName(event.target.value)} placeholder={job ? "نام مسیر" : "مثلاً DevOps"} /></label>{!job && <div className="notice"><Layers size={18} aria-hidden="true" /> ابتدا مسیر چهارمرحله‌ای پایه ساخته می‌شود؛ سپس تسک‌های هر مرحله را تغییر می‌دهی.</div>}{error && <p className="knowledge-error" role="alert">{error}</p>}<Actions label={job ? "ذخیره" : "ساخت مسیر"} /></form>;
}
export function TemplateTaskForm({ job, stage, task, state, docs, save }: { job: string; stage: LearningStage; task?: LearningTask; state: JourneyState; docs: readonly KnowledgeDocument[]; save: (input: TemplateTaskInput) => Promise<void> }) {
  const [title, setTitle] = useState(task?.title ?? ""); const [sources, setSources] = useState(() => learningSourceRefs(state, docs, task)); const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (busy) return; setBusy(true); try { await save({title, sources, ...(task ? {taskId: task.id} : {})}); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); } }
  return <form className="stack" onSubmit={submit}><div className="notice"><Layers size={18} aria-hidden="true" /><span>قالب مشترک «{job}» · {stage.title}. تغییرات برای افراد دارای این نقش اعمال می‌شود.</span></div><label className="path-field"><span>عنوان تسک *</span><input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="مثلاً مرور معماری محصول" /></label><section className="path-source-field" aria-label="منابع یادگیری"><div className="row wrap"><div className="grow"><strong>منابع یادگیری (اختیاری)</strong><p className="mini">سند منتشرشده یا مرجع نسخه Git</p></div><SourcePicker value={sources} onChange={setSources} extraSources={gitLearningSources} /></div><div className="row wrap">{sources.length ? sources.map(ref => <span className="pill teal" key={ref.id}>{gitLearningSources.find(git => git.id === ref.id)?.title ?? docs.find(doc => doc.id === ref.id)?.title ?? "منبع ناموجود"} · <bdi>{ref.id.startsWith("git:") ? "Commit " : "v"}{ref.version}</bdi></span>) : <span className="mini">منبعی انتخاب نشده است.</span>}</div></section>{error && <p className="knowledge-error" role="alert">{error}</p>}<Actions label={task ? "ذخیره تغییرات" : "افزودن به مرحله"} busy={busy} /></form>;
}
export function RemoveTaskForm({ job, task, remove }: { job: string; task: LearningTask; remove: () => void }) {
  const [error, setError] = useState("");
  return <div className="stack"><p>تسک «{task.title}» از قالب شغلی حذف شود؟</p><div className="notice"><TriangleAlert size={18} aria-hidden="true" /><span>این تغییر به قالب همه افراد با نقش «{job}» مربوط است.</span></div>{error && <p className="knowledge-error" role="alert">{error}</p>}<div className="row wrap"><Button className="path-danger" onClick={() => { try { remove(); } catch (err) { setError(errorMessage(err)); } }}>حذف تسک</Button><DialogClose asChild><Button>انصراف</Button></DialogClose></div></div>;
}
