import { useState } from "react";
import { Upload } from "lucide-react";
import { ChatDraftPage } from "@/features/chat/ui/chat-draft-page";
import { CodeDocumentsPanel } from "./code-documents-panel";
import "./code.css";

type CodeMode = "chat" | "file";

const modes = [
  { id: "chat", title: "کاوش در کد", description: "چت زنده، منابع دانش و تاریخچه مکالمات", icon: null, tone: "purple" },
  { id: "file", title: "آپلود فایل", description: "مدیریت و بارگذاری فایل‌های سورس‌کد", icon: Upload, tone: "teal" },
] as const;

export function CodePage() {
  const [mode, setMode] = useState<CodeMode>("chat");

  return <div className="code-page stack">
    <header className="code-page-head">
      <div><h1>از کد بپرس</h1></div>
    </header>
    <section className="code-tab-list" aria-label="روش تعامل با هوژان">
      {modes.map(({ id, title, description, icon: Icon, tone }) => <button
        key={id}
        type="button"
        className={`code-tab ${mode === id ? "active" : ""}`}
        aria-pressed={mode === id}
        onClick={() => setMode(id)}
      >
        <span className={`icon-bg ${tone}`}>{Icon ? <Icon size={24} aria-hidden="true" /> : <img src="/code-explore.svg" alt="" width={30} height={30} />}</span>
        <span><strong>{title}</strong><small>{description}</small></span>
      </button>)}
    </section>
    {mode === "chat"
      ? <div className="code-chat-fullwidth"><ChatDraftPage embedded sourceType="code" /></div>
      : <section className="code-fullwidth-panel" aria-label="فایل‌های سورس‌کد">
          <CodeDocumentsPanel embedded />
        </section>}
  </div>;
}
