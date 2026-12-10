import { create } from "zustand";
import type { LoginSession } from "../api/auth";
import { readSavedSession, writeSavedSession } from "./session-persistence";

interface AuthState {
  session: LoginSession | null;
  organizationId: number | null;
  setSession: (session: LoginSession) => void;
  selectOrganization: (id: number) => boolean;
  clearSession: () => void;
}

const restored = readSavedSession();

export const useAuthStore = create<AuthState>((set, get) => ({
  session: restored?.session ?? null,
  organizationId: restored?.organizationId ?? null,
  setSession: (session) => {
    const organizationId = session.organizations.length === 1 ? session.organizations[0]?.id ?? null : null;
    writeSavedSession({ session, organizationId });
    set({ session, organizationId });
  },
  selectOrganization: (id) => {
    const session = get().session;
    if (!session?.organizations.some((org) => org.id === id && org.is_active && org.pivot?.is_active !== false)) return false;
    writeSavedSession({ session, organizationId: id });
    set({ organizationId: id });
    return true;
  },
  clearSession: () => {
    writeSavedSession(null);
    set({ session: null, organizationId: null });
  },
}));
