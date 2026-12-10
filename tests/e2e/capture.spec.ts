import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
const summary = (page: Page) => page.locator(".capture-summary");
const save = (page: Page) => summary(page).getByRole("button", { name: "ثبت تجربه", exact: true });
const problem = (page: Page) => summary(page).getByRole("textbox", { name: "مشکل *", exact: true });
const solution = (page: Page) => summary(page).getByRole("textbox", { name: "راه‌حل *", exact: true });
test.beforeEach(async ({ page }) => { await gotoWorkspace(page, "/extract"); await expect(page.getByRole("heading", { name: "اشتراک تجربه", exact: true })).toBeVisible(); });
test("guided experience saves pending document with selected source and increments dashboard", async ({ page }) => {
  const requests: string[] = []; page.on("request", (request) => { if (request.url().includes("/api/") && !request.url().includes("/api/v1/auth/")) requests.push(request.url()); });
  await expect(summary(page).getByRole("combobox", { name: "محصول", exact: true })).toBeVisible();
  await expect(summary(page).getByRole("combobox", { name: /پروژه|Project/ })).toHaveCount(0);
  const answer = page.getByRole("textbox", { name: "پاسخ سؤال", exact: true });
  await expect(page.getByRole("button", { name: "رد کردن سؤال" })).toHaveCount(0);
  for (const value of ["خطای تجربه آزمایشی", "سناریو آزمایشی", "رفع خطا"]) { await answer.fill(value); await page.getByRole("button", { name: "ادامه", exact: true }).click(); }
  await page.getByRole("button", { name: "رد کردن سؤال" }).click(); await page.getByRole("button", { name: "رد کردن سؤال" }).click();
  await expect(page.getByText("تمام شد!", { exact: true })).toBeVisible();
  await summary(page).getByRole("button", { name: "انتخاب منابع" }).click();
  const picker = page.getByRole("dialog", { name: "انتخاب منابع دانش" });
  await picker.getByRole("textbox", { name: "جست‌وجو در منابع منتشرشده" }).fill("راهنمای ثبت حادثه خسارت"); await picker.getByRole("checkbox").check(); await picker.getByRole("button", { name: /تأیید انتخاب/ }).click();
  await save(page).click(); await expect(page).toHaveURL(/\/docs$/); await reloadWorkspace(page);
  const detail = page.getByRole("button", { name: "جزئیات تجربه: خطای تجربه آزمایشی" }); await detail.click();
  await page.getByRole("button", { name: "مشاهده نسخه 1.0" }).click(); await expect(page.getByRole("dialog")).toContainText("در انتظار مدیر"); await expect(page.getByRole("dialog")).toContainText("رفع خطا"); await expect(page.getByRole("dialog").getByRole("button", { name: /راهنمای ثبت حادثه خسارت.*v1.0/ })).toBeVisible(); await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click(); await expect(page.locator(".home-signal").filter({ hasText: "تجربه‌های ثبت‌شده" })).toContainText("۱"); expect(requests).toEqual([]);
});
test("task sample uses editable local summary and reset clears it", async ({ page }) => {
  await page.getByRole("button", { name: /متن تسک \/ کامنت/ }).click(); await page.getByRole("button", { name: "ساخت خلاصه از متن" }).click(); await expect(page.getByRole("alert")).toContainText("متن تسک");
  await page.getByRole("button", { name: "قرار دادن نمونه" }).click(); await page.getByRole("button", { name: "ساخت خلاصه از متن" }).click(); await expect(solution(page)).toHaveValue(/قبل از ثبت درخواست/);
  await expect(summary(page).getByRole("textbox", { name: "تسک", exact: true })).toHaveValue("RITS-5401");
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click(); await page.getByRole("link", { name: "اشتراک تجربه", exact: true }).click();
  await expect(solution(page)).toHaveValue(/قبل از ثبت درخواست/);
  await solution(page).fill(""); await save(page).click(); await expect(summary(page).getByRole("alert")).toContainText("مشکل و راه‌حل");
  await page.getByRole("button", { name: "شروع دوباره" }).click(); await expect(problem(page)).toHaveValue(""); await expect(page.getByRole("button", { name: /گفت‌وگو با هوژان/ })).toHaveAttribute("aria-pressed", "true");
});
test("file mode records filename only and needs manual solution", async ({ page }) => {
  await page.getByRole("button", { name: /آپلود فایل/ }).click();
  const input = page.getByLabel("انتخاب فایل تجربه");
  await input.setInputFiles({ name: "bad.exe", mimeType: "application/octet-stream", buffer: Buffer.from("sample") }); await expect(page.getByRole("alert")).toContainText("مجاز نیست");
  await input.setInputFiles({ name: "meeting.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("sample") }); await expect(page.getByText("فایل انتخاب‌شده: meeting.mp3")).toBeVisible();
  await page.getByRole("textbox", { name: "یک توضیح کوتاه (اختیاری)" }).fill("توضیح فایل آزمایشی"); await page.getByRole("button", { name: "افزودن اطلاعات به خلاصه" }).click(); await expect(problem(page)).toHaveValue("توضیح فایل آزمایشی"); await expect(solution(page)).toHaveValue("");
  await solution(page).fill("راه‌حل دستی"); await save(page).click(); await expect(page).toHaveURL(/\/docs$/); await page.getByRole("button", { name: "جزئیات تجربه: توضیح فایل آزمایشی" }).click(); await page.getByRole("button", { name: "مشاهده نسخه 1.0" }).click(); await expect(page.getByRole("dialog")).toContainText("meeting.mp3"); await expect(page.getByRole("dialog")).toContainText("فایل اصلی ذخیره نشده است");
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`capture desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message)); await page.setViewportSize(viewport); await reloadWorkspace(page); await expect(save(page)).toBeVisible();
    const hero = page.locator(".capture-hero");
    await expect(hero.getByRole("heading", { name: "تجربه را بگو؛ هوژان مرتبش می‌کند.", exact: true })).toBeVisible();
    await expect(hero.getByText("کمترین ورود دستی", { exact: true })).toBeVisible();
    expect(await hero.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThanOrEqual(112);
    for (const name of [/گفت‌وگو با هوژان/, /آپلود فایل/, /متن تسک \/ کامنت/]) { await page.getByRole("button", { name }).click(); expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true); }
    expect(errors).toEqual([]);
  });
}
