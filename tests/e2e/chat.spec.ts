import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/chat");
  await expect(page.getByRole("heading", { name: "از هوژان بپرس", exact: true })).toBeVisible();
});

test("suggestion fills question and answer cites the actual published version", async ({ page }) => {
  await page.getByRole("button", { name: "امکانات هوژان چیست؟" }).click();
  const input = page.getByRole("textbox", { name: "سؤال", exact: true });
  await expect(input).toHaveValue("امکانات هوژان چیست؟");
  await page.getByRole("button", { name: "ارسال سؤال" }).click();
  await expect(page.getByText("متن بازیابی‌شده", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^منبع:/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("محتوای ثبت‌شده نسخه")).toBeVisible();
  await expect(dialog).toContainText("منتشرشده");
  await page.keyboard.press("Escape");
  await reloadWorkspace(page);
  await expect(page.getByRole("log", { name: "گفت‌وگو" })).toContainText("امکانات هوژان چیست؟");
  await expect(page.getByText("متن بازیابی‌شده", { exact: true })).toBeVisible();
});

test("product scope limits retrieval", async ({ page }) => {
  await page.getByRole("combobox", { name: "محدوده محصول" }).selectOption("هوژان");
  await expect(page.getByRole("combobox", { name: "محدوده پروژه" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "سؤال", exact: true }).fill("ثبت حادثه خسارت");
  await page.getByRole("button", { name: "ارسال سؤال" }).click();
  await expect(page.getByText("منبع کافی نیست", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^منبع:/ })).toHaveCount(0);
});

test("selected document restricts the answer to that exact published source", async ({ page }) => {
  await page.getByRole("button", { name: "انتخاب منابع" }).click();
  const picker = page.getByRole("dialog");
  await picker.getByRole("textbox", { name: "جست‌وجو در منابع منتشرشده" }).fill("راهنمای ثبت حادثه خسارت");
  await picker.getByRole("checkbox").check();
  await picker.getByRole("button", { name: /تأیید انتخاب/ }).click();
  await expect(page.getByText("۱ منبع انتخاب‌شده", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "سؤال", exact: true }).fill("ثبت حادثه خسارت");
  await page.getByRole("button", { name: "ارسال سؤال" }).click();
  await expect(page.getByRole("button", { name: /^منبع:.*راهنمای ثبت حادثه خسارت/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^منبع مرتبط دیگر:/ })).toHaveCount(0);
});

test("feedback requires a reason and clear preserves the dashboard feedback count", async ({ page }) => {
  await page.getByRole("textbox", { name: "سؤال", exact: true }).fill("ثبت حادثه خسارت");
  await page.getByRole("button", { name: "ارسال سؤال" }).click();
  await page.getByRole("button", { name: "2 ستاره", exact: true }).click();
  await expect(page.getByText(/برای بهتر شدن این پاسخ دقیقاً چه چیزی کم بود/)).toBeVisible();
  await page.getByRole("button", { name: "ثبت بازخورد" }).click();
  await expect(page.getByRole("alert")).toContainText("دلیل امتیاز");
  await page.getByRole("combobox", { name: "دلیل امتیاز" }).selectOption("پاسخ ناقص بود");
  await page.getByRole("textbox", { name: "توضیح تکمیلی (اختیاری)" }).fill("نمونه بازخورد");
  await page.getByRole("button", { name: "ثبت بازخورد" }).click();
  await expect(page.getByText("بازخورد ثبت شد", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "پاک کردن گفت‌وگو" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "انصراف" }).click();
  await expect(page.getByText("بازخورد ثبت شد", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "پاک کردن گفت‌وگو" }).click();
  await dialog.getByRole("button", { name: "پاک کردن گفت‌وگو" }).click();
  await expect(page.getByText("گفت‌وگو را از یک سؤال شروع کن")).toBeVisible();
  await gotoWorkspace(page, "/dashboard");
  await expect(page.locator(".home-signal").filter({ hasText: "بازخورد ثبت‌شده" })).toContainText("۹");
});

test("no match can be escalated locally with the existing source picker", async ({ page }) => {
  await page.getByRole("textbox", { name: "سؤال", exact: true }).fill("xyzzy_98765");
  await page.getByRole("button", { name: "ارسال سؤال" }).click();
  await page.getByRole("button", { name: "ارجاع سؤال به تیم مرتبط" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: "سؤال" })).toHaveValue("xyzzy_98765");
  await dialog.getByRole("combobox", { name: "تیم مقصد" }).selectOption("Core");
  await dialog.getByRole("button", { name: "ارسال به تیم" }).click();
  await expect(dialog).toHaveCount(0);
  await gotoWorkspace(page, "/dashboard");
  await expect(page.locator(".bridge-line").filter({ hasText: "منتظر پاسخ تیم دیگر" })).toContainText("۱");
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`chat desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await reloadWorkspace(page);
    await expect(page.getByRole("heading", { name: "از هوژان بپرس", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "ارسال سؤال" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
