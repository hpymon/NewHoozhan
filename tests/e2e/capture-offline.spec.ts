import { gotoWorkspace, reloadWorkspace } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";

const summary = (page: Page) => page.locator(".capture-summary");
const save = (page: Page) => summary(page).getByRole("button", { name: "ثبت تجربه", exact: true });
const problem = (page: Page) => summary(page).getByRole("textbox", { name: "مشکل *", exact: true });
const solution = (page: Page) => summary(page).getByRole("textbox", { name: "راه‌حل *", exact: true });

test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/extract");
  await expect(page.getByRole("heading", { name: "اشتراک تجربه", exact: true })).toBeVisible();
  // Simulate the OS/browser offline signal while the loopback Vite server remains
  // reachable. No repository, storage, QueryClient or API response is mocked.
  const online = await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    window.dispatchEvent(new Event("offline"));
    return navigator.onLine;
  });
  expect(online).toBe(false);
});

test("offline signal: source picker still reads the local published catalog", async ({ page }) => {
  await summary(page).getByRole("button", { name: "انتخاب منابع" }).click();
  const picker = page.getByRole("dialog", { name: "انتخاب منابع دانش" });
  await expect(picker).toBeVisible();
  await picker.getByRole("textbox", { name: "جست‌وجو در منابع منتشرشده" }).fill("راهنمای ثبت حادثه خسارت");
  const source = picker.getByRole("checkbox");
  await source.click();
  await expect(source).toBeChecked();
  await picker.getByRole("button", { name: /تأیید انتخاب/ }).click();
  await expect(picker).toBeHidden();
  await expect(summary(page).getByText("راهنمای ثبت حادثه خسارت", { exact: true })).toBeVisible();
});

test("offline signal: missing solution is validated and the form unlocks", async ({ page }) => {
  await problem(page).fill("اعتبارسنجی محلی");
  await save(page).click();
  await expect(summary(page).getByRole("alert")).toContainText("مشکل و راه‌حل");
  await expect(save(page)).toBeEnabled();
  await expect(solution(page)).toBeEnabled();
  await expect(page).toHaveURL(/\/extract$/);
});

test("offline signal: valid experience saves to the shared catalog and survives reload", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/api/") && !new URL(request.url()).pathname.startsWith("/api/v1/auth/")) requests.push(request.url()); });
  await problem(page).fill("تجربه در وضعیت قطع اینترنت");
  await solution(page).fill("راه‌حل محلی ثبت شد");
  await save(page).click();
  await expect(page).toHaveURL(/\/docs$/);
  const detail = page.getByRole("button", { name: "جزئیات تجربه: تجربه در وضعیت قطع اینترنت" });
  await expect(detail).toBeVisible();
  await reloadWorkspace(page);
  await detail.click();
  await page.getByRole("button", { name: "مشاهده نسخه 1.0" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("در انتظار مدیر");
  await expect(dialog).toContainText("راه‌حل محلی ثبت شد");
  expect(requests).toEqual([]);
});
