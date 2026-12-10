import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
const question = (page: Page) => page.getByRole("textbox", { name: "سؤال از کد", exact: true });
const analyze = (page: Page) => page.getByRole("button", { name: "تحلیل نمونه", exact: true });
const answer = (page: Page) => page.getByRole("region", { name: "پاسخ کوتاه و قابل فهم" });
const showEvidence = (page: Page) => page.getByRole("button", { name: "نمایش جزئیات فنی" });
test.beforeEach(async ({ page }) => { await gotoWorkspace(page, "/code"); await expect(page.getByRole("heading", { name: "از کد بپرس", exact: true })).toBeVisible(); });

test("presets display exact sample reference and technical details", async ({ page }) => {
  await expect(answer(page)).toContainText("a7f3c9d");
  await showEvidence(page).click();
  await expect(answer(page)).toContainText("isDuplicate(req.getEntity())");
  await expect(answer(page).getByRole("heading", { name: "مراحل اجرا" })).toBeVisible();
  await expect(answer(page).getByRole("heading", { name: "اعتبارسنجی‌ها" })).toBeVisible();
  await page.getByRole("button", { name: "محاسبه حق بیمه", exact: true }).click();
  await expect(question(page)).toHaveValue("در محاسبه حق بیمه چه کنترل‌هایی انجام می‌شود؟");
  await expect(answer(page)).toContainText("b42f19a");
  await expect(answer(page).getByRole("heading", { name: "مراحل اجرا" })).toHaveCount(0);
  await showEvidence(page).click();
  await expect(answer(page)).toContainText("applyMinimumPremium(total)");
  await page.getByRole("button", { name: "بستن جزئیات فنی" }).click();
  await expect(answer(page).getByRole("heading", { name: "مراحل اجرا" })).toHaveCount(0);
});
test("local matching hides old evidence on no match, preserves exact references, and makes no API requests", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/") && !request.url().includes("/api/v1/auth/")) requests.push(request.url()); });
  await question(page).fill("ثبت پرونده حادثه"); await analyze(page).click();
  await expect(answer(page)).toContainText("d581e40"); await showEvidence(page).click();
  await question(page).fill("موضوع نامرتبط"); await question(page).press("Enter");
  await expect(page.getByRole("status")).toContainText("مورد مرتبط پیدا نشد");
  await expect(answer(page)).toHaveCount(0); await expect(showEvidence(page)).toHaveCount(0);
  await page.getByRole("button", { name: "ثبت حادثه قطعی", exact: true }).click();
  await expect(answer(page)).toContainText("a7f3c9d");
  expect(requests).toEqual([]);
});
test("clipboard receives exact reference", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { document.documentElement.dataset.copiedReference = text; } } });
  });
  await page.getByRole("button", { name: "ثبت پرونده خسارت", exact: true }).click();
  await page.getByRole("button", { name: "کپی رفرنس" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-copied-reference", "ParvandehKhesaratService.java · create() · lines 42–79 · d581e40");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("clipboard denial opens a readable reference dialog and Escape closes it", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("clipboard denied"); } } });
  });
  const copy = page.getByRole("button", { name: "کپی رفرنس" }); await copy.click();
  await expect(page.getByRole("dialog", { name: "رفرنس کد" })).toContainText("HadesehService.java · createHadesehGhatei() · lines 140–152 · a7f3c9d");
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(copy).toBeFocused();
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`code desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize(viewport); await reloadWorkspace(page); await expect(answer(page)).toBeVisible();
    await expect(page.getByRole("heading", { name: "کد چه کاری انجام می‌دهد؟", exact: true })).toHaveCount(0);
    await expect(page.locator(".code-hero")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await showEvidence(page).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("code exploration title and icon are scoped to the code workspace", async ({ page }) => {
  const tab = page.getByRole("button", { name: /کاوش در کد/ });
  await expect(tab).toHaveAttribute("aria-pressed", "true");
  await expect(tab.locator('img[src="/code-explore.svg"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "کاوش در کد", exact: true })).toBeVisible();
  await expect(page.locator(".code-page-head .overline")).toHaveCount(0);
  await page.getByRole("navigation", { name: "منوی اصلی" }).getByRole("link", { name: "از هوژان بپرس", exact: true }).click();
  await expect(page.getByRole("heading", { name: "گفت‌وگو با هوژان", exact: true })).toBeVisible();
});
