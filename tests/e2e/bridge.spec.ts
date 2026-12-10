import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
const sample = "سؤال نمونه تعامل درون سازمانی";
// Test-only demo identity selection; the application no longer exposes a selector.
async function selectFixturePerson(page: Page, id: string) {
  await page.evaluate((value) => sessionStorage.setItem("hoozhan:demo:team-person", value), id);
  await reloadWorkspace(page);
}
async function openQuestion(page: Page) {
  await page.getByRole("button", { name: "پرسش جدید" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: "پروژه" })).toHaveCount(0);
  await dialog.getByRole("combobox", { name: "تیم مقصد" }).selectOption("Core");
  await dialog.getByRole("textbox", { name: "سؤال", exact: true }).fill(sample);
  return dialog;
}
async function sendQuestion(page: Page) {
  const dialog = await openQuestion(page);
  await dialog.getByRole("button", { name: "ارسال به تیم" }).click();
  await expect(page.getByRole("heading", { name: sample })).toBeVisible();
}
async function selectReference(page: Page, title: string) {
  await page.getByRole("dialog").getByRole("button", { name: "انتخاب منابع" }).click();
  const picker = page.getByRole("dialog", { name: "انتخاب منابع دانش" });
  await picker.getByRole("textbox", { name: "جست‌وجو در منابع منتشرشده" }).fill(title);
  await picker.getByRole("checkbox").check();
  await picker.getByRole("button", { name: /تأیید انتخاب/ }).click();
}
test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/team-qa");
  await expect(page.getByRole("heading", { name: "تعامل درون سازمانی", exact: true })).toBeVisible();
});
test("all questions stay visible without a demo-user selector; team actions stay restricted", async ({ page }) => {
  await expect(page.getByRole("combobox", { name: "کاربر نمایشی" })).toHaveCount(0);
  await expect(page.locator(".bridge-team")).toHaveCount(0);
  await expect(page.getByText("هنوز پرسشی در این بخش نیست.")).toBeVisible();
  await sendQuestion(page);
  await page.getByRole("button", { name: "دریافتی", exact: true }).click();
  await expect(page.getByText("هنوز پرسشی در این بخش نیست.")).toBeVisible();
  await page.getByRole("button", { name: "ارسالی", exact: true }).click();
  await expect(page.getByRole("heading", { name: sample })).toBeVisible();
  await expect(page.getByRole("button", { name: "ثبت پاسخ", exact: true })).toHaveCount(0);
  await selectFixturePerson(page, "p8");
  await expect(page.getByRole("heading", { name: sample })).toBeVisible();
  await expect(page.getByRole("button", { name: "ثبت پاسخ", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "در انتظار پاسخ", exact: true }).click();
  await expect(page.getByRole("heading", { name: sample })).toBeVisible();
  await selectFixturePerson(page, "p7");
  await expect(page.getByRole("button", { name: "مشاهده پروفایل من" })).toHaveAttribute("title", "پروفایل مریم محمدی");
  await reloadWorkspace(page);
  await expect(page.getByRole("combobox", { name: "کاربر نمایشی" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: sample })).toBeVisible();
  await expect(page.getByRole("button", { name: "ثبت پاسخ", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "اعلان‌ها" }).click();
  await expect(page.getByRole("dialog")).toContainText("۱ پرسش دریافتی در انتظار پاسخ");
  await page.getByRole("link", { name: "صندوق پرسش‌های تعامل درون سازمانی" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("question and response preserve exact sources and conversion submits a pending document", async ({ page }) => {
  await openQuestion(page); await selectReference(page, "راهنمای ثبت حادثه خسارت");
  await page.getByRole("dialog", { name: "تعامل درون سازمانی" }).getByRole("button", { name: "ارسال به تیم" }).click();
  await expect(page.getByRole("heading", { name: sample })).toBeVisible();
  await page.getByRole("button", { name: /راهنمای ثبت حادثه خسارت.*v1.0/ }).click();
  await expect(page.getByRole("dialog")).toContainText("نسخه پایه");
  await page.keyboard.press("Escape");
  await selectFixturePerson(page, "p7");
  await page.getByRole("button", { name: "ثبت پاسخ", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "ثبت پاسخ", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("پاسخ الزامی");
  await page.getByRole("dialog").getByRole("textbox", { name: "پاسخ", exact: true }).fill("پاسخ آزمایشی تیم Core");
  await selectReference(page, "راهنمای سرویس getCodeShenasehPardakht");
  await page.getByRole("dialog").getByRole("button", { name: "ثبت پاسخ", exact: true }).click();
  await expect(page.getByText("پاسخ آزمایشی تیم Core", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "تبدیل به سند دانش" })).toHaveCount(0);
  await selectFixturePerson(page, "p4");
  await expect(page.locator(".bridge-question")).toContainText("آرش کاظمی");
  await page.getByRole("button", { name: "اعلان‌ها" }).click();
  await expect(page.getByRole("dialog")).toContainText("۱ پرسش ارسالی پاسخ داده شده");
  await page.getByRole("dialog").getByRole("button", { name: "بستن", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "ثبت پاسخ", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "تبدیل به سند دانش" }).click();
  await expect(page.locator(".bridge-question").getByText("در انتظار مدیر", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "تبدیل به سند دانش" })).toHaveCount(0);
  await page.getByRole("button", { name: "تأیید و بستن" }).click();
  await expect(page.locator(".bridge-question").getByText("بسته شده", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "مستندات سازمانی", exact: true }).click();
  await expect(page.getByRole("button", { name: `جزئیات پرسش تیمی: ${sample}` })).toBeVisible();
  await page.getByRole("button", { name: `جزئیات پرسش تیمی: ${sample}` }).click();
  await page.getByRole("button", { name: "مشاهده نسخه 1.0" }).click();
  await expect(page.getByRole("dialog")).toContainText("پاسخ آزمایشی تیم Core");
  await expect(page.getByRole("dialog").getByRole("button", { name: /راهنمای ثبت حادثه خسارت.*v1.0/ })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: /getCodeShenasehPardakht.*v2.0/ })).toBeVisible();
});
test("chat escalation appears in bridge and local dashboard counts remain synchronized", async ({ page }) => {
  await page.getByRole("link", { name: "از هوژان بپرس", exact: true }).click();
  await page.getByRole("textbox", { name: "سؤال", exact: true }).fill("xyzzy_98765");
  await page.getByRole("button", { name: "ارسال سؤال" }).click();
  await page.getByRole("button", { name: "ارجاع سؤال به تیم مرتبط" }).click();
  await page.getByRole("dialog").getByRole("combobox", { name: "تیم مقصد" }).selectOption("Core");
  await page.getByRole("dialog").getByRole("button", { name: "ارسال به تیم" }).click();
  await expect(page.getByRole("heading", { name: "xyzzy_98765" })).toBeVisible();
  await selectFixturePerson(page, "p7");
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click();
  await expect(page.locator(".bridge-line").filter({ hasText: "پرسش‌های دریافتیِ باز" })).toContainText("۱");
  await page.getByRole("link", { name: "تعامل درون سازمانی", exact: true }).click();
  await expect(page.getByRole("heading", { name: "xyzzy_98765" })).toBeVisible();
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`bridge desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await reloadWorkspace(page);
    await expect(page.getByRole("button", { name: "پرسش جدید" })).toBeVisible();
    await sendQuestion(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
