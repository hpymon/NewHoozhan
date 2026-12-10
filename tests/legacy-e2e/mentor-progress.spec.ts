import { expect, test, type Page } from "@playwright/test";
const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(n);
const title = "گزارش پیشرفت نیروهای من";
const metric = (page: Page, index: number) => page.locator(".report-kpi").nth(index).locator("strong");
async function switchRole(page: Page, name: string) {
  await page.getByRole("button", { name: /تغییر نقش نمایشی/ }).click();
  await page.getByRole("dialog").getByRole("button", { name }).click();
}
async function openReport(page: Page) {
  await page.getByRole("navigation", { name: "منوی اصلی" }).getByRole("link", { name: "گزارش پیشرفت", exact: true }).click();
  await expect(page).toHaveURL(/\/mentor-reports$/);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/"); await switchRole(page, "منتور"); await openReport(page);
});
test("mentor report uses correct seed metrics, ordered rows, stages and individual details", async ({ page }) => {
  await expect(metric(page, 0)).toHaveText(fa(2));
  await expect(metric(page, 1)).toHaveText(`${fa(42)}٪`);
  await expect(metric(page, 2)).toHaveText(fa(7));
  await expect(metric(page, 3)).toHaveText(fa(0));
  await expect(page.getByRole("progressbar", { name: "تکمیل کل فعالیت‌ها" })).toHaveAttribute("value", "41");
  await expect(page.locator(".report-analysis .report-bar b")).toHaveText([100,50,20,0].map(n => `${fa(n)}٪`));
  const rows = page.locator(".report-table tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("مهسا احمدی");
  await expect(rows.nth(1)).toContainText("سینا مرادی");
  const trigger = rows.nth(1).getByRole("button", { name: "مشاهده سینا مرادی" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "گزارش فردی: سینا مرادی" });
  await expect(dialog).toContainText("۵۰٪");
  await expect(dialog).toContainText("۴ از ۸ فعالیت");
  await expect(dialog).not.toContainText("مرور یک نمونه واقعی Java با منتور");
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await expect(page.locator(".report-insight").nth(0)).toContainText("مهسا احمدی");
  await expect(page.locator(".report-insight").nth(1)).toContainText("ایستگاه ۳");
  await expect(page.locator(".report-insight").nth(2).locator("strong")).toHaveText(fa(1));
});
test("report recalculates after assigning a task and completing it as a new employee", async ({ page }) => {
  await page.getByRole("link", { name: "آنبوردینگ نیروها", exact: true }).click();
  await page.getByRole("button", { name: "افزودن فعالیت تکمیلی" }).click();
  await page.getByLabel("عنوان فعالیت").fill("تمرین گزارش پیشرفت");
  await page.getByRole("button", { name: "ثبت فعالیت تکمیلی" }).click();
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "30");
  await openReport(page);
  await expect(metric(page, 1)).toHaveText(`${fa(40)}٪`);
  await expect(page.getByRole("progressbar", { name: "تکمیل کل فعالیت‌ها" })).toHaveAttribute("value", "39");
  await expect(page.locator(".report-insight").nth(2).locator("strong")).toHaveText(fa(2));
  await switchRole(page, "نیروی جدید");
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await page.getByRole("checkbox", { name: "تمرین گزارش پیشرفت", exact: true }).check();
  await switchRole(page, "منتور"); await openReport(page);
  await expect(metric(page, 1)).toHaveText(`${fa(45)}٪`);
  await expect(metric(page, 2)).toHaveText(fa(8));
  await expect(page.getByRole("progressbar", { name: "تکمیل کل فعالیت‌ها" })).toHaveAttribute("value", "44");
  await page.reload(); await expect(metric(page, 2)).toHaveText(fa(8));
});
test("mentor report is restricted to mentor in the existing demo route guard", async ({ page }) => {
  await switchRole(page, "عضو تیم"); await page.goto("/mentor-reports");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(0);
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`mentor progress desktop ${viewport.width}x${viewport.height}: no page overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize(viewport); await page.reload();
    await expect(page.locator(".report-insights")).toBeVisible();
    await expect(page.locator(".report-table tbody tr")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
