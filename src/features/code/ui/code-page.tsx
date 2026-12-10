import { useAuthStore } from "@/features/session/model/auth-store";
import { workspaceRoleFor } from "@/features/session/model/workspace-role";
import { canAccess } from "@/features/session/model/permissions";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Upload } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { create } from "zustand";
import { captureRepository } from "@/features/capture/api/capture-repository";
import { blankCapture, type CaptureDraft } from "@/features/capture/model/capture";
import { FileMode } from "@/features/capture/ui/capture-page";
import { ChatDraftPage } from "@/features/chat/ui/chat-draft-page";
import "@/features/capture/ui/capture.css";
import "./code.css";

type CodeMode = "chat" | "file";
interface CodeCaptureState {
  draft: CaptureDraft;
  fileNote: string;
  resetKey: number;
  setDraft: (next: CaptureDraft | ((previous: CaptureDraft) => CaptureDraft)) => void;
  setFileNote: (value: string) => void;
  resetDraft: () => void;
}
const useCodeCapture = create<CodeCaptureState>((set) => ({
  draft: blankCapture(),
  fileNote: "",
  resetKey: 0,
  setDraft: (next) => set((previous) => ({ draft: typeof next === "function" ? next(previous.draft) : next })),
  setFileNote: (fileNote) => set({ fileNote }),
  resetDraft: () => set((previous) => ({
    draft: { ...blankCapture(), product: previous.draft.product },
    fileNote: "",
    resetKey: previous.resetKey + 1,
  })),
}));

// Keep drafts separated from Experience Capture and clear them on identity changes.
useAuthStore.subscribe((state, previous) => {
  if (state.session !== previous.session || state.organizationId !== previous.organizationId) {
    useCodeCapture.getState().resetDraft();
  }
});

const modes = [
  { id: "chat", title: "گفت‌وگو با هوژان", description: "چت زنده، منابع دانش و تاریخچه مکالمات", icon: MessageCircle, tone: "purple" },
  { id: "file", title: "آپلود فایل", description: "صوت، متن، PDF یا تصویر", icon: Upload, tone: "teal" },
] as const;

export function CodePage() {
  const { draft, fileNote, resetKey, setDraft, setFileNote, resetDraft } = useCodeCapture();
  const navigate = useNavigate();
  const client = useQueryClient();
  const role = useAuthStore((state) => workspaceRoleFor(state.session, state.organizationId));
  const save = useMutation({
    mutationFn: (input: CaptureDraft) => captureRepository.save(input),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["knowledge"] }),
        client.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      resetDraft();
      toast.success("تجربه ثبت شد و برای بررسی مدیر ارسال شد.");
      if (canAccess(role, "docs")) navigate("/docs");
    },
  });
  const busy = save.isPending;
  function changeMode(mode: CodeMode) { setDraft({ ...draft, mode }); save.reset(); }

  return <div className="code-page stack">
    <header className="code-page-head"><div><span className="overline">هوژان / عضو تیم</span><h1>پرسش از سورس کد</h1><p>به‌جای پنل پیچیده تحلیل کد، سؤال بپرس و در صورت نیاز فایل و متد منبع را باز کن.</p></div><span className="pill code-gold">خروجی نمونه</span></header>
    <section className="code-hero"><span className="code-hero-icon"><CodeXml size={27} aria-hidden="true" /></span><div className="code-hero-copy"><h2>کد چه کاری انجام می‌دهد؟</h2><p>پرسش ساده، پاسخ قابل‌فهم، و یک دکمه برای دیدن شواهد فنی.</p></div></section>
    <section className="card pad-lg"><div className="card-head"><div><h2 className="code-section-title"><MessageCircle size={20} aria-hidden="true" /> چه چیزی از کد می‌خواهی بدانی؟</h2><p className="code-section-hint">یکی از نمونه‌ها را انتخاب کن؛ تحلیل واقعی پس از اتصال Git در Agent Studio فعال خواهد شد.</p></div></div>
      <div className="code-chips">{scenarios.map((scenario) => <button type="button" className={`code-chip ${state.scenario === scenario ? "active" : ""}`} aria-pressed={state.scenario === scenario} key={scenario} onClick={() => select(scenario)}>{codeCases[scenario].name}</button>)}</div>
      <form className="code-question-form" onSubmit={analyze}><input aria-label="سؤال از کد" value={draft} onChange={(event) => setDraft(event.target.value)} /><Button variant="primary" type="submit"><Sparkles size={18} aria-hidden="true" /> تحلیل نمونه</Button></form>
    </section>
    {draft.mode === "chat" ? <div className="code-chat-fullwidth"><ChatDraftPage embedded /></div>
      : <section className="card capture-panel code-fullwidth-panel" key={`file-${resetKey}`}>
        <FileMode draft={draft} update={setDraft} busy={busy} note={fileNote} setNote={setFileNote} actionLabel="افزودن اطلاعات فایل" />
        {save.error && <p className="knowledge-error" role="alert">{save.error.message}</p>}
      </section>}
  </div>;
}
