import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CHAT_QUERY_KEY, chatRepository } from "@/features/chat/api/chat-repository";
import { ChatSourceField } from "@/features/chat/ui/chat-source-field";
import { MAX_QUESTION_LENGTH } from "@/features/dashboard/model/dashboard";
import { products } from "@/features/knowledge/model/knowledge";
import type { SelectedSource } from "@/features/knowledge/ui/source-picker";
import { demoTeams, teamPerson } from "@/features/session/model/demo-people";
import { useSessionStore } from "@/features/session/model/session-store";
import { Button } from "@/shared/ui/button";

export function TeamQuestionForm({ prefill = "", onDone, onCancel }: { prefill?: string; onDone: () => void; onCancel: () => void }) {
  const client = useQueryClient();
  const from = useSessionStore((state) => state.teamContext);
  const fromPersonId = useSessionStore((state) => state.teamPersonId);
  const targets = demoTeams.filter((team) => team !== from);
  const [to, setTo] = useState(targets[0] ?? "");
  const [product, setProduct] = useState<string>(products[0]);
  const [question, setQuestion] = useState(prefill);
  const [sources, setSources] = useState<SelectedSource[]>([]);
  const mutation = useMutation({ mutationFn: () => chatRepository.escalate({ fromPersonId, to, product, question, questionSources: sources }), onSuccess: async () => {
    await Promise.all([client.invalidateQueries({ queryKey: CHAT_QUERY_KEY }), client.invalidateQueries({ queryKey: ["dashboard"] })]);
    toast.success("پرسش در صندوق تیم مقصد ثبت شد."); onDone();
  } });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }
  return <form className="knowledge-form" onSubmit={submit} noValidate>
    <div className="notice"><Users size={18} aria-hidden="true" /><span>فرستنده: <b>{teamPerson(fromPersonId)?.name}</b> · تیم <b>{from}</b></span></div>
    <div className="knowledge-form-grid">
      <label className="knowledge-field">تیم مقصد<select required value={to} onChange={(event) => setTo(event.target.value)}>{targets.map((team) => <option key={team}>{team}</option>)}</select></label>
      <label className="knowledge-field">محصول<select value={product} onChange={(event) => setProduct(event.target.value)}>{products.map((value) => <option key={value}>{value}</option>)}</select></label>

      <label className="knowledge-field knowledge-full">سؤال<textarea required maxLength={MAX_QUESTION_LENGTH} rows={4} value={question} placeholder="سؤال و زمینه لازم برای پاسخ را بنویس" onChange={(event) => setQuestion(event.target.value)} /></label>
    </div>
    <ChatSourceField label="پیوست سؤال (اختیاری)" value={sources} onChange={setSources} />
    {mutation.error && <p className="knowledge-error" role="alert">{mutation.error.message}</p>}
    <div className="knowledge-form-actions"><Button variant="primary" type="submit" disabled={mutation.isPending}><Send size={17} aria-hidden="true" /> ارسال به تیم</Button><Button disabled={mutation.isPending} onClick={onCancel}>انصراف</Button></div>
  </form>;
}
