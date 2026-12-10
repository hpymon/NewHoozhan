import { describe, expect, it } from "vitest";
import { codeCases, initialCodeState, selectCodePreset, submitCodeQuestion, toggleCodeEvidence, codeReference, copyCodeReference } from "@/features/code/model/code";

describe("V24 source code intelligence", () => {
  it("initially shows the actual accident sample and default question", () => {
    expect(initialCodeState()).toEqual({ scenario: "accident", question: "در ثبت حادثه قطعی چه کنترل‌هایی انجام می‌شود؟", evidence: false, noMatch: false });
    expect(codeCases.accident.commit).toBe("a7f3c9d");
  });
  it("matches normalized V24 keywords in their original precedence", () => {
    for (const [question, scenario] of [["حق بیمه پرونده حادثه", "premium"], ["پرداخت", "premium"], ["HaghBimeh", "premium"], ["پرونده حادثه", "claim"], [" CLAIM ", "claim"], ["حادثه تكراري", "accident"], ["ACCIDENT", "accident"]] as const) {
      expect(submitCodeQuestion(initialCodeState(), question)).toMatchObject({ scenario, noMatch: false });
    }
  });
  it("hides prior evidence on an unrelated or empty query", () => {
    const state = toggleCodeEvidence(selectCodePreset("claim"));
    for (const question of ["سلام", "  "]) {
      const result = submitCodeQuestion(state, question);
      expect(result).toMatchObject({ scenario: "claim", noMatch: true, evidence: false });
      expect(toggleCodeEvidence(result)).toBe(result);
    }
  });
  it("preset restores its question and new analysis closes technical details", () => {
    const state = selectCodePreset("premium");
    expect(state).toEqual({ scenario: "premium", question: "در محاسبه حق بیمه چه کنترل‌هایی انجام می‌شود؟", evidence: false, noMatch: false });
    expect(toggleCodeEvidence(state).evidence).toBe(true);
    expect(toggleCodeEvidence(toggleCodeEvidence(state)).evidence).toBe(false);
    expect(submitCodeQuestion(toggleCodeEvidence(state), "claim").evidence).toBe(false);
  });
  it("references preserve file, method, line range and commit", () => {
    expect(codeReference("accident")).toBe("HadesehService.java · createHadesehGhatei() · lines 140–152 · a7f3c9d");
    expect(codeReference("premium")).toBe("HaghBimehService.java · calculateHaghBimeh() · lines 81–106 · b42f19a");
    expect(codeReference("claim")).toBe("ParvandehKhesaratService.java · create() · lines 42–79 · d581e40");
  });
  it("copies the exact reference or signals a clipboard fallback", async () => {
    let copied = "";
    expect(await copyCodeReference("claim", async (text) => { copied = text; })).toBe(true);
    expect(copied).toBe("ParvandehKhesaratService.java · create() · lines 42–79 · d581e40");
    expect(await copyCodeReference("claim")).toBe(false);
    expect(await copyCodeReference("claim", async () => { throw new Error("denied"); })).toBe(false);
  });
});
