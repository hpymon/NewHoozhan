import {useQuery, useQueryClient} from "@tanstack/react-query";
import {ArrowLeft, Bot, ChevronDown, History, MessageCircle, Plus, Send} from "lucide-react";
import {useEffect, useRef, useState, type FormEvent} from "react";
import {useLocation, useNavigate, useParams, useSearchParams} from "react-router";
import {MAX_QUESTION_LENGTH} from "@/features/dashboard/model/dashboard";
import type {SelectedSource} from "@/features/knowledge/ui/source-picker";
import {Button} from "@/shared/ui/button";
import {ErrorState, LoadingState} from "@/shared/ui/state";
import {createAiConversation, fetchAiConversation, fetchAiConversations, streamAiMessage, type AiStreamEvent, type AiMessage} from "@/features/chat/api/ai-conversations";
import {fetchChatFolders} from "@/features/chat/api/chat-folders";
import {fetchChatDocuments, type ChatDocument} from "../api/chat-documents";
import {fetchChatCodes} from "../api/chat-codes";
// @ts-ignore
import {ChatDocumentSourceField} from "./chat-document-source-field";
import "./chat.css";


/** Highlight parenthesized text in assistant responses, including both parentheses. */
function renderAssistantText(content: string) {
    const parts = content.split(/(\([^()]*\)|（[^（）]*）)/g);
    return parts.map((part, index) =>
        /^(?:\([^()]*\)|（[^（）]*）)$/.test(part)
            ? <span className="chat-parenthetical" key={index}>{part}</span>
            : part
    );
}

type ChatSourcesFetcher = (folderId: string, signal: AbortSignal) => Promise<ChatDocument[]>;

export function ChatDraftPage({embedded = false, fetchSources = fetchChatDocuments}: {
    embedded?: boolean;
    fetchSources?: ChatSourcesFetcher;
}) {
    const {conversationId: routeConversationId} = useParams<{ conversationId?: string }>();
    const [searchParams] = useSearchParams();
    const conversationId = embedded ? (searchParams.get("conversationId") || undefined) : routeConversationId;
    const navigate = useNavigate();
    const {pathname} = useLocation();
    // Resolve by route as well as embedded mode: /code must never fetch /documents.
    const isCodeChat = embedded || pathname === "/code" || pathname.startsWith("/code/");
    // Preserve the mounted chat (and its active streaming request) when changing conversation URLs.
    const navigateToConversation = (id?: string) => navigate(
        embedded
            ? (id ? `/code?conversationId=${encodeURIComponent(id)}` : "/code")
            : (id ? `/chat/${encodeURIComponent(id)}` : "/chat")
    );
    const queryClient = useQueryClient();
    const recentQuery = useQuery({
        queryKey: ["chat", "ai-conversations", 1],
        queryFn: ({signal}) => fetchAiConversations(signal)
    });
    const foldersQuery = useQuery({queryKey: ["chat", "folders", 1], queryFn: ({signal}) => fetchChatFolders(signal)});
    const [product, setProduct] = useState("all");
    const [folderChosen, setFolderChosen] = useState(false);
    const documentsQuery = useQuery({
        queryKey: ["chat", isCodeChat ? "codes" : "documents", 1, product],
        queryFn: ({signal}) => isCodeChat ? fetchChatCodes(product, signal) : fetchSources(product, signal),
        enabled: folderChosen && !conversationId,
    });
    const [sources, setSources] = useState<SelectedSource[]>([]);
    const [question, setQuestion] = useState("");
    const [pendingMessages, setPendingMessages] = useState<AiMessage[]>([]);
    const [pendingConversationId, setPendingConversationId] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [streamEvents, setStreamEvents] = useState<AiStreamEvent[]>([]);
    const [streamOpen, setStreamOpen] = useState(true);
    const [streamTokenCount, setStreamTokenCount] = useState(0);
    const [recentTokens, setRecentTokens] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const threadRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<AbortController | null>(null);
    const busyRef = useRef(false);
    const historyQuery = useQuery({
        queryKey: ["chat", "ai-conversation", conversationId],
        queryFn: ({signal}) => fetchAiConversation(conversationId!, signal),
        enabled: Boolean(conversationId),
        retry: 1,
    });
    const showingPending = Boolean(conversationId && pendingConversationId === conversationId);
    const messages = showingPending ? pendingMessages : conversationId ? historyQuery.data ?? [] : [];
    useEffect(() => {
        if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }, [messages]);
    useEffect(() => () => controllerRef.current?.abort(), []);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const text = question.trim();
        if (!text || busyRef.current) return;
        busyRef.current = true;
        setSending(true);
        setError(null);
        setStreamEvents([]);
        setStreamOpen(true);
        setStreamTokenCount(0);
        setRecentTokens([]);
        setQuestion("");
        const controller = new AbortController();
        controllerRef.current = controller;
        let id = conversationId;
        try {
            if (!id) {
                // An empty array is intentional when no documents were selected.
                id = await createAiConversation(sources.map((source) => source.id), text);
                if (controller.signal.aborted) return;
                void queryClient.invalidateQueries({queryKey: ["chat", "ai-conversations", 1]});
                // @ts-ignore
              setPendingConversationId(id);
                setPendingMessages([]);
                navigateToConversation(id);
            }
            const targetId = id;
            // @ts-ignore
            setPendingConversationId(targetId);
            setPendingMessages((previous) => {
                const current = pendingConversationId === targetId ? previous : historyQuery.data ?? [];
                return [...current, {
                    id: `user-${Date.now()}`,
                    role: "user",
                    content: text
                }, {id: `assistant-${Date.now()}`, role: "assistant", content: ""}];
            });
            // @ts-ignore
            await streamAiMessage(targetId, text, (event) => {
                if (event.type === "token") {
                    setStreamTokenCount((count) => count + 1);
                    setRecentTokens((previous) => [...previous.slice(-2), event.text]);
                    setPendingMessages((previous) => previous.map((item, index) => index === previous.length - 1 && item.role === "assistant" ? {
                        ...item,
                        content: item.content + event.text
                    } : item));
                }
                if (event.type === "connected" || event.type === "sources" || event.type === "done") {
                    setStreamEvents((previous) => [...previous, event]);
                    if (event.type === "done") setStreamOpen(false);
                }
            }, controller.signal);
            void queryClient.invalidateQueries({queryKey: ["chat", "ai-conversations", 1]});
            await queryClient.invalidateQueries({queryKey: ["chat", "ai-conversation", targetId]});
            // Prefer the server's persisted history after streaming ends.
            const persisted = await fetchAiConversation(targetId, controller.signal);
            if (persisted.length) {
                queryClient.setQueryData(["chat", "ai-conversation", targetId], persisted);
                // Keep the collapsed event panel on the last saved answer until another message is sent.
                setPendingMessages(persisted);
            }
        } catch (caught) {
            if (!controller.signal.aborted) {
                setStreamEvents([]);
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
        setStreamEvents([]);
        setQuestion("");
        setSources([]);
        setProduct("all");
        setFolderChosen(false);
        setError(null);
        navigateToConversation();
    }

    // @ts-ignore
  // @ts-ignore
  // @ts-ignore
  // @ts-ignore
  // @ts-ignore
  // @ts-ignore
  return <div className="chat-page">
        <header className="chat-heading">{!embedded &&
            <div><h1>از هوژان بپرس</h1><p className="muted">سؤال خود را بپرس و پاسخ را به‌صورت زنده دریافت کن.</p>
            </div>}<Button onClick={newConversation} disabled={sending}><Plus size={17} aria-hidden="true"/> گفت‌وگوی
            جدید</Button></header>
        <div className="chat-columns">
            <section className="card chat-panel">
                <div className="card-head chat-card-head">
                    <div><h2 className="row"><MessageCircle size={20} aria-hidden="true"/> گفت‌وگو با هوژان</h2><p
                        className="mini">{conversationId ? `شناسه گفت‌وگو: ${conversationId}` : "گفت‌وگوی جدید با ارسال اولین سؤال ساخته می‌شود."}</p>
                    </div>
                </div>
                {!conversationId && <>
                    <div className="knowledge-form-grid"><label className="knowledge-field knowledge-full">محدوده
                        محصول<select value={product} onChange={(event) => {
                            setProduct(event.target.value);
                            setSources([]);
                            setFolderChosen(true);
                        }} disabled={foldersQuery.isPending || foldersQuery.isError}>
                            <option value="all">همه محصولات</option>
                            {foldersQuery.data?.map((folder) => <option key={folder.id}
                                                                        value={folder.id}>{folder.name}</option>)}
                        </select></label>{foldersQuery.isPending &&
                        <p className="mini" role="status">در حال دریافت محصولات...</p>}{foldersQuery.isError &&
                        <div className="knowledge-error" role="alert">دریافت محدوده محصولات ناموفق بود. <button
                            type="button" onClick={() => {
                            void foldersQuery.refetch();
                        }}>تلاش مجدد</button></div>}</div>
                    <ChatDocumentSourceField documents={documentsQuery.data ?? []}
                                             isLoading={documentsQuery.isPending && folderChosen}
                                             isError={documentsQuery.isError} hasSelectedFolder={folderChosen}
                                             onRetry={() => {
                                                 void documentsQuery.refetch();
                                             }} value={sources} onChange={setSources}/></>}
                <div className="chat-frame" ref={threadRef} role="log" aria-label="گفت‌وگو" aria-live="polite">
                    {conversationId && historyQuery.isPending && !showingPending ?
                        <LoadingState/> : conversationId && historyQuery.isError && !showingPending ?
                            <ErrorState onRetry={() => {
                                void historyQuery.refetch();
                            }}/> : messages.length ? messages.map((message) => <div
                                    className={`chat-bubble ${message.role === "user" ? "chat-me" : ""}`} key={message.id}>
                                    <div className="row"><strong>{message.role === "user" ? "شما" : <><Bot size={17}
                                                                                                           aria-hidden="true"/> هوژان</>}</strong>
                                    </div>
                                    <p style={{whiteSpace: "pre-wrap"}}>{message.role === "assistant" ? renderAssistantText(message.content || (sending ? "در حال پاسخ‌گویی..." : "")) : message.content}</p>{showingPending && streamEvents.length > 0 && message.role === "assistant" && messages[messages.length - 1]?.id === message.id &&
                                    <div className="chat-stream-live">
                                        <button className="chat-stream-toggle" type="button"
                                                onClick={() => setStreamOpen((open) => !open)} aria-expanded={streamOpen}>
                                            <span
                                                className={`chat-stream-pulse${streamEvents.some((entry) => entry.type === "done") ? " is-done" : ""}`}
                                                aria-hidden="true"/>
                                            <span>{streamEvents.some((entry) => entry.type === "done") ? "پاسخ کامل شد" : streamTokenCount > 0 ? "در حال تولید پاسخ" : streamEvents.some((entry) => entry.type === "sources") ? "منابع پاسخ دریافت شد" : "جریان پاسخ برقرار شد"}</span>
                                            <span
                                                className="chat-stream-count">{streamTokenCount > 0 ? `${streamTokenCount.toLocaleString("fa-IR")} بخش متن` : ""}</span>
                                            <ChevronDown size={16}
                                                         className={`chat-stream-chevron${streamOpen ? " is-open" : ""}`}
                                                         aria-hidden="true"/>
                                        </button>
                                        <div className={`chat-stream-events${streamOpen ? " is-open" : ""}`}>
                                            <div className="chat-stream-events-inner" role="log"
                                                 aria-label="رویدادهای زنده پاسخ">
                                                {streamEvents.map((entry, index) => entry.type === "connected" ?
                                                    <div key={`connected-${index}`} className="chat-stream-event"><span
                                                        className="chat-stream-event-tag">HTTP 200</span><span>جریان EventStream باز شد</span>
                                                    </div> : entry.type === "sources" ?
                                                        <div key={`sources-${index}`} className="chat-stream-event"><span
                                                            className="chat-stream-event-tag">sources</span><span>{`${entry.count.toLocaleString("fa-IR")} منبع دریافت شد`}{entry.labels.length ? `: ${entry.labels.join("، ")}` : ""}</span>
                                                        </div> :
                                                        <div key={`done-${index}`} className="chat-stream-event"><span
                                                            className="chat-stream-event-tag">done</span><span>پایان دریافت پاسخ</span>
                                                        </div>)}
                                                {streamTokenCount > 0 && <div className="chat-stream-event"><span
                                                    className="chat-stream-event-tag">token</span><span>{`${streamTokenCount.toLocaleString("fa-IR")} قطعه دریافت شد`}{recentTokens.length ? ` — ${recentTokens.join("").slice(-150)}` : ""}</span>
                                                </div>}
                                            </div>
                                        </div>
                                    </div>}</div>) :
                                <div className="chat-empty"><MessageCircle size={40} aria-hidden="true"/><strong>گفت‌وگو
                                    را از یک سؤال شروع کن</strong><p>در صورت انتخاب نکردن سند نیز می‌توانی گفت‌وگو را
                                    شروع کنی.</p></div>}
                </div>
                <form className="chat-form" noValidate onSubmit={(event) => {
                    void submit(event);
                }}><input ref={inputRef} aria-label="سؤال" name="question" value={question}
                          disabled={sending || (Boolean(conversationId) && historyQuery.isPending && !showingPending)}
                          onChange={(event) => {
                              setQuestion(event.target.value);
                              setError(null);
                          }} maxLength={MAX_QUESTION_LENGTH} placeholder="سؤالت را بنویس..." autoComplete="off"/><Button
                    variant="primary" type="submit"
                    disabled={sending || !question.trim() || (Boolean(conversationId) && historyQuery.isPending && !showingPending)}><Send
                    size={17} aria-hidden="true"/> {sending ? "در حال دریافت پاسخ..." : "ارسال سؤال"}</Button></form>
                {error && <div className="knowledge-error" role="alert">{error}</div>}
            </section>
            <aside className="chat-side">
                <section className="card pad chat-recent">
                    <div className="card-head">
                        <div><h2 className="row"><History size={19} aria-hidden="true"/> آخرین مکالمات</h2><p
                            className="mini">برای ادامه، یک گفت‌وگوی قبلی را انتخاب کن.</p></div>
                    </div>
                    {recentQuery.isPending ?
                        <p className="mini" role="status">در حال دریافت مکالمات...</p> : recentQuery.isError ?
                            <div className="knowledge-error" role="alert">دریافت مکالمات ناموفق بود. <button
                                type="button" onClick={() => {
                                void recentQuery.refetch();
                            }}>تلاش مجدد</button></div> : recentQuery.data?.length ?
                                <div className="chat-recent-list">{recentQuery.data.map((item) => <button key={item.id}
                                                                                                          type="button"
                                                                                                          className={`chat-recent-item${conversationId === item.id ? " is-active" : ""}`}
                                                                                                          aria-current={conversationId === item.id ? "page" : undefined}
                                                                                                          disabled={sending}
                                                                                                          onClick={() => {
                                                                                                              if (conversationId === item.id) return;
                                                                                                              setPendingConversationId(null);
                                                                                                              setPendingMessages([]);
                                                                                                              setStreamEvents([]);
                                                                                                              setError(null);
                                                                                                              navigateToConversation(item.id);
                                                                                                          }}>
                                    <MessageCircle size={16} aria-hidden="true"/><span
                                    className="chat-recent-copy"><strong>{item.title}</strong>{item.updatedAt && !Number.isNaN(Date.parse(item.updatedAt)) &&
                                    <small>{new Date(item.updatedAt).toLocaleDateString("fa-IR")}</small>}</span><ArrowLeft
                                    size={15} aria-hidden="true"/></button>)}</div> :
                                <p className="mini">هنوز مکالمه‌ای ثبت نشده است.</p>}
                </section>
            </aside>
        </div>
    </div>;
}
