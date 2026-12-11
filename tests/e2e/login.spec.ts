import { expect, test, type Page } from "@playwright/test";
import { dismissWelcomeTour } from "./authenticated-workspace";
const user = { id: 1, name: "کاربر آزمایشی", is_active: true };
const org = (role: string, id = 2) => ({ id, name: `سازمان ${id}`, is_active: true, pivot: { is_active: true, role } });
async function mockLogin(page: Page, organizations: unknown[]) {
  await page.route("**/api/v1/auth/login", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ email: "tester@example.test", password: "example-password" });
    await route.fulfill({ json: { user, organizations, token: "mock-token" } });
  });
}
async function fillLogin(page: Page) {
  await page.getByLabel("ایمیل سازمانی").fill("tester@example.test");
  await page.getByLabel("رمز عبور", { exact: true }).fill("example-password");
  await page.getByRole("button", { name: "ورود به هوژان" }).click();
}
async function visitInsideApp(page: Page, path: string) {
  await page.evaluate((url) => { history.pushState(null, "", url); window.dispatchEvent(new PopStateEvent("popstate")); }, path);
}
for (const path of ["/", "/dashboard", "/manager", "/onboard", "/docs", "/paths", "/approvals", "/manager-reports", "/roster", "/chat", "/code", "/team-qa", "/extract", "/lifecycle", "/reports", "/unknown/path"]) {
  test(`logged out: ${path} redirects before workspace mounts`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "ورود به حساب" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "منوی اصلی" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /داشبورد|میز کار من/ })).toHaveCount(0);
  });
}
const cases = [
  { role: "owner", home: "/manager", denied: "/chat", allowed: "/roster", menu: ["مسیر شغلی", "پیشرفت نیروها", "بررسی نسخه‌ها", "فهرست تیم", "مستندات سازمانی", "از کد بپرس", "گزارش کیفیت پاسخ‌ها"] },
  { role: "trainee", home: "/onboard", denied: "/docs", allowed: "/code", menu: ["مسیر یادگیری من", "از هوژان بپرس", "از کد بپرس", "تعامل درون سازمانی", "اشتراک تجربه", "ارزیابی"] },
  { role: "member", home: "/dashboard", denied: "/manager-reports", allowed: "/docs", menu: ["مستندات سازمانی", "از هوژان بپرس", "از کد بپرس", "تعامل درون سازمانی", "اشتراک تجربه", "تاریخچه مستندات", "گزارش کیفیت پاسخ‌ها"] },
];
for (const entry of cases) test(`${entry.role}: correct dashboard, exact sidebar, denied routes, and protected reload`, async ({ page }, testInfo) => {
  await mockLogin(page, [org(entry.role)]);
  await page.goto("/login"); await fillLogin(page);
  await expect(page).toHaveURL(new RegExp(`${entry.home}$`));
  await dismissWelcomeTour(page);
  if (testInfo.project.name === "mobile") await page.getByRole("button", { name: "باز کردن منو" }).click();
  const nav = page.getByRole("navigation", { name: "منوی اصلی" });
  await expect(nav.getByRole("link")).toHaveText(entry.menu);
  await expect(page.getByRole("button", { name: /تغییر نقش نمایشی/ })).toHaveCount(0);
  if (testInfo.project.name === "mobile") await page.getByRole("button", { name: "بستن منو" }).click();
  await visitInsideApp(page, entry.allowed);
  await expect(page).toHaveURL(new RegExp(`${entry.allowed}$`));
  await visitInsideApp(page, entry.denied);
  await expect(page).toHaveURL(new RegExp(`${entry.home}$`));
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
});
test("allowed deep link resumes after login and forbidden one returns to home", async ({ page }) => {
  await mockLogin(page, [org("member")]);
  await page.goto("/docs"); await fillLogin(page);
  await expect(page).toHaveURL(/\/docs$/);
  await page.goto("/manager"); await fillLogin(page);
  await expect(page).toHaveURL(/\/dashboard$/);
});
test("logout revokes the token and removes workspace access", async ({ page }) => {
  await mockLogin(page, [org("member")]);
  let revoked = 0;
  await page.route("**/api/v1/auth/logout", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers().authorization).toBe("Bearer mock-token");
    revoked += 1; await route.fulfill({ status: 204 });
  });
  await page.goto("/login"); await fillLogin(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await dismissWelcomeTour(page);
  await expect(page.getByRole("link", { name: "حساب سازمانی" })).toHaveCount(0);
  await visitInsideApp(page, "/docs");
  await expect(page).toHaveURL(/\/docs$/);
  await page.getByRole("button", { name: "مشاهده پروفایل من" }).click();
  const profile = page.getByRole("dialog", { name: "پروفایل من" });
  await expect(profile.getByRole("heading", { name: "اطلاعات فردی و سازمانی" })).toBeVisible();
  await expect(profile.getByText("بخش‌های قابل دسترسی", { exact: true })).toHaveCount(0);
  await expect(profile.locator(".notice")).toHaveCount(0);
  await expect(profile.getByRole("link", { name: "تغییر سازمان" })).toHaveCount(0);
  const logoutButton = profile.getByRole("button", { name: "خروج از حساب کاربری", exact: true });
  const confirmation = page.getByRole("dialog", { name: "از حساب کاربری خارج می‌شوید؟" });
  await logoutButton.click();
  await expect(confirmation).toContainText("برای دسترسی مجدد به هوژان، لازم است دوباره وارد حساب کاربری خود شوید.");
  expect(revoked).toBe(0);
  await expect(page).toHaveURL(/\/docs$/);
  await confirmation.getByRole("button", { name: "انصراف", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(profile).toBeVisible();
  await expect(logoutButton).toBeFocused();
  await expect(page).toHaveURL(/\/docs$/);
  expect(revoked).toBe(0);
  await logoutButton.click();
  await page.keyboard.press("Escape");
  await expect(confirmation).toHaveCount(0);
  await expect(profile).toBeVisible();
  expect(revoked).toBe(0);
  await logoutButton.click();
  await confirmation.getByRole("button", { name: "بستن پنجره" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(profile).toBeVisible();
  await expect(logoutButton).toBeFocused();
  await expect(page).toHaveURL(/\/docs$/);
  expect(revoked).toBe(0);
  await logoutButton.click();
  await confirmation.getByRole("button", { name: "خروج از حساب", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "ورود به هوژان" })).toBeEnabled();
  await expect.poll(() => revoked).toBe(1);
  await page.goBack(); await expect(page).toHaveURL(/\/login$/);
});
test("organization selection uses that organization's role", async ({ page }) => {
  await mockLogin(page, [org("owner", 2), org("trainee", 3), { ...org("member", 4), is_active: false }]);
  await page.goto("/login"); await fillLogin(page);
  await expect(page.getByRole("heading", { name: "انتخاب سازمان" })).toBeVisible();
  const select = page.getByRole("combobox", { name: "سازمان", exact: true });
  await expect(select.locator("option")).toHaveCount(3);
  await select.selectOption("3");
  await page.getByRole("button", { name: "ادامه به داشبورد" }).click();
  await expect(page).toHaveURL(/\/onboard$/);
  await dismissWelcomeTour(page);
  await visitInsideApp(page, "/manager"); await expect(page).toHaveURL(/\/onboard$/);
  await page.getByRole("button", { name: "مشاهده پروفایل من" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "تغییر سازمان" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("combobox", { name: "تغییر سازمان" }).selectOption("2");
  await page.getByRole("button", { name: "انتخاب سازمان" }).click();
  await expect(page).toHaveURL(/\/manager$/);
  await expect(page.getByTestId("welcome-tour")).toBeVisible();
  await expect(page.getByTestId("welcome-tour-slide")).toHaveAttribute("data-slide-id", "docs");
  await dismissWelcomeTour(page);
});
for (const role of ["admin", "team_manager", "manager", "unknown", ""]) test(`unsupported role (${role || "empty"}) cannot enter`, async ({ page }) => {
  await mockLogin(page, [org(role)]);
  await page.goto("/login"); await fillLogin(page);
  await expect(page.getByRole("alert")).toContainText("نقش دسترسی معتبر");
  await expect(page).toHaveURL(/\/login$/);
  await visitInsideApp(page, "/manager"); await expect(page).toHaveURL(/\/login$/);
});
test("shows a friendly error for rejected credentials", async ({ page }) => {
  await page.route("**/api/v1/auth/login", (route) => route.fulfill({ status: 422, json: { message: "Raw server error" } }));
  await page.goto("/login"); await fillLogin(page);
  await expect(page.getByRole("alert")).toHaveText("ایمیل یا رمز عبور درست نیست.");
});
test("tester shortcuts fill credentials without exposing them in the banner", async ({ page }) => {
  await page.goto("/login");
  const banner = page.getByRole("complementary", { name: "ورود آزمایشی" });
  await expect(banner.getByRole("button")).toHaveText(["مدیر تیم", "عضو تیم", "نیروی جدید"]);
  await expect(banner).not.toContainText("@hoozhan-ekm.ir");
  await banner.getByRole("button", { name: "مدیر تیم" }).click();
  await expect(page.getByLabel("ایمیل سازمانی")).toHaveValue("s.parchini@hoozhan-ekm.ir");
  await expect(page.getByLabel("رمز عبور", { exact: true })).toHaveValue("hoozhan123");
  await banner.getByRole("button", { name: "عضو تیم" }).click();
  await expect(page.getByLabel("ایمیل سازمانی")).toHaveValue("a.katani@hoozhan-ekm.ir");
  await banner.getByRole("button", { name: "نیروی جدید" }).click();
  await expect(page.getByLabel("ایمیل سازمانی")).toHaveValue("f.movaghari@hoozhan-ekm.ir");
});
