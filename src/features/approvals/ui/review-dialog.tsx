import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, TriangleAlert, User, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { getPublished, type DocumentVersion, type KnowledgeDocument } from "@/entities/knowledge/model/document";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import type { ReviewInput } from "@/features/knowledge/model/knowledge";
import { demoPeople } from "@/features/session/model/demo-people";
import { selectPerson } from "@/features/session/model/roles";
import { useAuthStore } from "@/features/session/model/auth-store";
import { workspaceRoleFor } from "@/features/session/model/workspace-role";
import { Button } from "@/shared/ui/button";
import { DialogContent } from "@/shared/ui/dialog";
import "@/features/knowledge/ui/knowledge.css";

// The caller pins the exact pending revision. Recheck it against storage at commit time.
export function ReviewDialog({ doc, version, close }: { doc: KnowledgeDocument; version: DocumentVersion; close: () => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const client = useQueryClient();
  const role = useAuthStore(state => workspaceRoleFor(state.session, state.organizationId));
  const mutation = useMutation({
    mutationFn: (input: ReviewInput) => {
      const actor = role === "manager" ? selectPerson(demoPeople, role) : undefined;
      if (!actor) throw new Error("هویت نمایشی مدیر در دسترس نیست.");
      return demoKnowledgeRepository.review(doc.id, version.v, input, actor);
    },
    onSuccess: async (_updated, input) => {
      close();
      await Promise.all([client.invalidateQueries({ queryKey: ["knowledge"] }), client.invalidateQueries({ queryKey: ["dashboard"] })]);
      toast.success(input.decision === "approve" ? "نسخه جدید منتشر شد. نسخه قبلی در تاریخچه نگهداری می‌شود." : "نسخه با ثبت علت رد شد؛ نسخه قبلی همچنان فعال است.");
    },
  });
  const current = getPublished(doc);
  const error = mutation.error instanceof Error ? mutation.error.message : mutation.isError ? "ثبت تصمیم ناموفق بود." : "";
  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mutation.isPending) mutation.mutate({ decision: "reject", reviewNote: reason });
  }
  return <DialogContent title={rejecting ? "رد نسخه با ذکر دلیل" : `بررسی نسخه: ${doc.title}`} description={`${doc.title} · ${doc.product} · v${version.v}`}>
    {rejecting ? <form className="stack" onSubmit={reject} noValidate>
      <label className="knowledge-field"><span>علت رد نسخه *</span><textarea rows={4} required maxLength={500} value={reason} onChange={event => { setReason(event.target.value); mutation.reset(); }} placeholder="مثلاً اطلاعات کافی نیست یا با استاندارد همخوانی ندارد" disabled={mutation.isPending}/></label>
      {error && <p className="knowledge-error" role="alert">{error}</p>}
      <div className="row wrap"><Button type="submit" className="approval-danger" disabled={mutation.isPending}>ثبت رد نسخه</Button><Button disabled={mutation.isPending} onClick={close}>انصراف</Button></div>
    </form> : <div className="stack">
      <div className="row wrap"><span className="pill teal">{doc.product}</span><span className="knowledge-status status-pending">در انتظار مدیر</span></div>
      <div className="notice"><User size={18} aria-hidden="true"/><span>ثبت‌کننده: {doc.uploader} · نسخه پیشنهادی <bdi>v{version.v}</bdi> · تاریخ {version.date}</span></div>
      <div className="approval-version-pair"><div className="card pad"><strong>نسخه فعلی</strong><h2>{current ? <bdi>v{current.v}</bdi> : "—"}</h2><p className="mini">{current?.note ?? "سند هنوز نسخه منتشرشده ندارد"}</p></div><div className="card pad approval-proposed"><strong>نسخه جدید</strong><h2><bdi>v{version.v}</bdi></h2><p className="mini">{version.note}</p></div></div>
      <div className="notice approval-warning"><TriangleAlert size={18} aria-hidden="true"/><span>تصمیم مدیر در همین مرورگر ذخیره می‌شود؛ متن و نام فایل را بررسی کن. اسناد بدون متن در بازیابی پاسخ استفاده نمی‌شوند.</span></div>
      <div><h3>متن نسخه پیشنهادی</h3>{version.filename && <p className="mini">فایل: <bdi>{version.filename}</bdi> (فایل اصلی ذخیره نشده است)</p>}{version.content.trim() ? <div className="doc-body">{version.content}</div> : <div className="notice approval-warning">این نسخه متن قابل بازیابی ندارد؛ انتشار فقط وضعیت اطلاعات سند را تغییر می‌دهد.</div>}</div>
      <label className="knowledge-field"><span>یادداشت تأیید (اختیاری)</span><textarea rows={3} maxLength={500} value={note} onChange={event => { setNote(event.target.value); mutation.reset(); }} placeholder="دلیل تأیید یا نکته بررسی" disabled={mutation.isPending}/></label>
      {error && <p className="knowledge-error" role="alert">{error}</p>}
      <div className="row wrap"><Button variant="primary" disabled={mutation.isPending} onClick={() => mutation.mutate({ decision: "approve", reviewNote: note })}><Check size={17} aria-hidden="true"/> تأیید و انتشار</Button><Button className="approval-danger" disabled={mutation.isPending} onClick={() => { mutation.reset(); setRejecting(true); }}><X size={17} aria-hidden="true"/> رد با ذکر دلیل</Button></div>
    </div>}
  </DialogContent>;
}
