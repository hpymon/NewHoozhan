import { useState } from "react";
import { MessageCircle, Upload } from "lucide-react";
import { ChatDraftPage } from "@/features/chat/ui/chat-draft-page";
import { CodeDocumentsPanel } from "./code-documents-panel";
import "./code.css";

type CodeMode = "chat" | "file";

const modes = [
  { id: "chat", title: "گفت‌وگو با هوژان", description: "چت زنده، منابع دانش و تاریخچه مکالمات", icon: MessageCircle, tone: "purple" },
  { id: "file", title: "آپلود فایل", description: "مدیریت و بارگذاری فایل‌های سورس‌کد", icon: Upload, tone: "teal" },
] as const;

export function CodePage() {
  const [mode, setMode] = useState<CodeMode>("chat");

  return <div className="code-page stack">
    <header className="code-page-head">
      <div><span className="overline">هوژان / عضو تیم</span><h1>پرسش از سورس کد</h1></div>
    </header>
    <section className="code-tab-list" aria-label="روش تعامل با هوژان">
      {modes.map(({ id, title, description, icon: Icon, tone }) => <button
        key={id}
        type="button"
        className={`code-tab ${mode === id ? "active" : ""}`}
        aria-pressed={mode === id}
        onClick={() => setMode(id)}
      >
        <span className={`icon-bg ${tone}`}><Icon size={24} aria-hidden="true" /></span>
        <span><strong>{title}</strong><small>{description}</small></span>
      </button>)}
    </section>
    {mode === "chat"
      ? <div className="code-chat-fullwidth"><ChatDraftPage embedded /></div>
      : <section className="code-fullwidth-panel" aria-label="فایل‌های سورس‌کد">
          <CodeDocumentsPanel embedded />
        </section>}
  </div>;
}
