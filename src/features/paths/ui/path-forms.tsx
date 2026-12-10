import { Layers, TriangleAlert } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import type { JourneyState, LearningStage, LearningTask } from "@/features/onboarding/model/onboarding";
import { learningSourceRefs } from "@/features/onboarding/model/learning-source-options";
import { Button } from "@/shared/ui/button";
import { DialogClose } from "@/shared/ui/dialog";
import type { TemplateTaskInput } from "../model/paths";

function errorMessage(error: unknown) { return error instanceof Error ? error.message : "ذخیره تغییرات ناموفق بود."; }
function Actions({ label, busy = false }: { label: string; busy?: boolean }) { return <div className="row wrap"><Button type="submit" variant="primary" disabled={busy}>{label}</Button><DialogClose asChild><Button>انصراف</Button></DialogClose></div>; }
export function PathNameForm({ job, title, save }: { job?: string; title?: string; save: (value: string) => Promise<void> }) {
  const [name, setName] = useState(title ?? ""); const [error, setError] = useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if(busy)return;setBusy(true);try { await save(name); } catch (err) { setError(errorMessage(err)); } finally{setBusy(false);} }
  return <form className="stack" onSubmit={submit}><label className="path-field"><span>{job ? `نام مسیر ${job}` : "نام نقش شغلی جدید"} *</span><input required value={name} onChange={event => setName(event.target.value)} placeholder={job ? "نام مسیر" : "مثلاً DevOps"} /></label>{!job && <div className="notice"><Layers size={18} aria-hidden="true" /> ابتدا مسیر چهارمرحله‌ای پایه ساخته می‌شود؛ سپس تسک‌های هر مرحله را تغییر می‌دهی.</div>}{error && <p className="knowledge-error" role="alert">{error}</p>}<Actions label={job ? "ذخیره" : "ساخت مسیر"} busy={busy} /></form>;
}
export function TemplateTaskForm({ job, stage, task, state, docs, save }: { job: string; stage: LearningStage; task?: LearningTask; state: JourneyState; docs: readonly KnowledgeDocument[]; save: (input: TemplateTaskInput) => Promise<void> }) {
  const [title, setTitle] = useState(task?.title ?? ""); const [sources, setSources] = useState(() => learningSourceRefs(state, docs, task)); const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (busy) return; setBusy(true); try { await save({title, sources, ...(task ? {taskId: task.id} : {})}); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); } }
  return <form className="stack" onSubmit={submit}><div className="notice"><Layers size={18} aria-hidden="true" /><span>قالب مشترک «{job}» · {stage.title}. تغییرات برای افراد دارای این نقش اعمال می‌شود.</span></div><label className="path-field"><span>عنوان تسک *</span><input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="مثلاً مرور معماری محصول" /></label><section className="path-source-field" aria-label="منابع یادگیری"><div className="row wrap"><div className="grow"><strong>منابع یادگیری (اختیاری)</strong><p className="mini">فقط مستند منتشرشده</p></div></div><div className="stack" style={{maxHeight:240,overflowY:"auto"}}>{docs.length ? docs.map(doc=> <label className="row" key={doc.id}><input type="checkbox" checked={sources.some(r=>r.id===doc.id)} onChange={e=>{const checked=e.currentTarget.checked;setSources(old=>checked?[...old,{id:doc.id,version:doc.versions[0]?.v??""}]:old.filter(r=>r.id!==doc.id));}}/>{doc.title}</label>) : <span className="mini">مستند منتشرشده‌ای وجود ندارد.</span>}</div></section>{error && <p className="knowledge-error" role="alert">{error}</p>}<Actions label={task ? "ذخیره تغییرات" : "افزودن به مرحله"} busy={busy} /></form>;
}
export function RemoveTaskForm({ job, task, remove }: { job: string; task: LearningTask; remove: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy,setBusy]=useState(false);
  return <div className="stack"><p>تسک «{task.title}» از قالب شغلی حذف شود؟</p><div className="notice"><TriangleAlert size={18} aria-hidden="true" /><span>این تغییر به قالب همه افراد با نقش «{job}» مربوط است.</span></div>{error && <p className="knowledge-error" role="alert">{error}</p>}<div className="row wrap"><Button className="path-danger" disabled={busy} onClick={async () => { if(busy)return;setBusy(true);try { await remove(); } catch (err) { setError(errorMessage(err)); } finally{setBusy(false);} }}>حذف تسک</Button><DialogClose asChild><Button>انصراف</Button></DialogClose></div></div>;
}
