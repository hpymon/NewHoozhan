import { teamPerson } from "./demo-people.ts";
import type { Person } from "./roles.ts";
export const TEAM_PERSON_KEY = "hoozhan:demo:team-person";
const defaultPerson = teamPerson("p4");
if (!defaultPerson) throw new Error("Missing default demo team member");
function initialPerson(fallback: Person): Person {
  try { return teamPerson(globalThis.sessionStorage.getItem(TEAM_PERSON_KEY) ?? "") ?? fallback; }
  catch { return fallback; }
}
let activePerson = initialPerson(defaultPerson);
export function activeTeamPerson(): Person { return activePerson; }
export function chooseTeamPerson(id: string): Person | undefined {
  const person = teamPerson(id);
  if (!person) return undefined;
  activePerson = person;
  try { globalThis.sessionStorage.setItem(TEAM_PERSON_KEY, person.id); } catch { /* In-memory fallback. */ }
  return person;
}
