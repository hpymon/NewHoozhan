import { gotoWorkspace } from "./authenticated-workspace";
import { expect, test, type Page } from "@playwright/test";
import type { Journey } from "../../src/features/onboarding/api/onboarding-api";

// Test-only fixture for the existing /v1/onboarding API, not a local app store.
function mockJourney(page: Page) {
  const path = { id: "1", job: "Backend", title: "مسیر آزمایشی", stages: [
    { id: "s1", title: "آشنایی با سازمان", subtitle: "مرحله اول", tasks: [{ id: "t1", title: "مطالعه راهنماها", stageId: "s1", resourceIds: ["r1", "r2"], custom: false }] },
    { id: "s2", title: "تمرین عملی", subtitle: "مرحله دوم", tasks: [{ id: "t2", title: "تمرین بدون سند", stageId: "s2", resourceIds: [], custom: false }] },
    { id: "s3", title: "آماده شروع کار", subtitle: "مرحله آخر", tasks: [] },
  ] };
  const done = new Set<string>();
  const read = new Set<string>();
  const writes: string[] = [];
  const custom = { id: "t3", title: "فعالیت تکمیلی", stageId: "s3", resourceIds: [], custom: true };
  const resources = [
    { id: "r1", docId: "00000000-0000-4000-8000-000000000001", title: "راهنمای اول", time: "" },
    { id: "r2", docId: "00000000-0000-4000-8000-000000000002", title: "راهنمای دوم", time: "" },
  ];
  function snapshot(): Journey {
    const stages = path.stages.map(stage => {
      const tasks = stage.id === "s3" ? [...stage.tasks, custom] : stage.tasks;
      const total = tasks.length, count = tasks.filter(task => done.has(task.id)).length;
      return { ...stage, tasks, total, count, percent: count === total && total > 0 ? 100 : 0, completed: count === total && total > 0 };
    });
    const total = 3, count = done.size, next = stages.findIndex(stage => !stage.completed);
    return { assigned: true, path, stages, resources, done: [...done], read: [...read], total, count, percent: Math.round(count / total * 100), finished: count === total, activeIndex: next < 0 ? stages.length - 1 : next, completedStages: stages.filter(s => s.completed).length };
  }
  const ready = page.route("**/api/v1/onboarding/me**", async route => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (request.method() === "GET" && pathname.endsWith("/me")) return route.fulfill({ json: snapshot() });
    const task = /\/tasks\/([^/]+)\/completion$/.exec(pathname);
    const resource = /\/resources\/([^/]+)\/read$/.exec(pathname);
    if (request.method() === "PUT" && task?.[1]) {
      const id = task[1], value = request.postDataJSON().completed === true;
      writes.push(`task:${id}:${value}`);
      if (value) done.add(id); else done.delete(id);
    } else if (request.method() === "PUT" && resource?.[1]) {
      const id = resource[1], value = request.postDataJSON().read === true;
      writes.push(`read:${id}:${value}`);
      if (value) read.add(id); else read.delete(id);
    } else return route.fulfill({ status: 404, json: { message: "Unexpected test request" } });
    return route.fulfill({ json: snapshot() });
  });
  return { ready, writes };
}
const progress = (page: Page) => page.getByRole("progressbar", { name: "پیشرفت مسیر یادگیری" });
const resource = (page: Page, title: string) => page.locator(".journey-resource-row").filter({ hasText: title });

test("all attached resources must be read for auto-completion; the map and Next cannot skip unfinished stages", async ({ page }) => {
  const api = mockJourney(page); await api.ready;
  await gotoWorkspace(page, "/onboard", "new");
  const task = page.getByRole("checkbox", { name: "مطالعه راهنماها", exact: true });
  const next = page.getByRole("button", { name: "مرحله بعد" });
  const secondStage = page.locator(".journey-stop").filter({ hasText: "تمرین عملی" });
  await expect(task).not.toBeChecked();
  await expect(next).toBeDisabled();
  await expect(secondStage).toBeDisabled();
  await expect(page.getByRole("button", { name: "مرحله قبل" })).toHaveCount(0);
  await expect(page.locator(".journey-mentor")).toHaveCount(0);
  await resource(page, "راهنمای اول").getByRole("button", { name: "باز کردن" }).click();
  await expect(page.getByRole("dialog")).toContainText("راهنمای اول");
  await page.keyboard.press("Escape");
  expect(api.writes).toEqual([]);
  await resource(page, "راهنمای اول").getByRole("button", { name: "مطالعه کردم" }).click();
  await expect(resource(page, "راهنمای اول").getByRole("button", { name: "مطالعه شده" })).toBeVisible();
  await expect(task).not.toBeChecked();
  await expect(next).toBeDisabled();
  await resource(page, "راهنمای دوم").getByRole("button", { name: "مطالعه کردم" }).click();
  await expect(task).toBeChecked();
  await expect(progress(page)).toHaveAttribute("value", "33");
  await expect(next).toBeEnabled();
  expect(api.writes).toEqual(["read:r1:true", "read:r2:true", "task:t1:true"]);
  await page.reload();
  await page.locator(".journey-stop").filter({ hasText: "آشنایی با سازمان" }).click();
  await expect(task).toBeChecked();
  await expect(resource(page, "راهنمای اول").getByRole("button", { name: "مطالعه شده" })).toBeVisible();
  await resource(page, "راهنمای اول").getByRole("button", { name: "مطالعه شده" }).click();
  await expect(task).not.toBeChecked();
  await expect(secondStage).toBeDisabled();
});

test("manual tasks still work, and assessment polls real progress before navigating", async ({ page }) => {
  const api = mockJourney(page); await api.ready;
  let creates = 0, reads = 0, sourceReads = 0, submits = 0, resultReads = 0;
  let sourcesReady = false;
  await page.route(/\/api\/v1\/documents(?:\?.*)?$/, async route => {
    sourceReads += 1;
    const request = route.request();
    expect(request.method()).toBe("GET");
    expect(request.headers()["x-api-key"]).toBeUndefined();
    const rows = [
      { id: "00000000-0000-4000-8000-000000000001", title: "راهنمای اول", published_version_id: "00000000-0000-4000-8000-000000000101", published_version: { id: "00000000-0000-4000-8000-000000000101", rag_status: "ready" } },
      { id: "00000000-0000-4000-8000-000000000002", title: "راهنمای دوم", published_version_id: "00000000-0000-4000-8000-000000000102", published_version: { id: "00000000-0000-4000-8000-000000000102", rag_status: sourcesReady ? "ready" : "pending" } },
    ];
    return route.fulfill({ json: { data: rows, last_page: 1 } });
  });
  await page.route(/\/assessment-api\/quizzes(?:\/[^/?]+(?:\/(?:submit|result))?)?$/, async route => {
    const request = route.request();
    expect(request.headers()["x-user-id"]).toBe("1");
    expect(request.headers()["x-api-key"]).toBeUndefined(); // server-only proxy credential
    if (request.url().endsWith("/submit")) {
      expect(request.method()).toBe("POST");
      submits += 1;
      expect(request.postDataJSON()).toEqual({ answers: { q1: 2, q2: 1, q3: 3, q4: 0 } });
      return route.fulfill({ status: 202, json: { status: "grading" } });
    }
    if (request.url().endsWith("/result")) {
      expect(request.method()).toBe("GET");
      resultReads += 1;
      return route.fulfill({ json: resultReads < 2 ? { status: "grading" } : { status: "completed", percentage: 75 } });
    }
    if (request.method() === "POST") {
      creates += 1;
      expect(request.postDataJSON()).toEqual({ document_ids: ["00000000-0000-4000-8000-000000000101", "00000000-0000-4000-8000-000000000102"], difficulty: "hard" });
      return route.fulfill({ json: { id: "quiz-1" } });
    }
    reads += 1;
    return route.fulfill({ json: { total: 4, completed: Math.min(4, reads * 2 - 2), questions: Array.from({ length: 4 }, (_, i) => ({ id: `q${i + 1}`, text: `سؤال نمونه ${i + 1}`, options: ["گزینه اول", "گزینه دوم", "گزینه سوم", "گزینه چهارم"] })) } });
  });
  await gotoWorkspace(page, "/onboard", "new");
  await resource(page, "راهنمای اول").getByRole("button", { name: "مطالعه کردم" }).click();
  await resource(page, "راهنمای دوم").getByRole("button", { name: "مطالعه کردم" }).click();
  await page.getByRole("button", { name: "مرحله بعد" }).click();
  await page.getByRole("checkbox", { name: "تمرین بدون سند" }).check();
  await page.getByRole("button", { name: "مرحله بعد" }).click();
  const assessment = page.getByRole("button", { name: "ارزیابی", exact: true });
  await expect(assessment).toBeDisabled();
  await expect(page.getByRole("button", { name: "مرحله بعد" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "فعالیت تکمیلی", exact: true }).check();
  await expect(progress(page)).toHaveAttribute("value", "100");
  await assessment.click();
  const dialog = page.getByRole("dialog", { name: "ایجاد آزمون" });
  const bar = dialog.getByRole("progressbar", { name: "پیشرفت ایجاد آزمون" });
  const start = dialog.getByRole("button", { name: "شروع ارزیابی" });
  await expect(dialog.getByRole("alert")).toContainText("راهنمای دوم");
  await expect(dialog.getByRole("alert")).toContainText("در حال پردازش");
  expect(creates).toBe(0);
  sourcesReady = true;
  await dialog.getByRole("button", { name: "تلاش مجدد" }).click();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(bar).toHaveAttribute("aria-valuenow", "0");
  await expect(start).toHaveCount(0);
  await expect(bar).toHaveAttribute("aria-valuenow", "50");
  await expect(start).toHaveCount(0);
  await expect(bar).toHaveAttribute("aria-valuenow", "100", { timeout: 12000 });
  await expect(start).toBeVisible();
  expect(creates).toBe(1);
  await page.keyboard.press("Escape");
  await assessment.click();
  await expect(start).toBeVisible();
  expect(creates).toBe(1);
  expect(sourceReads).toBe(2);
  await start.click();
  await expect(page).toHaveURL(/\/assessment$/);
  await expect(page.getByRole("heading", { name: "ارزیابی", exact: true })).toBeVisible();
  await expect(page.getByText("سؤال نمونه 1", { exact: true })).toBeVisible();
  await expect(page.getByText("سؤال نمونه 2", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("progressbar", { name: "پیشرفت ایجاد آزمون" })).toHaveCount(0);
  await expect(page.getByRole("radio")).toHaveCount(4);
  await expect(page.locator(".assessment-option-letter")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "قبلی", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "بعدی", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: "گزینه اول" }).check();
  await page.getByRole("button", { name: "بعدی", exact: true }).click();
  await page.getByRole("radio", { name: "گزینه دوم" }).check();
  await page.getByRole("button", { name: "قبلی", exact: true }).click();
  await expect(page.getByRole("radio", { name: "گزینه اول" })).toBeChecked();
  await page.getByRole("radio", { name: "گزینه سوم" }).check();
  await page.getByRole("button", { name: "بعدی", exact: true }).click();
  await expect(page.getByRole("radio", { name: "گزینه دوم" })).toBeChecked();
  await page.getByRole("button", { name: "بعدی", exact: true }).click();
  await page.getByRole("radio", { name: "گزینه چهارم" }).check();
  await page.getByRole("button", { name: "بعدی", exact: true }).click();
  await expect(page.getByRole("button", { name: "بعدی", exact: true })).toHaveCount(0);
  const submit = page.getByRole("button", { name: "ثبت آزمون", exact: true });
  await expect(submit).toBeDisabled();
  expect(submits).toBe(0);
  await page.getByRole("radio", { name: "گزینه اول" }).check();
  await submit.click();
  await expect(page.getByText("آزمون در حال تصحیح است، منتظر بمانید")).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "تصحیح آزمون" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "نتیجه ارزیابی" })).toBeVisible({ timeout: 12000 });
  await expect(page.getByText("۷۵٪", { exact: true })).toBeVisible();
  expect(submits).toBe(1);
  expect(resultReads).toBe(2);
  await expect(page.getByRole("navigation", { name: "منوی اصلی" }).getByRole("link").last()).toHaveText("ارزیابی");
  await page.getByRole("navigation", { name: "منوی اصلی" }).getByRole("link", { name: "مسیر یادگیری من" }).click();
  await page.getByRole("button", { name: "مرحله قبل" }).click();
  await expect(page.locator(".journey-stop").filter({ hasText: "تمرین عملی" })).toHaveAttribute("aria-pressed", "true");
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
  test(`onboarding ${viewport.width}x${viewport.height}: no horizontal overflow`, async ({ page }) => {
    const api = mockJourney(page); await api.ready;
    const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize(viewport);
    await gotoWorkspace(page, "/onboard", "new");
    await expect(page.getByRole("heading", { name: "مسیر یادگیری من", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}
