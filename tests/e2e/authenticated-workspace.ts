import { expect, type Page } from "@playwright/test";
import { destinationFor, type WorkspaceRole } from "../../src/features/session/model/permissions";

// TEST-ONLY network fixture. Real application code has no mock login or role switch.
const actors = {
  manager: { id: 5, name: "علی رضایی", role: "owner" },
  new: { id: 1, name: "مهسا احمدی", role: "trainee" },
  team: { id: 4, name: "مریم محمدی", role: "member" },
} satisfies Record<WorkspaceRole, { id: number; name: string; role: string }>;
const currentRole = new WeakMap<Page, WorkspaceRole>();
export async function dismissWelcomeTour(page: Page) {
  const tour = page.getByTestId("welcome-tour");
  await tour.getByRole("button", { name: "رد کردن", exact: true }).click();
  await expect(tour).toHaveCount(0);
}
export async function gotoWorkspace(page: Page, path: string, role: WorkspaceRole = currentRole.get(page) ?? "team", options: { dismissTour?: boolean } = {}) {
  currentRole.set(page, role);
  const actor = actors[role];
  await page.unroute("**/api/v1/auth/login");
  await page.route("**/api/v1/auth/login", (route) => route.fulfill({ json: {
    token: `test-${actor.role}`, user: { id: actor.id, name: actor.name, is_active: true },
    organizations: [{ id: 1, name: "سازمان آزمایشی", is_active: true, pivot: { is_active: true, role: actor.role } }],
  } }));
  await page.goto(path);
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("ایمیل سازمانی").fill("tester@example.test");
  await page.getByLabel("رمز عبور", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "ورود به هوژان" }).click();
  await expect(page).toHaveURL(new URL(destinationFor(role, path), page.url()).href);
  if (options.dismissTour !== false) await dismissWelcomeTour(page);
}
export async function reloadWorkspace(page: Page) {
  const url = new URL(page.url());
  await gotoWorkspace(page, url.pathname + url.search + url.hash);
}
export async function switchRole(page: Page, label: string) {
  const role = label === "مدیر تیم" ? "manager" : label === "نیروی جدید" ? "new" : label === "عضو تیم" ? "team" : null;
  if (!role) throw new Error(`Unsupported test account ${label}`);
  await gotoWorkspace(page, "/login", role);
}
