import { gotoWorkspace } from "./authenticated-workspace";
import { expect, test } from "@playwright/test";

test("Persian UI loads its own variable font and technical code remains monospace", async ({ page }) => {
  const fontRequests: string[] = [];
  page.on("request", (request) => { if (request.resourceType() === "font") fontRequests.push(request.url()); });
  await gotoWorkspace(page, "/");
  const heading = page.getByRole("heading", { name: /سلام/ });
  await expect(heading).toBeVisible();
  const persianFont = /Vazirmatn Variable/;
  await expect(page.locator("body")).toHaveCSS("font-family", persianFont);
  await expect(heading).toHaveCSS("font-family", persianFont);
  await expect(page.getByRole("textbox", { name: "سؤال از دانش سازمانی" })).toHaveCSS("font-family", persianFont);
  await expect(page.getByRole("button", { name: "بپرس", exact: true })).toHaveCSS("font-family", persianFont);
  const loaded = await page.evaluate(async () => {
    const sample = "هوژان؛ دانش و همکاری سازمانی ۱۲۳۴۵۶۷۸۹۰";
    const faces = await Promise.all([500, 850].map((weight) => document.fonts.load(`${weight} 15px "Vazirmatn Variable"`, sample)));
    return faces.every((group) => group.length > 0 && group.every((face) => face.status === "loaded"));
  });
  expect(loaded).toBe(true);
  expect(fontRequests.length).toBeGreaterThan(0);
  expect(fontRequests.every((url) => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
  await page.getByRole("button", { name: "مشاهده پروفایل من" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("font-family", persianFont);
  await page.keyboard.press("Escape");
  await gotoWorkspace(page, "/code");
  await expect(page.getByRole("heading", { name: "پرسش از سورس کد", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "نمایش جزئیات فنی" }).click();
  await expect(page.locator(".code-sample")).toHaveCSS("font-family", /monospace/);
  await expect(page.locator(".code-source-meta")).toHaveCSS("font-family", /monospace/);
});
