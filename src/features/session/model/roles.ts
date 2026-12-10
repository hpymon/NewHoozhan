export const roleIds = ["new", "mentor", "team", "manager", "admin"] as const;
export type Role = (typeof roleIds)[number];
export const roleLabels: Record<Role, string> = {
  new: "نیروی جدید", mentor: "منتور", team: "عضو تیم", manager: "مدیر تیم", admin: "ادمین",
};
export const roleDescriptions: Record<Role, string> = {
  new: "مسیر یادگیری و شروع کار", mentor: "راهنمایی و پیشرفت نیروها",
  team: "دسترسی به دانش و همکاری", manager: "مسیرهای شغلی و مدیریت تیم",
  admin: "اعضا، Agentها و دسترسی‌ها",
};
export interface Person {
  id: string; name: string; job: string; appRole: Role; team: string; leader: string;
  mentor: string; start: string; employeeCode: string;
}
export function isRole(value: unknown): value is Role {
  return typeof value === "string" && roleIds.some((role) => role === value);
}
export function selectPerson(people: readonly Person[], role: Role): Person | undefined {
  return people.find((person) => person.appRole === role);
}
export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("") || "ه";
}
