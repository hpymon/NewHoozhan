import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bot, History, MessageCircle, Plus, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { MAX_QUESTION_LENGTH } from "@/features/dashboard/model/dashboard";
import { suggestedQuestions } from "@/features/dashboard/model/demo-data";
import type { SelectedSource } from "@/features/knowledge/ui/source-picker";
import { Button } from "@/shared/ui/button";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { createAiConversation, fetchAiConversation, fetchAiConversations, streamAiMessage, type AiMessage } from "../api/ai-conversations";
import { fetchChatFolders } from "../api/chat-folders";
import { fetchChatDocuments } from "../api/chat-documents";
import { ChatDocumentSourceField } from "./chat-document-source-field";
import "./chat.css";

export function ChatDraftPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const recentQuery = useQuery({ queryKey: ["chat", "ai-conversations", 1], queryFn: ({ signal }) => fetchAiConversations(signal) });
  const foldersQuery = useQuery({ queryKey: ["chat", "folders", 1], queryFn: ({ signal }) => fetchChatFolders(signal) });
  const [product, setProduct] = useState("all");
  const [folderChosen, setFolderChosen] = useState(false);
  const documentsQuery = useQuery({ queryKey: ["chat", "documents", 1, product], queryFn: ({ signal }) => fetchChatDocuments(product, signal), enabled: folderChosen && !conversationId });
  const [sources, setSources] = useState<SelectedSource[]>([]);
  const [question, setQuestion] = useState("");
  const [pendingMessages, setPendingMessages] = useState<AiMessage[]>([]);
  const [pendingConversationId, setPendingConversationId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const historyQuery = useQuery({
    queryKey: ["chat", "ai-conversation", conversationId],
    queryFn: ({ signal }) => fetchAiConversation(conversationId!, signal),
    enabled: Boolean(conversationId),
    retry: 1,
  });
  const showingPending = Boolean(conversationId && pendingConversationId === conversationId);
  const messages = showingPending ? pendingMessages : conversationId ? historyQuery.data ?? [] : [];
  useEffect(() => { if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight; }, [messages]);
  useEffect(() => () => controllerRef.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;
    setSending(true);
    setError(null);
    setQuestion("");
    const controller = new AbortController();
    controllerRef.current = controller;
    let id = conversationId;
    try {
      if (!id) {
        // An empty array is intentional when no documents were selected.
        id = await createAiConversation(sources.map((source) => source.id));
        if (controller.signal.aborted) return;
        void queryClient.invalidateQueries({ queryKey: ["chat", "ai-conversations", 1] });
        setPendingConversationId(id);
        setPendingMessages([]);
        navigate(`/chat/${encodeURIComponent(id)}`);
      }
      const targetId = id;
      setPendingConversationId(targetId);
      setPendingMessages((previous) => {
        const current = pendingConversationId === targetId ? previous : historyQuery.data ?? [];
        return [...current, { id: `user-${Date.now()}`, role: "user", content: text }, { id: `assistant-${Date.now()}`, role: "assistant", content: "" }];
      });
      await streamAiMessage(targetId, text, (delta) => {
        setPendingMessages((previous) => previous.map((item, index) => index === previous.length - 1 && item.role === "assistant" ? { ...item, content: item.content + delta } : item));
      }, controller.signal);
      void queryClient.invalidateQueries({ queryKey: ["chat", "ai-conversations", 1] });
      await queryClient.invalidateQueries({ queryKey: ["chat", "ai-conversation", targetId] });
      // Prefer the server's persisted history after streaming ends.
      const persisted = await fetchAiConversation(targetId, controller.signal);
      if (persisted.length) {
        queryClient.setQueryData(["chat", "ai-conversation", targetId], persisted);
        setPendingConversationId(null);
        setPendingMessages([]);
      }
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "ارسال پیام ناموفق بود.");
        setQuestion(text);
      }
    } finally {
      busyRef.current = false;
      setSending(false);
      controllerRef.current = null;
      inputRef.current?.focus();
    }
  }
  function newConversation() {
    if (sending) return;
    setPendingMessages([]);
    setPendingConversationId(null);
    setQuestion("");
    setSources([]);
    setProduct("all");
    setFolderChosen(false);
    setError(null);
    navigate("/chat");
  }
  return <div className="chat-page">
    <header className="chat-heading"><div><h1>از هوژان بپرس</h1><p className="muted">سؤال خود را بپرس و پاسخ را به‌صورت زنده دریافت کن.</p></div><Button onClick={newConversation} disabled={sending}><Plus size={17} aria-hidden="true" /> گفت‌وگوی جدید</Button></header>
    <div className="chat-columns"><section className="card chat-panel">
      <div className="card-head chat-card-head"><div><h2 className="row"><MessageCircle size={20} aria-hidden="true" /> گفت‌وگو با هوژان</h2><p className="mini">{conversationId ? `شناسه گفت‌وگو: ${conversationId}` : "گفت‌وگوی جدید با ارسال اولین سؤال ساخته می‌شود."}</p></div></div>
      {!conversationId && <><div className="knowledge-form-grid"><label className="knowledge-field knowledge-full">محدوده محصول<select value={product} onChange={(event) => { setProduct(event.target.value); setSources([]); setFolderChosen(true); }} disabled={foldersQuery.isPending || foldersQuery.isError}><option value="all">همه محصولات</option>{foldersQuery.data?.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>{foldersQuery.isPending && <p className="mini" role="status">در حال دریافت محصولات...</p>}{foldersQuery.isError && <div className="knowledge-error" role="alert">دریافت محدوده محصولات ناموفق بود. <button type="button" onClick={() => { void foldersQuery.refetch(); }}>تلاش مجدد</button></div>}</div><ChatDocumentSourceField documents={documentsQuery.data ?? []} isLoading={documentsQuery.isPending && folderChosen} isError={documentsQuery.isError} hasSelectedFolder={folderChosen} onRetry={() => { void documentsQuery.refetch(); }} value={sources} onChange={setSources} /></>}
      <div className="chat-frame" ref={threadRef} role="log" aria-label="گفت‌وگو" aria-live="polite">
        {conversationId && historyQuery.isPending && !showingPending ? <LoadingState /> : conversationId && historyQuery.isError && !showingPending ? <ErrorState onRetry={() => { void historyQuery.refetch(); }} /> : messages.length ? messages.map((message) => <div className={`chat-bubble ${message.role === "user" ? "chat-me" : ""}`} key={message.id}><div className="row"><strong>{message.role === "user" ? "شما" : <><Bot size={17} aria-hidden="true" /> هوژان</>}</strong></div><p style={{ whiteSpace: "pre-wrap" }}>{message.content || (sending && message.role === "assistant" ? "در حال پاسخ‌گویی..." : "")}</p></div>) : <div className="chat-empty"><MessageCircle size={40} aria-hidden="true" /><strong>گفت‌وگو را از یک سؤال شروع کن</strong><p>در صورت انتخاب نکردن سند نیز می‌توانی گفت‌وگو را شروع کنی.</p></div>}
      </div>
      <form className="chat-form" noValidate onSubmit={(event) => { void submit(event); }}><input ref={inputRef} aria-label="سؤال" name="question" value={question} disabled={sending || (Boolean(conversationId) && historyQuery.isPending && !showingPending)} onChange={(event) => { setQuestion(event.target.value); setError(null); }} maxLength={MAX_QUESTION_LENGTH} placeholder="سؤالت را بنویس..." autoComplete="off" /><Button variant="primary" type="submit" disabled={sending || !question.trim() || (Boolean(conversationId) && historyQuery.isPending && !showingPending)}><Send size={17} aria-hidden="true" /> {sending ? "در حال دریافت پاسخ..." : "ارسال سؤال"}</Button></form>
      {error && <div className="knowledge-error" role="alert">{error}</div>}
    </section><div className="stack chat-side"><section className="card pad"><div className="card-head"><div><h2 className="row"><Sparkles size={19} aria-hidden="true" /> پیشنهاد سؤال</h2><p className="mini">برای شروع سریع‌تر یکی را انتخاب کن.</p></div></div><div className="chat-suggestions">{suggestedQuestions.map((value) => <button type="button" className="chat-question-card" key={value} disabled={sending} onClick={() => { setQuestion(value); setError(null); inputRef.current?.focus(); }}>{value}<ArrowLeft size={16} aria-hidden="true" /></button>)}</div></section><section className="card pad chat-recent"><div className="card-head"><div><h2 className="row"><History size={19} aria-hidden="true" /> آخرین مکالمات</h2><p className="mini">برای ادامه، یک گفت‌وگوی قبلی را انتخاب کن.</p></div></div>
      {recentQuery.isPending ? <p className="mini" role="status">در حال دریافت مکالمات...</p> : recentQuery.isError ? <div className="knowledge-error" role="alert">دریافت مکالمات ناموفق بود. <button type="button" onClick={() => { void recentQuery.refetch(); }}>تلاش مجدد</button></div> : recentQuery.data?.length ? <div className="chat-recent-list">{recentQuery.data.map((item) => <button key={item.id} type="button" className={`chat-recent-item${conversationId === item.id ? " is-active" : ""}`} aria-current={conversationId === item.id ? "page" : undefined} disabled={sending} onClick={() => { if (conversationId === item.id) return; setPendingConversationId(null); setPendingMessages([]); setError(null); navigate(`/chat/${encodeURIComponent(item.id)}`); }}><MessageCircle size={16} aria-hidden="true" /><span className="chat-recent-copy"><strong>{item.title}</strong>{item.updatedAt && !Number.isNaN(Date.parse(item.updatedAt)) && <small>{new Date(item.updatedAt).toLocaleDateString("fa-IR")}</small>}</span><ArrowLeft size={15} aria-hidden="true" /></button>)}</div> : <p className="mini">هنوز مکالمه‌ای ثبت نشده است.</p>}
    </section></div></div>
  </div>;
}
