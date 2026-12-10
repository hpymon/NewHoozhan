import { expect, test, type Page } from "@playwright/test";
async function switchRole(page: Page, name: string) {
  await page.getByRole("button", { name: /تغییر نقش نمایشی/ }).click();
  await page.getByRole("dialog").getByRole("button", { name }).click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/"); await switchRole(page, "منتور");
  await expect(page).toHaveURL(/\/mentor$/);
  await expect(page.getByRole("heading", { name: /سلام نیلوفر/ })).toBeVisible();
});
test("selecting a mentee resets the stage to that person's journey and report", async ({ page }) => {
  await expect(page.getByRole("region", { name: "مسیر یادگیری مهسا احمدی" })).toBeVisible();
  await page.getByRole("region", { name: "مسیر یادگیری مهسا احمدی" }).getByRole("button", { name: /آمادگی توسعه/ }).click();
  await page.getByRole("button", { name: /سینا مرادی/ }).click();
  const detail = page.getByRole("region", { name: "مسیر یادگیری سینا مرادی" });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("button", { name: /محصول و سناریوهای تست/ })).toHaveAttribute("aria-pressed", "true");
  await expect(detail.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "50");
  await detail.getByRole("button", { name: "گزارش فردی" }).click();
  await expect(page.getByRole("dialog")).toContainText("سینا مرادی");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /مهسا احمدی/ }).click();
  await expect(page.getByRole("region", { name: "مسیر یادگیری مهسا احمدی" }).getByRole("button", { name: /معماری و سرویس‌ها/ })).toHaveAttribute("aria-pressed", "true");
});
test("mentor can add and edit a personal task and select document and Git sources", async ({ page }) => {
  await page.getByRole("button", { name: "افزودن فعالیت تکمیلی" }).click();
  await page.getByLabel("عنوان فعالیت").fill("تمرین اختصاصی تست");
  await page.getByRole("button", { name: /انتخاب منابع/ }).click();
  const picker = page.getByRole("dialog", { name: "انتخاب منابع دانش" });
  await picker.getByLabel("جست‌وجو در منابع منتشرشده").fill("راهنمای ثبت حادثه خسارت");
  await picker.getByRole("checkbox", { name: /راهنمای ثبت حادثه خسارت/ }).check();
  await picker.getByLabel("جست‌وجو در منابع منتشرشده").fill("HadesehService.java");
  await picker.getByRole("checkbox", { name: /HadesehService.java/ }).check();
  await picker.getByRole("button", { name: /تأیید انتخاب/ }).click();
  await page.getByRole("button", { name: "ثبت فعالیت تکمیلی" }).click();
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "30");
  const task = page.locator(".mentor-task-item").filter({ hasText: "تمرین اختصاصی تست" });
  await expect(task).toBeVisible();
  await task.getByRole("button", { name: "ویرایش فعالیت تکمیلی" }).click();
  const editor = page.getByRole("dialog", { name: "ویرایش فعالیت تکمیلی" });
  await expect(editor).toContainText("HadesehService.java");
  await editor.getByLabel("عنوان فعالیت").fill("تمرین اصلاح شده");
  await editor.getByRole("button", { name: "ذخیره تغییرات" }).click();
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "30");
  await page.reload();
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "30");
  await switchRole(page, "نیروی جدید");
  await expect(page.getByRole("progressbar", { name: "پیشرفت مسیر یادگیری" })).toHaveAttribute("value", "30");
  await expect(page.getByRole("checkbox", { name: "تمرین اصلاح شده" })).toBeVisible();
  await page.getByRole("button", { name: /HadesehService.java/ }).first().click();
  await expect(page.getByRole("dialog")).toContainText("a7f3c9d");
  await page.keyboard.press("Escape");
  await page.getByRole("checkbox", { name: "تمرین اصلاح شده" }).check();
  await switchRole(page, "منتور");
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "40");
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`mentor desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize(viewport); await page.reload();
    await expect(page.getByRole("heading", { name: /سلام نیلوفر/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
