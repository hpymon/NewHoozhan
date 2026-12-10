import { create } from "zustand";
import { activeTeamPerson, chooseTeamPerson } from "./demo-identity";

// Sample-data context only. It never grants a route or changes the authenticated role.
export const useSessionStore = create<{ teamContext: string; teamPersonId: string; setTeamPerson: (id: string) => void }>((set) => ({
  teamContext: activeTeamPerson().team,
  teamPersonId: activeTeamPerson().id,
  setTeamPerson: (id) => { const person = chooseTeamPerson(id); if (person) set({ teamPersonId: person.id, teamContext: person.team }); },
}));
