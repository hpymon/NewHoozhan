import { expect, test } from "@playwright/test";
import { gotoWorkspace } from "./authenticated-workspace";
import { pages, type WorkspaceRole, type PageId } from "../../src/features/session/model/permissions";

const cases: { role: WorkspaceRole; id: PageId; header: string; absent: string[] }[] = [
  { role: "team", id: "chat", header: ".chat-heading", absent: [".chat-trust"] },
  { role: "team", id: "team-qa", header: ".bridge-heading", absent: [".bridge-team", ".bridge-select"] },
  { role: "team", id: "docs", header: ".knowledge-heading", absent: [] },
  { role: "team", id: "code", header: ".code-page-head", absent: [".code-hero"] },
  { role: "team", id: "extract", header: ".capture-heading", absent: [] },
  { role: "team", id: "lifecycle", header: ".lifecycle-heading", absent: [] },
  { role: "team", id: "reports", header: ".report-head", absent: [] },
  { role: "new", id: "onboard", header: ".journey-page-head", absent: [] },
  { role: "manager", id: "paths", header: ".path-workspace > header", absent: [] },
  { role: "manager", id: "manager-reports", header: ".report-head", absent: [] },
  { role: "manager", id: "approvals", header: ".approvals-heading", absent: [] },
  { role: "manager", id: "roster", header: ".roster-page > header", absent: [] },
];
for (const { role, id, header, absent } of cases) {
  test(`${id}: exact sidebar title and only requested header text removed`, async ({ page }) => {
    await gotoWorkspace(page, `/${id}`, role);
    const heading = page.locator(header);
    await expect(heading.getByRole("heading", { level: 1, name: pages[id].label, exact: true })).toBeVisible();
    await expect(heading.locator(".overline, p")).toHaveCount(0);
    for (const selector of absent) await expect(page.locator(selector)).toHaveCount(0);
  });
}
test("roster displays exactly the seven supplied names without invented roles", async ({ page }) => {
  await gotoWorkspace(page, "/roster", "manager");
  const rows = page.locator(".roster-table tbody tr");
  await expect(rows).toHaveCount(7);
  await expect(rows.locator("td:first-child strong")).toHaveText(["آوید کتانی", "سعید رنجبر", "بهراد فراهانی", "مهشاد ایزد پرست", "پریسا عباچی", "ناصر بیاتی", "ریحانه جلال نژاد"]);
  await expect(rows.first().locator("td").nth(1)).toHaveText("—");
});
test("chat suggestions use the current module labels", async ({ page }) => {
  await gotoWorkspace(page, "/chat", "team");
  const buttons = page.locator(".chat-suggestions button");
  await expect(buttons).toHaveText(["امکانات هوژان چیست؟", "چگونه سند را در مستندات سازمانی ثبت کنم؟", "تعامل درون سازمانی چگونه کار می‌کند؟", "اشتراک تجربه چیست؟"]);
});
