import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/docs");
  await expect(page.getByRole("heading", { name: "مستندات سازمانی", exact: true })).toBeVisible();
});

test("search, filters, empty state and reset", async ({ page }) => {
  await expect(page.getByRole("combobox", { name: "فیلتر پروژه" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "محصول", exact: true })).toBeVisible();
  const search = page.getByRole("textbox", { name: "جست‌وجوی منابع" });
  await search.fill("getCodeShenasehPardakht");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("getCodeShenasehPardakht");
  await page.getByRole("combobox", { name: "فیلتر محصول" }).selectOption("هوژان");
  await expect(page.getByText("منبعی با این فیلترها پیدا نشد.")).toBeVisible();
  await page.getByRole("button", { name: "نمایش همه منابع" }).click();
  await expect(search).toHaveValue("");
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("new document is pending, survives reload and is excluded from source picker", async ({ page }) => {
  await page.getByRole("button", { name: "افزودن سند" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: /محصول/ })).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: /پروژه/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "ثبت و ارسال برای بررسی مدیر" }).click();
  await expect(dialog.getByText("عنوان الزامی و حداکثر ۱۶۰ کاراکتر است.")).toBeVisible();
  await dialog.getByLabel("عنوان سند", { exact: false }).fill("سند جدید تست مرورگر");
  await dialog.getByLabel("متن قابل جست‌وجوی سند").fill("متن نمونه");
  await dialog.getByRole("button", { name: "ثبت و ارسال برای بررسی مدیر" }).click();
  await expect(dialog).toHaveCount(0);
  await reloadWorkspace(page);
  await expect(page.locator("tbody tr").filter({ hasText: "سند جدید تست مرورگر" })).toContainText("در انتظار مدیر");
  await gotoWorkspace(page, "/chat");
  await page.getByRole("button", { name: "انتخاب منابع" }).click();
  await page.getByRole("textbox", { name: "جست‌وجو در منابع منتشرشده" }).fill("سند جدید تست مرورگر");
  await expect(page.getByText("منبع منتشرشده‌ای پیدا نشد.")).toBeVisible();
});

test("version proposal leaves active revision unchanged", async ({ page }) => {
  await page.getByRole("textbox", { name: "جست‌وجوی منابع" }).fill("getCodeShenasehPardakht");
  await page.getByRole("button", { name: /جزئیات.*getCodeShenasehPardakht/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("v2.0", { exact: true }).first()).toBeVisible();
  await dialog.getByRole("button", { name: "ثبت نسخه جدید" }).click();
  await dialog.getByLabel("شرح تغییرات", { exact: false }).fill("توضیح نسخه تست");
  await dialog.getByLabel("متن قابل جست‌وجوی سند").fill("متن نسخه پیشنهادی");
  await dialog.getByRole("button", { name: "ثبت و ارسال برای بررسی مدیر" }).click();
  await expect(dialog).toHaveCount(0);
  const row = page.locator("tbody tr").filter({ hasText: "getCodeShenasehPardakht" });
  await expect(row).toContainText("v2.0");
  await expect(row).toContainText("v2.1");
  await expect(row).toContainText("در انتظار مدیر");
  await row.getByRole("button", { name: /جزئیات/ }).click();
  await expect(dialog.getByRole("button", { name: "ثبت نسخه جدید" })).toBeDisabled();
});

test("real text file is read and invalid extension is rejected", async ({ page }) => {
  await page.getByRole("button", { name: "افزودن سند" }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.locator('input[type="file"]');
  await input.setInputFiles({ name: "invalid.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await expect(dialog.getByText("فرمت یا نام فایل مجاز نیست.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "ثبت و ارسال برای بررسی مدیر" })).toBeDisabled();
  await input.setInputFiles({ name: "guide.txt", mimeType: "text/plain", buffer: Buffer.from("نمونه متن فایل") });
  await expect(dialog.getByLabel("متن قابل جست‌وجوی سند")).toHaveValue("نمونه متن فایل");
  await dialog.getByRole("button", { name: "حذف فایل" }).click();
  await expect(dialog.getByLabel("متن قابل جست‌وجوی سند")).toHaveValue("");
});

test("source picker selects and cancels without changing prior choice", async ({ page }) => {
  await gotoWorkspace(page, "/chat");
  await page.getByRole("button", { name: "انتخاب منابع" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("getCodeShenasehPardakht");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: /تأیید انتخاب/ }).click();
  await expect(page.getByText("۱ منبع انتخاب‌شده", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /انتخاب منابع/ }).click();
  await dialog.getByRole("textbox").fill("getCodeShenasehPardakht");
  await expect(dialog.getByRole("checkbox")).toBeChecked();
  await dialog.getByRole("checkbox").uncheck();
  await dialog.getByRole("button", { name: "انصراف" }).click();
  await expect(page.getByText("۱ منبع انتخاب‌شده", { exact: true })).toBeVisible();
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`desktop ${viewport.width}x${viewport.height}: pagination and no overflow`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize(viewport);
    await reloadWorkspace(page);
    await expect(page.getByRole("heading", { name: "مستندات سازمانی", exact: true })).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await expect(page.getByRole("button", { name: "بعدی" })).toBeEnabled();
    await page.getByRole("button", { name: "بعدی" }).click();
    await expect(page.getByRole("button", { name: "قبلی" })).toBeEnabled();
    expect(errors).toEqual([]);
  });
}
