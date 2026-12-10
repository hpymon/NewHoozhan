import { BookOpen, FileText } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";
import { codeCases } from "@/features/code/model/code";
import { toast } from "sonner";
import { onboardingApi, useOnboardingScope } from "../api/onboarding-api";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { type LearningResource, resolveResource } from "../model/onboarding";

export function ResourcePreview({ resource, docs, chip = false, trigger }: { resource: LearningResource; docs: readonly KnowledgeDocument[]; chip?: boolean; trigger?: ReactNode }) {
  const {org}=useOnboardingScope();
  const [busy,setBusy]=useState(false);
  const live=!!resource.docId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resource.docId);
  async function download(){if(!resource.docId||busy)return;setBusy(true);try{await onboardingApi.download(org,resource.docId);}catch{toast.error("دریافت فایل ناموفق بود.");}finally{setBusy(false);}}
  const source = resolveResource(resource, docs);
  const git = resource.gitKey ? codeCases[resource.gitKey] : undefined;
  return <Dialog><DialogTrigger asChild>{trigger ?? (chip ? <button type="button" className="journey-resource-chip"><FileText size={14} aria-hidden="true" /> {resource.title}</button> : <Button size="sm">باز کردن</Button>)}</DialogTrigger>
    <DialogContent title={git ? `مرجع Git · ${git.name}` : "منبع پیشنهادی"} description={`زمان مطالعه: ${resource.time}`}>
      <div className="stack">{live ? <><h3>{resource.title}</h3><p>نسخه منتشرشده فعلی را از سرور دریافت کنید.</p><Button variant="primary" disabled={busy} onClick={()=>{void download();}}>دریافت مستند</Button></> : git ? <><div className="notice">مرجع نمونه محلی؛ وضعیت مخزن واقعی، Branch و آخرین Commit هنوز دریافت نشده است.</div><h3>{git.name}</h3><div className="row wrap"><span className="pill purple"><bdi>Commit {git.commit}</bdi></span><span className="pill teal"><bdi>{git.file}</bdi></span></div><p className="mini"><bdi>{git.method} · {git.lines}</bdi></p><p>{git.answer}</p><pre dir="ltr" className="doc-body" style={{ overflowX: "auto", whiteSpace: "pre-wrap" }}>{git.code}</pre></> : <><div className="row"><span className="icon-bg journey-source-icon"><BookOpen size={22} aria-hidden="true" /></span><h3>{resource.title}</h3></div><div className="notice"><FileText size={18} aria-hidden="true" /><div>منبع مرتبط: <b>{source?.doc.title ?? "منبع آموزشی"}</b>{source ? <> · نسخه <bdi>v{source.version.v}</bdi></> : " · نسخه منتشرشده ندارد"}</div></div>{source?.version.content ? <div className="doc-body">{source.version.content}</div> : <p className="muted">متن منتشرشده برای مطالعه در این نمونه موجود نیست.</p>}</>}<DialogClose asChild><Button variant="primary">بستن</Button></DialogClose></div>
    </DialogContent></Dialog>;
}
