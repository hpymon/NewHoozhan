import { gotoWorkspace, reloadWorkspace, switchRole } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
const fa = (n: number) => n.toLocaleString("fa-IR");

function metric(page: Page, index: number) { return page.locator(".manager-kpis .report-kpi strong").nth(index); }
test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/"); await switchRole(page, "مدیر تیم");
  await expect(page).toHaveURL(/\/manager$/);
  await expect(page.locator(".manager-greeting").getByRole("heading", { name: /سلام علی/ })).toBeVisible();
  await expect(page.locator(".manager-command").getByRole("heading", { name: /سلام علی/ })).toHaveCount(0);
});
test("manager dashboard uses the V24 seed and exact pending-version preview", async ({ page }) => {
  for (const [index,n] of [4,2,0,2].entries()) await expect(metric(page,index)).toHaveText(fa(n));
  await expect(page.getByRole("progressbar", { name: "تکمیل کل فعالیت‌ها" })).toHaveAttribute("value","41");
  await expect(page.locator(".manager-bottom")).toContainText(`${fa(42)}٪`);
  const roster = page.getByRole("region", { name: "پیشرفت نیروها" }).locator(".manager-list-row");
  await expect(roster).toHaveCount(2);
  await expect(roster.nth(0)).toContainText("مهسا احمدی");
  await expect(roster.nth(1)).toContainText("سینا مرادی");
  const trigger = page.getByRole("button", { name: "بررسی راهنمای ثبت حادثه خسارت", exact:true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "بررسی نسخه: راهنمای ثبت حادثه خسارت" });
  await expect(dialog.getByText("نسخه فعلی", { exact:true })).toBeVisible();
  await expect(dialog.getByText("نسخه جدید", { exact:true })).toBeVisible();
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await expect(metric(page,3)).toHaveText(fa(2));
});
test("knowledge registration and personal activity update the manager dashboard from shared stores", async ({page}) => {
  await switchRole(page,"عضو تیم"); await gotoWorkspace(page, "/docs");
  await page.getByRole("button",{name:"افزودن سند"}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("عنوان سند",{exact:false}).fill("سند انتظار تصمیم مدیر");
  await dialog.getByLabel("متن قابل جست‌وجوی سند").fill("متن آزمایشی");
  await dialog.getByRole("button",{name:"ثبت و ارسال برای بررسی مدیر"}).click();
  await expect(dialog).toHaveCount(0);
  await switchRole(page,"منتور");
  await page.getByRole("button",{name:"افزودن فعالیت تکمیلی"}).click();
  await page.getByLabel("عنوان فعالیت").fill("فعالیت داشبورد مدیر");
  await page.getByRole("button",{name:"ثبت فعالیت تکمیلی"}).click();
  await switchRole(page,"مدیر تیم");
  await expect(metric(page,3)).toHaveText(fa(3));
  await expect(page.getByText("سند انتظار تصمیم مدیر",{exact:true})).toBeVisible();
  await expect(page.getByRole("progressbar",{name:"تکمیل کل فعالیت‌ها"})).toHaveAttribute("value","39");
  await reloadWorkspace(page);
  await expect(metric(page,3)).toHaveText(fa(3));
  await expect(page.getByRole("progressbar",{name:"تکمیل کل فعالیت‌ها"})).toHaveAttribute("value","39");
});
test("manager links carry the selected job and pending document to their existing routes",async({page})=>{
  await page.getByRole("link",{name:"تنظیم Backend",exact:true}).click();
  await expect(page).toHaveURL(/\/paths\?job=Backend$/);
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click();
  await page.getByRole("button",{name:"بررسی راهنمای ثبت حادثه خسارت",exact:true}).click();
  await page.getByRole("dialog").getByRole("link",{name:"صندوق تصمیم مدیر"}).click();
  await expect(page).toHaveURL(/\/approvals\?document=d1&version=1\.1$/);
  const review = page.getByRole("dialog", { name: "بررسی نسخه: راهنمای ثبت حادثه خسارت" });
  // The dashboard preview has the same title and note. Wait for the actual review form.
  await expect(review.getByRole("button", { name: "تأیید و انتشار", exact: true })).toBeVisible();
  await expect(review).toContainText("اصلاح مرحله اعتبارسنجی");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/approvals$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".dialog-overlay[data-state='open']")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "بررسی نسخه راهنمای ثبت حادثه خسارت", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "صفحه اصلی هوژان", exact: true }).click();
  await page.getByRole("link",{name:"تحلیل پیشرفت نیروها",exact:true}).click();
  await expect(page).toHaveURL(/\/manager-reports$/);
  await expect(page.getByRole("heading", { name: "پیشرفت نیروها", exact: true })).toBeVisible();
});
for(const viewport of [{width:1366,height:768},{width:1440,height:900},{width:1920,height:1080}]) {
  test(`manager desktop ${viewport.width}x${viewport.height}: no page overflow`,async({page})=>{
    const errors:string[]=[]; page.on("pageerror",error=>errors.push(error.message));
    await page.setViewportSize(viewport); await reloadWorkspace(page);
    await expect(page.locator(".manager-bottom")).toBeVisible();
    await expect(page.getByRole("region",{name:"مسیر شغلی"}).locator(".manager-list-row")).toHaveCount(viewport.height<=800?3:4);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=window.innerHeight+1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
