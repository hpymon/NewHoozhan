import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => { await gotoWorkspace(page, "/"); });

test("dashboard question button opens the live chat without creating a conversation", async ({ page }) => {
  const writes: string[] = [];
  await page.route("**/api/v1/ai/conversations", route => {
    if (route.request().method() !== "GET") writes.push(route.request().method());
    return route.fulfill({ json: [] });
  });
  await page.route("**/api/v1/folders", route => route.fulfill({ json: [] }));
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: /سلام/ })).toBeVisible();
  await expect(page.locator(".home-signals, .ai-suggestions, .ai-note, .ai-prompt input")).toHaveCount(0);
  await page.locator(".ai-command").getByRole("link", { name: "از هوژان بپرس" }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByRole("textbox", { name: "سؤال", exact: true })).toBeVisible();
  expect(writes).toEqual([]);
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
