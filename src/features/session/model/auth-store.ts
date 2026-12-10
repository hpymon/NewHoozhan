import { create } from "zustand";
import type { LoginSession } from "../api/auth";

interface AuthState {
  session: LoginSession | null;
  organizationId: number | null;
  setSession: (session: LoginSession) => void;
  selectOrganization: (id: number) => boolean;
  clearSession: () => void;
}

// Real auth is separate from the demo role store. No token in browser storage.
export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  organizationId: null,
  setSession: (session) => set({
    session,
    organizationId: session.organizations.length === 1 ? session.organizations[0]?.id ?? null : null,
  }),
  selectOrganization: (id) => {
    if (!get().session?.organizations.some((org) => org.id === id)) return false;
    set({ organizationId: id });
    return true;
  },
  clearSession: () => set({ session: null, organizationId: null }),
}));
