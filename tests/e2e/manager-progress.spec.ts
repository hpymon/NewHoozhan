import { gotoWorkspace, reloadWorkspace, switchRole } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";

const title = "گزارش پیشرفت نیروها";
const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(n);
const metric = (page: Page, index: number) => page.locator(".report-kpi").nth(index).locator("strong");
const rate = (page: Page) => page.getByRole("progressbar", { name: "تکمیل کل فعالیت‌ها" });

async function openReport(page: Page) {
  await page.getByRole("navigation", { name: "منوی اصلی" }).getByRole("link", { name: "پیشرفت نیروها", exact: true }).click();
  await expect(page).toHaveURL(/\/manager-reports$/);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(metric(page, 0)).toBeVisible();
}
async function expectMetrics(page: Page, average: number, done: number, total: number, percent: number) {
  await expect(metric(page, 0)).toHaveText(fa(2));
  await expect(metric(page, 1)).toHaveText(`${fa(average)}٪`);
  await expect(metric(page, 2)).toHaveText(fa(done));
  await expect(page.getByRole("region", { name: "وضعیت کل فعالیت‌ها" })).toContainText(`${fa(total)} فعالیت`);
  await expect(rate(page)).toHaveAttribute("value", String(percent));
}
test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/"); await switchRole(page, "مدیر تیم");
  await expect(page.getByRole("heading", { name: /سلام علی/ })).toBeVisible();
});
test("manager report uses shared dashboard metrics, both teams, and read-only individual detail", async ({ page }) => {
  await expect(rate(page)).toHaveAttribute("value", "41");
  await page.getByRole("link", { name: "تحلیل پیشرفت نیروها", exact: true }).click();
  await expect(page).toHaveURL(/\/manager-reports$/);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expectMetrics(page, 42, 7, 17, 41);
  await expect(metric(page, 3)).toHaveText(fa(0));
  await expect(page.locator(".report-analysis .report-bar b")).toHaveText([100, 50, 20, 0].map(n => `${fa(n)}٪`));
  const rows = page.locator(".report-table tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("مهسا احمدی");
  await expect(rows.nth(0)).toContainText("Core");
  await expect(rows.nth(1)).toContainText("سینا مرادی");
  await expect(rows.nth(1)).toContainText("QA");
  const trigger = page.getByRole("button", { name: "مشاهده مهسا احمدی", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "گزارش فردی: مهسا احمدی" });
  await expect(dialog).toContainText("۳ از ۹ فعالیت");
  await expect(dialog).toContainText("مرور یک نمونه واقعی Java با منتور");
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "بستن", exact: true })).toBeVisible();
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await expect(page.getByRole("link", { name: "آنبوردینگ نیروها", exact: true })).toHaveCount(0);
  await expect(page.locator(".report-insight").nth(0)).toContainText("مهسا احمدی");
  await expect(page.locator(".report-insight").nth(1)).toContainText("ایستگاه ۳");
  await expect(page.locator(".report-insight").nth(2).locator("strong")).toHaveText(fa(1));
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click();
  await page.getByRole("region", { name: "پیشرفت نیروها" }).getByRole("link", { name: "گزارش", exact: true }).click();
  await expectMetrics(page, 42, 7, 17, 41);
});
test("manager report recalculates template and learner completion without copying state", async ({ page }) => {
  await gotoWorkspace(page, "/paths?job=Backend");
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await page.getByRole("button", { name: "افزودن تسک به مرحله" }).click();
  const add = page.getByRole("dialog", { name: "افزودن تسک به مرحله" });
  await add.getByLabel("عنوان تسک", { exact: false }).fill("تمرین قالب گزارش مدیر");
  await add.getByRole("button", { name: "افزودن به مرحله", exact: true }).click();
  await expect(add).toHaveCount(0);
  await openReport(page);
  await expectMetrics(page, 40, 7, 18, 39);
  await switchRole(page, "نیروی جدید");
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  const task = page.getByRole("checkbox", { name: "تمرین قالب گزارش مدیر", exact: true });
  await task.click(); await expect(task).toBeChecked();
  await switchRole(page, "مدیر تیم");
  await expect(rate(page)).toHaveAttribute("value", "44");
  await openReport(page);
  await expectMetrics(page, 45, 8, 18, 44);
  await reloadWorkspace(page);
  await expectMetrics(page, 45, 8, 18, 44);
});
test("manager reports route remains restricted to manager", async ({ page }) => {
  await openReport(page);
  for (const [role, home] of [["عضو تیم", "dashboard"], ["نیروی جدید", "onboard"]] as const) {
    await switchRole(page, role); await gotoWorkspace(page, "/manager-reports");
    await expect(page).toHaveURL(new RegExp(`/${home}$`));
    await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(0);
  }
});
test("invalid saved journey shows a recoverable error rather than fake metrics", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("hoozhan:onboarding:demo", "invalid"));
  await gotoWorkspace(page, "/manager-reports");
  await expect(page.getByRole("alert")).toContainText("دریافت اطلاعات ناموفق بود.");
  await expect(metric(page, 0)).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem("hoozhan:onboarding:demo"));
  await page.getByRole("button", { name: "تلاش مجدد", exact: true }).click();
  await expectMetrics(page, 42, 7, 17, 41);
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`manager report desktop ${viewport.width}x${viewport.height}: no page overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize(viewport); await openReport(page);
    await page.evaluate(async () => { await document.fonts.ready; });
    await expect(page.locator(".report-insights")).toBeVisible();
    await expect(page.locator(".report-table tbody tr")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
