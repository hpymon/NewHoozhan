import { gotoWorkspace, reloadWorkspace, switchRole } from "./authenticated-workspace";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/");
  await switchRole(page, "نیروی جدید");
  await expect(page).toHaveURL(/\/onboard$/);
  await expect(page.getByRole("heading", { name: "مسیر یادگیری من", exact: true })).toBeVisible();
});
test("progress uses assigned tasks, including mentor activities, and survives reload", async ({ page }) => {
  const progress = page.getByRole("progressbar", { name: "پیشرفت مسیر یادگیری" });
  await expect(progress).toHaveAttribute("value", "33");
  await expect(page.locator(".journey-progress-info")).toContainText("۳ از ۹ فعالیت");
  await page.getByRole("button", { name: "ادامه سفر یادگیری" }).click();
  const task = page.getByRole("checkbox", { name: "مرور قرارداد API و اعتبارسنجی‌ها", exact: true });
  await expect(task).not.toBeChecked();
  await task.click();
  await expect(task).toBeChecked();
  await expect(progress).toHaveAttribute("value", "44");
  await reloadWorkspace(page);
  await expect(progress).toHaveAttribute("value", "44");
  await page.getByRole("button", { name: /توسعه عملی/ }).click();
  await expect(page.getByRole("checkbox", { name: "مرور یک نمونه واقعی Java با منتور" })).toBeVisible();
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await expect(task).toBeChecked();
  await task.click();
  await expect(task).not.toBeChecked();
  await expect(progress).toHaveAttribute("value", "33");
  await reloadWorkspace(page);
  await expect(progress).toHaveAttribute("value", "33");
  await page.getByRole("button", { name: /معماری و سرویس‌ها/ }).click();
  await expect(task).not.toBeChecked();
});
test("resource opens published revision and reading does not increase progress", async ({ page }) => {
  const progress = page.getByRole("progressbar", { name: "پیشرفت مسیر یادگیری" });
  await page.getByRole("button", { name: /توسعه عملی/ }).click();
  const resource = page.locator(".journey-resource-row").filter({ hasText: "راهنمای ثبت حادثه" });
  await resource.getByRole("button", { name: "باز کردن" }).click();
  await expect(page.getByRole("dialog")).toContainText("v1.0");
  await expect(page.getByRole("dialog")).toContainText("ثبت حادثه خسارت — نمونه آموزشی");
  await expect(page.getByRole("dialog")).not.toContainText("نمونه پیشنهادی");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await resource.getByRole("button", { name: "مطالعه کردم" }).click();
  await expect(resource.getByRole("button", { name: "مطالعه شده" })).toHaveAttribute("aria-pressed", "true");
  await expect(progress).toHaveAttribute("value", "33");
  await reloadWorkspace(page);
  await page.getByRole("button", { name: /توسعه عملی/ }).click();
  await expect(resource.getByRole("button", { name: "مطالعه شده" })).toBeVisible();
});
test("map and next/previous navigation keep the stage selection synchronized", async ({ page }) => {
  await page.getByRole("button", { name: /آشنایی با سازمان/ }).click();
  await expect(page.getByRole("button", { name: "مرحله قبل" })).toBeDisabled();
  await page.getByRole("button", { name: "مرحله بعد" }).click();
  await expect(page.getByRole("button", { name: /معماری و سرویس‌ها/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /آمادگی توسعه/ }).click();
  await expect(page.getByRole("button", { name: "مرحله بعد" })).toBeDisabled();
  await page.getByRole("button", { name: "مرحله قبل" }).click();
  await expect(page.getByRole("button", { name: /توسعه عملی/ })).toHaveAttribute("aria-pressed", "true");
});
for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test(`onboarding desktop ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize(viewport); await reloadWorkspace(page);
    await expect(page.getByRole("heading", { name: "مسیر یادگیری من", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
