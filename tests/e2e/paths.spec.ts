import { gotoWorkspace, reloadWorkspace, switchRole } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";


async function openBackend(page: Page) {
  await gotoWorkspace(page, "/paths?job=Backend");
  await expect(page.getByRole("heading", { name: "مسیرهای شغلی", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "مسیر شروع توسعه‌دهنده Backend" })).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/"); await switchRole(page, "مدیر تیم");
  await expect(page).toHaveURL(/\/manager$/); await openBackend(page);
});
test("manager creates and renames a four-stage job path, duplicate validation preserves existing paths", async ({ page }) => {
  await page.getByRole("button", { name: "مسیر شغلی جدید" }).click();
  const create = page.getByRole("dialog", { name: "ساخت مسیر برای نقش شغلی جدید" });
  await create.getByLabel("نام نقش شغلی جدید", { exact: false }).fill("Backend");
  await create.getByRole("button", { name: "ساخت مسیر" }).click();
  await expect(create.getByRole("alert")).toContainText("تکراری");
  await create.getByLabel("نام نقش شغلی جدید", { exact: false }).fill("DevOps");
  await create.getByRole("button", { name: "ساخت مسیر" }).click();
  await expect(create).toHaveCount(0);
  await expect(page).toHaveURL(/\/paths\?job=DevOps$/);
  await expect(page.locator(".path-stage-tab")).toHaveCount(4);
  await expect(page.locator(".path-heading")).toContainText("۸ تسک");
  await page.getByRole("button", { name: "تغییر نام مسیر" }).click();
  const rename = page.getByRole("dialog", { name: "تغییر نام مسیر" });
  await rename.getByLabel("نام مسیر", { exact: false }).fill("مسیر مهندسی عملیات");
  await rename.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByRole("heading", { name: "مسیر مهندسی عملیات" })).toBeVisible();
  await reloadWorkspace(page);
  await expect(page.getByRole("heading", { name: "مسیر مهندسی عملیات" })).toBeVisible();
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click();
  await expect(page.locator(".manager-kpis .report-kpi strong").first()).toHaveText("۵");
});
test("template task source picker, exact Git preview and edits persist and update the assigned journey", async ({ page }) => {
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await page.getByRole("button", { name: "افزودن تسک به مرحله" }).click();
  const add = page.getByRole("dialog", { name: "افزودن تسک به مرحله" });
  await add.getByLabel("عنوان تسک", { exact: false }).fill("تمرین مشترک سرویس");
  await add.getByRole("button", { name: /انتخاب منابع/ }).click();
  const picker = page.getByRole("dialog", { name: "انتخاب منابع دانش" });
  const search = picker.getByLabel("جست‌وجو در منابع منتشرشده");
  await search.fill("راهنمای ثبت حادثه خسارت");
  const doc = picker.getByRole("checkbox", { name: /راهنمای ثبت حادثه خسارت/ });
  await doc.click(); await expect(doc).toBeChecked();
  await search.fill("HadesehService.java");
  const git = picker.getByRole("checkbox", { name: /HadesehService.java/ });
  await git.click(); await expect(git).toBeChecked();
  await picker.getByRole("button", { name: /تأیید انتخاب/ }).click();
  await expect(add).toContainText("a7f3c9d");
  await add.getByRole("button", { name: "افزودن به مرحله", exact: true }).click();
  await expect(add).toHaveCount(0);
  await page.getByRole("button", { name: "منابع تمرین مشترک سرویس" }).click();
  const resources = page.getByRole("dialog", { name: "منابع تسک: تمرین مشترک سرویس" });
  await expect(resources).toContainText("v1.0"); await expect(resources).toContainText("a7f3c9d");
  await resources.locator(".path-source-detail").filter({ hasText: "HadesehService.java" }).getByRole("button", { name: "مشاهده" }).click();
  await expect(page.getByRole("dialog", { name: /مرجع Git/ })).toContainText("a7f3c9d");
  await page.keyboard.press("Escape"); await expect(resources).toBeVisible(); await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "ویرایش تمرین مشترک سرویس" }).click();
  const edit = page.getByRole("dialog", { name: "ویرایش تسک و منابع" });
  await expect(edit).toContainText("a7f3c9d"); await expect(edit).toContainText("راهنمای ثبت حادثه خسارت");
  await edit.getByLabel("عنوان تسک", { exact: false }).fill("تمرین مشترک اصلاح‌شده");
  await edit.getByRole("button", { name: "ذخیره تغییرات" }).click();
  await expect(page.getByRole("button", { name: "ویرایش تمرین مشترک اصلاح‌شده" })).toBeVisible();
  await reloadWorkspace(page); await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await expect(page.getByRole("button", { name: "ویرایش تمرین مشترک اصلاح‌شده" })).toBeVisible();
  await switchRole(page, "نیروی جدید");
  await expect(page.getByRole("progressbar", { name: "پیشرفت مسیر یادگیری" })).toHaveAttribute("value", "30");
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await expect(page.getByRole("checkbox", { name: "تمرین مشترک اصلاح‌شده" })).toBeVisible();
});
test("deletion requires confirmation and adjusts only the matching job progress", async ({ page }) => {
  const remove = page.getByRole("button", { name: "حذف تسک آشنایی با تیم و لیدر", exact: true });
  await remove.click();
  const confirm = page.getByRole("dialog", { name: "حذف تسک از قالب" });
  await confirm.getByRole("button", { name: "انصراف" }).click();
  await expect(remove).toBeVisible(); await remove.click();
  await confirm.getByRole("button", { name: "حذف تسک", exact: true }).click();
  await expect(remove).toHaveCount(0); await expect(page.locator(".path-heading")).toContainText("۷ تسک");
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click();
  await expect(page.getByRole("progressbar", { name: "تکمیل کل فعالیت‌ها" })).toHaveAttribute("value", "38");
  await switchRole(page, "منتور");
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "25");
  await page.getByRole("button", { name: /سینا مرادی/ }).click();
  await expect(page.getByRole("progressbar", { name: "پیشرفت کلی مسیر" })).toHaveAttribute("value", "50");
});
test("template editor is restricted to manager, and a requested job selects the matching path", async ({ page }) => {
  await gotoWorkspace(page, "/paths?job=Frontend");
  await expect(page.getByRole("heading", { name: "مسیر شروع توسعه‌دهنده Frontend" })).toBeVisible();
  await switchRole(page, "عضو تیم"); await gotoWorkspace(page, "/paths?job=Backend");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "مسیرهای شغلی" })).toHaveCount(0);
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`paths desktop ${viewport.width}x${viewport.height}: no page overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize(viewport); await reloadWorkspace(page);
    await expect(page.getByRole("heading", { name: "مسیرهای شغلی", exact: true })).toBeVisible();
    await expect(page.locator(".path-task-row")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
