import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
const summary = (page: Page) => page.getByRole("region", { name: "وضعیت نسخه‌ها" });
const history = (page: Page) => page.getByRole("region", { name: "تاریخچه اسناد" });
test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/lifecycle");
  await expect(page.getByRole("heading", { name: "نسخه‌ها و تغییرات دانش", exact: true })).toBeVisible();
});
test("lifecycle uses the shared catalog and exposes exact active and pending revisions", async ({ page }) => {
  await expect(summary(page).locator(".lifecycle-stat")).toHaveCount(3);
  await expect(summary(page).locator(".lifecycle-stat").nth(0)).toContainText("۹");
  await expect(summary(page).locator(".lifecycle-stat").nth(1)).toContainText("۲");
  await expect(summary(page).locator(".lifecycle-stat").nth(2)).toContainText("۰");
  const button = history(page).getByRole("button", { name: "تاریخچه راهنمای ثبت حادثه خسارت", exact: true });
  await button.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("نسخه پایه");
  await expect(dialog).toContainText("اصلاح مرحله اعتبارسنجی");
  await expect(dialog.getByRole("button", { name: "ثبت نسخه جدید" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: /تأیید نسخه|رد نسخه/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "مشاهده نسخه 1.1", exact: true }).click();
  await expect(dialog).toContainText("ثبت حادثه خسارت — نمونه پیشنهادی");
  await dialog.getByRole("button", { name: "بازگشت به تاریخچه" }).click();
  await dialog.getByRole("button", { name: "مشاهده نسخه 1.0", exact: true }).click();
  await expect(dialog).toContainText("ثبت حادثه خسارت — نمونه آموزشی");
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
});
test("proposing a version from history updates both lifecycle and library without publishing", async ({ page }) => {
  await history(page).getByRole("button", { name: /تاریخچه.*getCodeShenasehPardakht/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "ثبت نسخه جدید" }).click();
  await dialog.getByLabel("شرح تغییرات", { exact: false }).fill("توضیح نسخه از تاریخچه");
  await dialog.getByLabel("متن قابل جست‌وجوی سند").fill("متن پیشنهادی از تاریخچه");
  await dialog.getByRole("button", { name: "ثبت و ارسال برای بررسی مدیر" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(summary(page).locator(".lifecycle-stat").nth(1)).toContainText("۳");
  const row = history(page).locator(".lifecycle-row").filter({ hasText: "getCodeShenasehPardakht" });
  await expect(row).toContainText("v2.0"); await expect(row).toContainText("v2.1");
  await reloadWorkspace(page); await expect(row).toContainText("v2.1");
  await gotoWorkspace(page, "/docs"); await page.getByRole("textbox", { name: "جست‌وجوی منابع" }).fill("getCodeShenasehPardakht");
  const catalogRow = page.locator("tbody tr").filter({ hasText: "getCodeShenasehPardakht" });
  await expect(catalogRow).toContainText("v2.0"); await expect(catalogRow).toContainText("v2.1");
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`lifecycle desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize(viewport); await reloadWorkspace(page); await expect(history(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await history(page).getByRole("button", { name: /تاریخچه راهنمای ثبت حادثه خسارت/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
