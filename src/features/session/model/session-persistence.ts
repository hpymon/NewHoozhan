import { z } from "zod";
import { loginResponseSchema, type LoginSession } from "../api/auth";

const KEY = "hoozhan:auth:tab-session:v1";
const savedSchema = z.object({
  session: loginResponseSchema,
  organizationId: z.number().int().positive().nullable(),
});
export type SavedSession = { session: LoginSession; organizationId: number | null };

// sessionStorage survives reloads in this tab, but is removed on tab close.
// A server-managed HttpOnly refresh cookie is preferable for production.
export function readSavedSession(storage?: Storage): SavedSession | null {
  try {
    const store = storage ?? globalThis.sessionStorage;
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const parsed = savedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) { store.removeItem(KEY); return null; }
    const { session, organizationId } = parsed.data;
    if (organizationId !== null && !session.organizations.some((org) => org.id === organizationId && org.is_active && org.pivot?.is_active !== false)) {
      store.removeItem(KEY);
      return null;
    }
    return { session, organizationId };
  } catch {
    return null;
  }
}

export function writeSavedSession(value: SavedSession | null, storage?: Storage): void {
  try {
    const store = storage ?? globalThis.sessionStorage;
    if (value) store.setItem(KEY, JSON.stringify(value));
    else store.removeItem(KEY);
  } catch {
    // Private browsing / blocked storage: fall back to memory-only session.
  }
}
