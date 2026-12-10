import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { statusLabels } from "@/features/knowledge/model/knowledge";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
export const CATALOG_SNAPSHOT_KEY = ["knowledge", "local-snapshot"] as const;

// Keep references bound to the recorded revision, even if a newer one is published later.
export function SourceReferenceLinks({ sources }: { sources: readonly { id: string; version: string }[] }) {
  const query = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list(), enabled: sources.length > 0 });
  if (!sources.length) return null;
  if (query.isPending) return <p className="mini">در حال دریافت منابع…</p>;
  if (query.isError) return <p className="mini">دریافت منابع ناموفق بود. <Button size="sm" onClick={() => { void query.refetch(); }}>تلاش مجدد</Button></p>;
  const docs = query.data ?? [];
  const refs = [...new Map(sources.map((source) => [JSON.stringify([source.id, source.version]), source])).values()];
  return <div className="row wrap">{refs.map((source) => {
    const doc = docs.find((item) => item.id === source.id);
    const version = doc?.versions.find((item) => item.v === source.version && (item.status === "published" || item.status === "archived"));
    if (!doc || !version) return <span key={JSON.stringify([source.id, source.version])} className="mini">منبع یا نسخه موجود نیست.</span>;
    return <Dialog key={JSON.stringify([source.id, source.version])}><DialogTrigger asChild><Button size="sm"><FileText size={14} aria-hidden="true" /> {doc.title} · <bdi>v{version.v}</bdi></Button></DialogTrigger><DialogContent title={doc.title} description={`نسخه ${version.v} · ${doc.product}`}><div className="row wrap"><span className={`knowledge-status status-${version.status}`}>{statusLabels[version.status]}</span><span className="pill">{version.date}</span></div><p className="mini">{version.note}</p><div className="doc-body">{version.content || "متن قابل نمایش ثبت نشده؛ فقط مشخصات سند موجود است."}</div></DialogContent></Dialog>;
  })}</div>;
}
