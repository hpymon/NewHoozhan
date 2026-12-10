import { gotoWorkspace, reloadWorkspace, switchRole } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
const fa = (n: number) => n.toLocaleString("fa-IR");

function metric(page: Page, i: number) { return page.locator(".approvals-stats .report-kpi strong").nth(i); }
const accident = "راهنمای ثبت حادثه خسارت";
const standard = "استاندارد نوشتن دانش سازمانی";
function review(page: Page, title: string) { return page.getByRole("button", { name: `بررسی نسخه ${title}`, exact: true }); }
async function openQueue(page: Page) {
  await gotoWorkspace(page, "/approvals");
  await expect(page.getByRole("heading", { name: "بررسی نسخه‌های جدید", exact: true })).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await gotoWorkspace(page, "/"); await switchRole(page, "مدیر تیم");
  await expect(page).toHaveURL(/\/manager$/);
  await expect(page.getByRole("heading", { name: /سلام علی/ })).toBeVisible();
});
test("dashboard handoff opens exact pending version and approval archives the previous revision", async ({ page }) => {
  await page.getByRole("button", { name: `بررسی ${accident}`, exact: true }).click();
  await page.getByRole("dialog").getByRole("link", { name: "صندوق تصمیم مدیر" }).click();
  await expect(page).toHaveURL(/\/approvals\?document=d1&version=1.1$/);
  const dialog = page.getByRole("dialog", { name: `بررسی نسخه: ${accident}` });
  await expect(dialog).toContainText("اصلاح مرحله اعتبارسنجی");
  await expect(dialog).toContainText("نمونه پیشنهادی");
  await expect(dialog).toContainText("v1.0"); await expect(dialog).toContainText("v1.1");
  await dialog.getByLabel("یادداشت تأیید (اختیاری)").fill("کنترل و تأیید شد");
  await dialog.getByRole("button", { name: "تأیید و انتشار", exact: true }).click();
  await expect(dialog).toHaveCount(0); await expect(metric(page, 0)).toHaveText(fa(1));
  await expect(metric(page, 1)).toHaveText(fa(9)); await expect(review(page, accident)).toHaveCount(0);
  await reloadWorkspace(page); await expect(metric(page, 0)).toHaveText(fa(1));
  await gotoWorkspace(page, "/manager"); await expect(page.locator(".manager-kpis .report-kpi strong").nth(3)).toHaveText(fa(1));
  await switchRole(page, "عضو تیم"); await expect(page).toHaveURL(/\/dashboard$/); await gotoWorkspace(page, "/lifecycle");
  await page.getByRole("button", { name: `تاریخچه ${accident}`, exact: true }).click();
  const history = page.getByRole("dialog");
  await history.getByRole("button", { name: "مشاهده نسخه 1.0", exact: true }).click();
  await expect(history).toContainText("آرشیوشده"); await expect(history).toContainText("نمونه آموزشی");
  await history.getByRole("button", { name: "بازگشت به تاریخچه" }).click();
  await history.getByRole("button", { name: "مشاهده نسخه 1.1", exact: true }).click();
  await expect(history).toContainText("منتشرشده"); await expect(history).toContainText("کنترل و تأیید شد"); await expect(history).toContainText("علی رضایی");
});
test("rejection requires a reason and preserves the previous active version", async ({ page }) => {
  await openQueue(page); await review(page, accident).click();
  await page.getByRole("button", { name: "رد با ذکر دلیل", exact: true }).click();
  const reject = page.getByRole("dialog", { name: "رد نسخه با ذکر دلیل" });
  await reject.getByLabel("علت رد نسخه *", { exact: true }).fill("   ");
  await reject.getByRole("button", { name: "ثبت رد نسخه", exact: true }).click();
  await expect(reject.getByRole("alert")).toContainText("علت رد نسخه الزامی است");
  await reject.getByLabel("علت رد نسخه *", { exact: true }).fill("اطلاعات کافی نیست");
  await reject.getByRole("button", { name: "ثبت رد نسخه", exact: true }).click();
  await expect(reject).toHaveCount(0); await expect(metric(page,0)).toHaveText(fa(1)); await expect(metric(page,1)).toHaveText(fa(9)); await expect(metric(page,2)).toHaveText(fa(1));
  await switchRole(page,"عضو تیم"); await expect(page).toHaveURL(/\/dashboard$/); await gotoWorkspace(page, "/lifecycle");
  await page.getByRole("button", { name: `تاریخچه ${accident}`, exact: true }).click();
  const history = page.getByRole("dialog");
  await history.getByRole("button", { name:"مشاهده نسخه 1.1", exact:true }).click(); await expect(history).toContainText("ردشده"); await expect(history).toContainText("اطلاعات کافی نیست");
  await history.getByRole("button", { name:"بازگشت به تاریخچه" }).click();
  await history.getByRole("button", { name:"مشاهده نسخه 1.0", exact:true }).click(); await expect(history).toContainText("منتشرشده");
});
test("new document approval updates source picker and the empty review queue", async ({ page }) => {
  await openQueue(page); await review(page, standard).click();
  let dialog = page.getByRole("dialog"); await expect(dialog).toContainText("سند هنوز نسخه منتشرشده ندارد");
  await dialog.getByRole("button", {name:"تأیید و انتشار",exact:true}).click();
  await expect(metric(page,1)).toHaveText(fa(10)); await expect(metric(page,0)).toHaveText(fa(1));
  await review(page, accident).click(); dialog=page.getByRole("dialog");
  await dialog.getByRole("button", {name:"تأیید و انتشار",exact:true}).click();
  await expect(page.getByText("همه نسخه‌ها بررسی شده‌اند.", {exact:true})).toBeVisible();
  await expect(metric(page,0)).toHaveText(fa(0));
  await switchRole(page,"عضو تیم"); await expect(page).toHaveURL(/\/dashboard$/); await gotoWorkspace(page, "/chat");
  await page.getByRole("button", {name:"انتخاب منابع"}).click();
  const picker=page.getByRole("dialog",{name:"انتخاب منابع دانش"});
  await picker.getByRole("textbox",{name:"جست‌وجو در منابع منتشرشده"}).fill(standard);
  await expect(picker.locator(".knowledge-picker-row")).toHaveCount(1); await expect(picker.locator(".knowledge-picker-row")).toContainText("v1.0");
  await picker.getByRole("textbox",{name:"جست‌وجو در منابع منتشرشده"}).fill(accident);
  await expect(picker.locator(".knowledge-picker-row")).toHaveCount(1); await expect(picker.locator(".knowledge-picker-row")).toContainText("v1.1");
});
test("stale deep link does not silently choose another pending version", async ({ page }) => {
  await gotoWorkspace(page, "/approvals?document=d1&version=1.0");
  await expect(page.getByRole("status").filter({hasText:"نسخه درخواست‌شده دیگر در انتظار بررسی نیست"})).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(metric(page,0)).toHaveText(fa(2)); await review(page,accident).click();
  await expect(page.getByRole("dialog")).toContainText("v1.1"); await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("Git tab displays all exact local commits without decision actions", async ({ page }) => {
  const requests: string[] = []; page.on("request", request => { if (request.url().includes("/api/") && !request.url().includes("/api/v1/auth/")) requests.push(request.url()); });
  await openQueue(page); await page.getByRole("button",{name:"نسخه‌های Git",exact:true}).click();
  await expect(page.getByRole("heading",{name:"مراجع نسخه Git",exact:true})).toBeVisible();
  await expect(page.getByText("مخزن واقعی متصل نیست",{exact:true})).toBeVisible();
  for (const [title,commit,file] of [["ثبت حادثه قطعی","a7f3c9d","HadesehService.java"],["محاسبه حق بیمه","b42f19a","HaghBimehService.java"],["ثبت پرونده خسارت","d581e40","ParvandehKhesaratService.java"]] as const) {
    await page.getByRole("button",{name:`مشاهده نسخه ${title}`,exact:true}).click(); const dialog=page.getByRole("dialog");
    await expect(dialog).toContainText(commit); await expect(dialog).toContainText(file); await expect(dialog.locator("pre")).toBeVisible();
    await expect(dialog.getByRole("button",{name:/تأیید|رد نسخه/})).toHaveCount(0); await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
  }
  await page.getByRole("button",{name:"نسخه‌های اسناد",exact:true}).click(); await expect(metric(page,0)).toHaveText(fa(2));
  expect(requests).toEqual([]);
});
test("approval workspace is accessible only to the manager demo role",async({page})=>{
  await openQueue(page); await switchRole(page,"عضو تیم"); await expect(page).toHaveURL(/\/dashboard$/);
  await gotoWorkspace(page, "/approvals?document=d1&version=1.1"); await expect(page).toHaveURL(/\/dashboard$/); await expect(page.getByRole("button",{name:"تأیید و انتشار"})).toHaveCount(0);
});
for(const viewport of [{width:1366,height:768},{width:1440,height:900},{width:1920,height:1080}]) {
  test(`approvals desktop ${viewport.width}x${viewport.height}: no horizontal overflow`,async({page})=>{
    const errors:string[]=[]; page.on("pageerror",e=>errors.push(e.message)); await page.setViewportSize(viewport); await openQueue(page);
    await expect(review(page,standard)).toBeVisible(); expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
    await page.getByRole("button",{name:"نسخه‌های Git",exact:true}).click(); await expect(page.locator(".approval-git-card")).toHaveCount(3);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true); expect(errors).toEqual([]);
  });
}
