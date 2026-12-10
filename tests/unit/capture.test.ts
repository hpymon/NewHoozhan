import { describe, expect, it } from "vitest";
import { createCaptureRepository } from "@/features/capture/api/capture-repository";
import { advanceCapture, applyFile, blankCapture, countCaptures, parseTask, skipCapture, taskSample, validateCaptureFile, type CaptureDraft } from "@/features/capture/model/capture";
import { demoSeed } from "@/features/dashboard/model/demo-data";
import { createKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
function fixture() {
  const values = new Map<string, string>(); let sequence = 0;
  const storage = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } });
  const meta = () => ({ id: `capture-${++sequence}`, date: "۱۴۰۵/۰۹/۱۵", uploader: "مریم محمدی" });
  const knowledge = createKnowledgeRepository(storage, () => demoSeed.documents, meta);
  return { knowledge, capture: createCaptureRepository(knowledge, meta) };
}
describe("V24 experience capture", () => {
  it("advances five guided questions and skips only the optional last two", () => {
    let draft = blankCapture(); expect(skipCapture(draft).index).toBe(0); expect(advanceCapture(draft, " ").index).toBe(0);
    for (const answer of ["مشکل", "سناریو", "راه حل"]) draft = advanceCapture(draft, answer);
    expect(draft.index).toBe(3); draft = skipCapture(skipCapture(draft)); expect(draft.index).toBe(5); expect(draft.values).toEqual(["مشکل", "سناریو", "راه حل", "", ""]);
  });
  it("extracts labelled task text without inventing a missing solution", () => {
    expect(parseTask(taskSample, "RITS-999")[4]).toBe("RITS-999"); expect(parseTask(taskSample, "")[2]).toContain("قبل از ثبت درخواست");
    expect(parseTask("توضیح بدون راه حل", "")[2]).toBe(""); expect(parseTask("متن RITS-123", "")[4]).toBe("RITS-123");
  });
  it("accepts audio metadata and file notes but rejects invalid or oversized files", () => {
    expect(applyFile(blankCapture().values, "meeting.mp3", "جلسه بررسی")).toEqual(["جلسه بررسی", "", "", "meeting.mp3", ""]);
    expect(validateCaptureFile("meeting.mp3", 1024, "audio/mpeg")).toBeUndefined(); expect(validateCaptureFile("bad.exe", 1024, "application/octet-stream")).toBeDefined(); expect(validateCaptureFile("large.mp3", 11 * 1024 * 1024, "audio/mpeg")).toBeDefined();
  });
  it("rejects missing solution and pending source references without writing a document", async () => {
    const { capture, knowledge } = fixture(); const initial = (await knowledge.list()).length;
    const draft: CaptureDraft = { ...blankCapture(), values: ["مشکل", "", "", "", ""] };
    await expect(capture.save(draft)).rejects.toThrow(/راه‌حل/);
    await expect(capture.save({ ...draft, values: ["مشکل", "", "راه حل", "", ""], sources: [{ id: "d1", version: "1.1" }] })).rejects.toThrow(/منابع/);
    expect(await knowledge.list()).toHaveLength(initial);
  });
  it("persists a pending version with filename and exact references, counted once and not selectable", async () => {
    const { capture, knowledge } = fixture();
    const doc = await capture.save({ ...blankCapture(), mode: "file", values: ["مشکل", "", "راه حل", "meeting.mp3", "RITS-123"], attachment: "meeting.mp3", sources: [{ id: "d1", version: "1.0" }] });
    const catalog = await knowledge.list(); expect(catalog.find((entry) => entry.id === doc.id)).toMatchObject({ title: "تجربه: مشکل", tags: ["RITS-123"], versions: [{ status: "pending", filename: "meeting.mp3", relatedSources: [{ id: "d1", version: "1.0" }] }] });
    expect(countCaptures(catalog)).toBe(1); expect((await knowledge.sources()).some((source) => source.id === doc.id)).toBe(false);
  });
});
