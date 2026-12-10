import { expect, test } from "@playwright/test";
import type { WorkspaceRole } from "../../src/features/session/model/permissions";
import { gotoWorkspace } from "./authenticated-workspace";

const cases: { role: WorkspaceRole; home: string; ids: string[] }[] = [
  { role: "team", home: "/dashboard", ids: ["chat", "team-qa", "docs", "extract", "code", "lifecycle", "reports"] },
  { role: "new", home: "/onboard", ids: ["chat", "team-qa", "extract", "code", "onboard", "assessment"] },
  { role: "manager", home: "/manager", ids: ["docs", "code", "reports", "paths", "manager-reports", "approvals", "roster"] },
];
for (const entry of cases) {
  test(`${entry.role}: welcome tour shows permitted modules only, equal-sized slides and functional navigation`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gotoWorkspace(page, "/", entry.role, { dismissTour: false });
    const tour = page.getByRole("dialog", { name: "آشنایی با ماژول‌های هوژان" });
    const slide = tour.getByTestId("welcome-tour-slide");
    await expect(tour).toBeVisible();
    await expect(tour.getByRole("button", { name: "بستن معرفی هوژان" })).toHaveCount(0);
    await expect(tour.getByRole("group", { name: "انتخاب اسلاید" }).getByRole("button")).toHaveCount(entry.ids.length);
    await expect(tour.getByRole("button", { name: "قبلی", exact: true })).toBeDisabled();
    const initial = await tour.boundingBox();
    expect(initial).not.toBeNull();
    for (const [index, id] of entry.ids.entries()) {
      await expect(slide).toHaveAttribute("data-slide-id", id);
      await expect(tour.locator('button[aria-current="step"]')).toHaveCount(1);
      await expect.poll(async () => tour.locator(".hoozhan-welcome-art img").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      const bounds = await tour.boundingBox();
      expect(bounds?.width).toBe(initial?.width);
      expect(bounds?.height).toBe(initial?.height);
      if (index < entry.ids.length - 1) await tour.getByRole("button", { name: "بعدی", exact: true }).click();
    }
    await tour.getByRole("button", { name: "قبلی", exact: true }).click();
    await expect(slide).toHaveAttribute("data-slide-id", entry.ids.at(-2) ?? "");
    await tour.getByRole("group", { name: "انتخاب اسلاید" }).getByRole("button").first().click();
    await expect(slide).toHaveAttribute("data-slide-id", entry.ids[0] ?? "");
    await page.keyboard.press("ArrowLeft");
    await expect(slide).toHaveAttribute("data-slide-id", entry.ids[1] ?? "");
    await page.keyboard.press("ArrowRight");
    await expect(slide).toHaveAttribute("data-slide-id", entry.ids[0] ?? "");
    await tour.getByRole("group", { name: "انتخاب اسلاید" }).getByRole("button").last().click();
    await tour.getByRole("button", { name: "شروع استفاده از هوژان" }).click();
    await expect(tour).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${entry.home}$`));
    await page.getByRole("button", { name: "مشاهده پروفایل من" }).click();
    await expect(page.getByRole("dialog", { name: "پروفایل من" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tour).toHaveCount(0);
  });
}

test("tour skips cleanly, preserves deep links, does not reopen on navigation, and appears after a new login", async ({ page }) => {
  await gotoWorkspace(page, "/docs", "team", { dismissTour: false });
  const tour = page.getByTestId("welcome-tour");
  await expect(tour).toBeVisible();
  await tour.getByRole("button", { name: "رد کردن" }).click();
  await expect(tour).toHaveCount(0);
  await expect(page).toHaveURL(/\/docs$/);
  await page.evaluate(() => { history.pushState(null, "", "/chat"); window.dispatchEvent(new PopStateEvent("popstate")); });
  await expect(page).toHaveURL(/\/chat$/);
  await expect(tour).toHaveCount(0);
  await gotoWorkspace(page, "/", "team", { dismissTour: false });
  await expect(tour).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tour).toHaveCount(0);
});

test("a direct version-review link opens its own dialog only after the tour", async ({ page }) => {
  await gotoWorkspace(page, "/approvals?document=d1&version=1.1", "manager", { dismissTour: false });
  const tour = page.getByTestId("welcome-tour");
  await expect(tour).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await tour.getByRole("button", { name: "رد کردن" }).click();
  await expect(tour).toHaveCount(0);
  await expect(page.getByRole("dialog")).toContainText("v1.1");
  await expect(page).toHaveURL(/\/approvals\?document=d1&version=1\.1$/);
});

test("logged-out users cannot see the introduction", async ({ page }) => {
  await page.goto("/docs");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByTestId("welcome-tour")).toHaveCount(0);
});
