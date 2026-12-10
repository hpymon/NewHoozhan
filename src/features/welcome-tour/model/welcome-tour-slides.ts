import { isWorkspaceRole, pages, sidebarFor, type PageId } from "../../session/model/permissions.ts";

type SlideContent = { id: PageId; description: string; artwork: string };
export type WelcomeSlide = { id: PageId; title: string; description: string; image: string };

// Keep the approved copy and order. Manager-only modules are appended using the existing menu titles.
const catalog: readonly SlideContent[] = [
  { id: "chat", description: "سؤالات کاری خود را بپرسید و پاسخ آن‌ها را از دانش موجود در سازمان دریافت کنید.", artwork: "chat.webp" },
  { id: "team-qa", description: "با همکاران و متخصصان سازمان در ارتباط باشید و به سؤالات یکدیگر پاسخ دهید.", artwork: "team-qa.webp" },
  { id: "docs", description: "به منابع دانش، مستندات و فرآیندهای سازمان در فضایی یکپارچه دسترسی داشته باشید.", artwork: "docs.webp" },
  { id: "extract", description: "تجربیات خود را به دانشی ماندگار و ارزشمند برای سازمان تبدیل کنید.", artwork: "extract.webp" },
  { id: "code", description: "با کمک دستیار هوشمند، منطق کدها و ارتباط میان سرویس‌ها را بهتر درک کنید.", artwork: "code.webp" },
  { id: "lifecycle", description: "تغییرات مستندات را دنبال کنید و از تفاوت نسخه‌های مختلف آن‌ها مطلع شوید.", artwork: "lifecycle.webp" },
  { id: "reports", description: "کیفیت پاسخ‌های هوژان و بازخورد کاربران را بررسی کنید و فرصت‌های بهبود را بشناسید.", artwork: "reports.svg" },
  { id: "onboard", description: "از بدو ورود به سازمان، مسیر یادگیری متناسب با نقش خود را طی کنید و برای مسئولیت‌هایتان آماده شوید.", artwork: "onboard.webp" },
  { id: "assessment", description: "پس از تکمیل مسیر یادگیری، آزمون ارزیابی خود را آغاز کنید.", artwork: "onboard.webp" },
  { id: "paths", description: "مسیرهای یادگیری متناسب با نقش‌های شغلی را تعریف و فعالیت‌های آموزشی را مدیریت کنید.", artwork: "paths.svg" },
  { id: "manager-reports", description: "پیشرفت یادگیری نیروها را بررسی کنید و مراحل نیازمند پیگیری را بشناسید.", artwork: "manager-reports.svg" },
  { id: "approvals", description: "نسخه‌های پیشنهادی مستندات را بررسی و درباره تأیید یا رد آن‌ها تصمیم‌گیری کنید.", artwork: "approvals.svg" },
  { id: "roster", description: "با اعضای تیم، نقش‌های شغلی و مسئولیت‌های سازمانی آن‌ها آشنا شوید.", artwork: "roster.svg" },
];

export function slidesFor(role: unknown): WelcomeSlide[] {
  if (!isWorkspaceRole(role)) return [];
  const allowed = sidebarFor(role);
  return catalog.filter(({ id }) => allowed.includes(id)).map(({ id, description, artwork }) => ({
    id, title: pages[id].label, description, image: `/welcome-tour/${artwork}`,
  }));
}
