import type { Person } from "./roles.ts";

// Demo records migrated from prototype V24.
export const demoPeople: readonly Person[] = [
  {
    "id": "p1",
    "name": "مهسا احمدی",
    "job": "Backend",
    "appRole": "new",
    "team": "Core",
    "leader": "علی رضایی",
    "mentor": "نیلوفر کریمی",
    "start": "۱۴۰۵/۰۹/۱۰",
    "employeeCode": "1001"
  },
  {
    "id": "p2",
    "name": "نیلوفر کریمی",
    "job": "Frontend",
    "appRole": "mentor",
    "team": "Core",
    "leader": "علی رضایی",
    "mentor": "—",
    "start": "۱۴۰۵/۰۸/۲۰",
    "employeeCode": "1002"
  },
  {
    "id": "p3",
    "name": "سینا مرادی",
    "job": "تستر",
    "appRole": "new",
    "team": "QA",
    "leader": "مریم محمدی",
    "mentor": "نیلوفر کریمی",
    "start": "۱۴۰۵/۰۹/۰۹",
    "employeeCode": "1003"
  },
  {
    "id": "p4",
    "name": "مریم محمدی",
    "job": "تحلیلگر",
    "appRole": "team",
    "team": "Analysis",
    "leader": "علی رضایی",
    "mentor": "—",
    "start": "۱۴۰۵/۰۸/۱۵",
    "employeeCode": "1004"
  },
  {
    "id": "p5",
    "name": "علی رضایی",
    "job": "Backend",
    "appRole": "manager",
    "team": "Core",
    "leader": "—",
    "mentor": "—",
    "start": "۱۴۰۵/۰۸/۰۱",
    "employeeCode": "1005"
  },
  {
    "id": "p6",
    "name": "مدیر سامانه",
    "job": "Backend",
    "appRole": "admin",
    "team": "IT",
    "leader": "—",
    "mentor": "—",
    "start": "۱۴۰۵/۰۸/۰۱",
    "employeeCode": "1006"
  },
  // Additional named demo users; existing roles and employee records are unchanged.
  { id: "p7", name: "آرش کاظمی", job: "Backend", appRole: "team", team: "Core", leader: "علی رضایی", mentor: "—", start: "۱۴۰۵/۰۸/۲۰", employeeCode: "1007" },
  { id: "p8", name: "سارا حسینی", job: "تستر", appRole: "team", team: "QA", leader: "مریم محمدی", mentor: "—", start: "۱۴۰۵/۰۸/۲۱", employeeCode: "1008" },
];

export const demoTeamPeople = demoPeople.filter((person) => person.appRole === "team");
export const demoTeams = [...new Set(demoTeamPeople.map((person) => person.team))];
export function teamPerson(id: string): Person | undefined {
  return demoTeamPeople.find((person) => person.id === id);
}
