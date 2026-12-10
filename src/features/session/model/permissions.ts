import { isRole, type Role } from "./roles.ts";

export const pages = {
  dashboard: { label: "میز کار من", icon: "home" },
  chat: { label: "از هوژان بپرس", icon: "chat" },
  "team-qa": { label: "تعامل درون سازمانی", icon: "users" },
  docs: { label: "مستندات سازمانی", icon: "book" },
  extract: { label: "اشتراک تجربه", icon: "spark" },
  code: { label: "از کد بپرس", icon: "code" },
  lifecycle: { label: "تاریخچه مستندات", icon: "refresh" },
  reports: { label: "گزارش کیفیت پاسخ‌ها", icon: "chart" },
  onboard: { label: "مسیر یادگیری من", icon: "compass" },
  assessment: { label: "ارزیابی", icon: "assessment" },
  mentor: { label: "آن‌بوردینگ نیروها", icon: "compass" },
  "mentor-reports": { label: "گزارش پیشرفت", icon: "chart" },
  manager: { label: "داشبورد مدیریت", icon: "home" },
  paths: { label: "مسیر شغلی", icon: "compass" },
  approvals: { label: "بررسی نسخه‌ها", icon: "file" },
  "manager-reports": { label: "پیشرفت نیروها", icon: "chart" },
  roster: { label: "فهرست تیم", icon: "users" },
  agents: { label: "مدیریت Agentها", icon: "bot" },
  "agent-reports": { label: "گزارش Agentها", icon: "chart" },
  security: { label: "امنیت و دسترسی", icon: "shield" },
  members: { label: "اعضا و نقش‌ها", icon: "users" },
} as const;
export type PageId = keyof typeof pages;
export type IconName = (typeof pages)[PageId]["icon"];
// Keep legacy fixture roles in the domain model, but only these three have a workspace.
export const workspaceRoles = ["manager", "new", "team"] as const;
export type WorkspaceRole = (typeof workspaceRoles)[number];
export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return workspaceRoles.some((role) => role === value);
}
export const access: Record<Role, readonly PageId[]> = {
  new: ["onboard", "chat", "code", "team-qa", "extract", "assessment"],
  mentor: [],
  team: ["dashboard", "docs", "chat", "code", "team-qa", "extract", "lifecycle", "reports"],
  manager: ["manager", "paths", "manager-reports", "approvals", "roster", "docs", "code", "reports"],
  admin: [],
};
export function canAccess(role: unknown, page: unknown): boolean {
  return isRole(role) && isPageId(page) && access[role].includes(page);
}
const homes: Record<WorkspaceRole, PageId> = { manager: "manager", new: "onboard", team: "dashboard" };
export function homeFor(role: WorkspaceRole): PageId {
  return homes[role];
}
// The brand is the dashboard shortcut. The feature list is exactly the requested order.
export function sidebarFor(role: WorkspaceRole): readonly PageId[] {
  return role === "new" ? access[role] : access[role].filter((page) => page !== homeFor(role));
}
export function isPageId(value: unknown): value is PageId {
  return typeof value === "string" && Object.hasOwn(pages, value);
}
export function pagePath(page: PageId): `/${PageId}` {
  return `/${page}`;
}

// Resume only a permitted, internal bookmark; never follow external or forbidden URLs.
export function destinationFor(role: WorkspaceRole, requested: unknown): string {
  if (typeof requested === "string") {
    const match = /^\/([a-z-]+)([?#].*)?$/.exec(requested);
    const page = match?.[1];
    if (isPageId(page) && canAccess(role, page)) return pagePath(page) + (match?.[2] ?? "");
  }
  return pagePath(homeFor(role));
}
