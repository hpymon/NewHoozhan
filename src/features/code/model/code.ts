// Three immutable, local teaching examples from V24.
export const codeCases = {
  "accident": {
    "name": "ثبت حادثه قطعی",
    "file": "HadesehService.java",
    "method": "createHadesehGhatei()",
    "lines": "140–152",
    "commit": "a7f3c9d",
    "answer": "ابتدا درخواست دریافت می‌شود، سپس اعتبارسنجی اولیه و کنترل تکراری‌نبودن حادثه انجام می‌شود. در صورت وجود خطا، ثبت متوقف می‌شود؛ در غیر این صورت اطلاعات حادثه ذخیره می‌شود.",
    "flow": [
      "دریافت درخواست",
      "بررسی داده‌های الزامی",
      "کنترل حادثه تکراری",
      "ثبت اطلاعات"
    ],
    "code": "public Hadeseh createHadesehGhatei(Request req) {\n  validateRequest(req);\n  if (isDuplicate(req.getEntity())) {\n    throw new BusinessException(\"حادثه تکراری\");\n  }\n  return repository.save(toEntity(req));\n}",
    "valid": [
      "الزامی‌بودن اطلاعات ورودی",
      "تکراری‌نبودن حادثه"
    ]
  },
  "premium": {
    "name": "محاسبه حق بیمه",
    "file": "HaghBimehService.java",
    "method": "calculateHaghBimeh()",
    "lines": "81–106",
    "commit": "b42f19a",
    "answer": "اطلاعات قرارداد و پوشش‌ها خوانده می‌شود و مبلغ محاسبه می‌گردد. سپس کنترل‌های حداقل حق‌بیمه و قواعد محاسباتی اعمال می‌شوند. جزئیات هر پوشش باید با مبلغ نهایی همخوانی داشته باشد.",
    "flow": [
      "خواندن قرارداد",
      "محاسبه پوشش‌ها",
      "کنترل حداقل حق‌بیمه",
      "برگرداندن جزئیات"
    ],
    "code": "Money calculateHaghBimeh(Bimeh b) {\n  Money total = sumCoverages(b);\n  return applyMinimumPremium(total);\n}",
    "valid": [
      "نوع پوشش مجاز",
      "حداقل حق‌بیمه"
    ]
  },
  "claim": {
    "name": "ثبت پرونده خسارت",
    "file": "ParvandehKhesaratService.java",
    "method": "create()",
    "lines": "42–79",
    "commit": "d581e40",
    "answer": "ابتدا وجود حادثه معتبر بررسی می‌شود. سپس کنترل می‌شود برای همان حادثه پرونده تکراری ایجاد نشود؛ در ادامه اطلاعات پرونده و مدارک لازم بررسی و ثبت می‌شوند.",
    "flow": [
      "انتخاب حادثه",
      "کنترل پرونده تکراری",
      "کنترل مدارک",
      "ثبت پرونده"
    ],
    "code": "Claim create(ClaimRequest req) {\n  assertAccidentExists(req.accidentId());\n  assertNoExistingClaim(req.accidentId());\n  validateDocuments(req);\n  return claimRepository.save(map(req));\n}",
    "valid": [
      "وجود حادثه معتبر",
      "عدم تکرار پرونده",
      "تکمیل مدارک"
    ]
  }
} as const;

export type CodeScenario = keyof typeof codeCases;
export interface CodeState {
  scenario: CodeScenario;
  question: string;
  evidence: boolean;
  noMatch: boolean;
}
export function selectCodePreset(scenario: CodeScenario): CodeState {
  return { scenario, question: `در ${codeCases[scenario].name} چه کنترل‌هایی انجام می‌شود؟`, evidence: false, noMatch: false };
}
export function initialCodeState(): CodeState {
  return selectCodePreset("accident");
}
// V24 matching order, including Persian/Arabic character normalization.
function normalizeQuestion(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[ۀة]/g, "ه").replace(/[\u200c\u200d]/g, " ").replace(/[\u064b-\u065f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
export function submitCodeQuestion(state: CodeState, question: string): CodeState {
  const trimmed = question.trim();
  const q = normalizeQuestion(trimmed);
  const matched: CodeScenario | undefined = /حق بیمه|پرداخت|haghbimeh/.test(q) ? "premium" : /پرونده|claim/.test(q) ? "claim" : /حادثه|تکراری|accident/.test(q) ? "accident" : undefined;
  return { scenario: matched ?? state.scenario, question: trimmed || selectCodePreset(state.scenario).question, evidence: false, noMatch: matched === undefined };
}
export function toggleCodeEvidence(state: CodeState): CodeState {
  return state.noMatch ? state : { ...state, evidence: !state.evidence };
}
export function codeReference(scenario: CodeScenario): string {
  const item = codeCases[scenario];
  return `${item.file} · ${item.method} · lines ${item.lines} · ${item.commit}`;
}
export async function copyCodeReference(scenario: CodeScenario, write?: (text: string) => Promise<void>): Promise<boolean> {
  if (!write) return false;
  try { await write(codeReference(scenario)); return true; } catch { return false; }
}
