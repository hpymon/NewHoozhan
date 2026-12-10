import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => { await gotoWorkspace(page, "/"); });

test("dashboard, local question handoff, empty validation and no AI request", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/")) requests.push(request.url()); });
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: /سلام/ })).toBeVisible();
  await page.getByRole("button", { name: "بپرس", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("سؤال");
  await page.getByRole("textbox", { name: "سؤال از دانش سازمانی" }).fill("  نمونه پرسش  ");
  await page.getByRole("button", { name: "بپرس", exact: true }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByText("نمونه پرسش", { exact: true })).toBeVisible();
  await expect(page.getByRole("log", { name: "گفت‌وگو" })).toContainText("منبع کافی نیست");
  expect(requests).toEqual([]);
});

test("profile opens from header and restores focus on Escape", async ({ page }) => {
  const profile = page.getByRole("button", { name: "مشاهده پروفایل من" });
  await profile.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("مریم محمدی");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(profile).toBeFocused();
});

test("published source preview opens and closes", async ({ page }) => {
  await page.locator(".home-doc-row").first().click();
  await expect(page.getByRole("dialog")).toContainText("منتشر شده");
  await page.getByRole("button", { name: "بستن پنجره" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("responsive layout has no horizontal overflow or runtime errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await reloadWorkspace(page);
  await expect(page.getByRole("heading", { name: /سلام/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});
