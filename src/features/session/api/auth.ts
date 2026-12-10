import { z } from "zod";
import { apiClient } from "@/shared/api/client";

const roleFields = { role: z.unknown().optional(), roles: z.unknown().optional(), role_name: z.unknown().optional(), role_slug: z.unknown().optional() };

const organizationSchema = z.object({
  ...roleFields,
  id: z.number().int().positive(),
  name: z.string().min(1),
  is_active: z.boolean(),
  pivot: z.object({ ...roleFields, is_active: z.boolean() }).optional(),
});

export const loginResponseSchema = z.object({
  ...roleFields,
  token: z.string().min(1),
  user: z.object({ ...roleFields, id: z.number().int().positive(), name: z.string().min(1), is_active: z.literal(true) }),
  organizations: z.array(organizationSchema),
});

export type LoginSession = z.infer<typeof loginResponseSchema>;

export async function login(email: string, password: string, signal: AbortSignal): Promise<LoginSession> {
  const { data } = await apiClient.post<unknown>("/v1/auth/login", { email, password }, { signal, withCredentials: false });
  const session = loginResponseSchema.parse(data);
  return { ...session, organizations: session.organizations.filter((org) => org.is_active && org.pivot?.is_active !== false) };
}

export async function logout(token: string, signal: AbortSignal): Promise<void> {
  await apiClient.post("/v1/auth/logout", undefined, {
    signal,
    withCredentials: false,
    headers: { Authorization: `Bearer ${token}` },
  });
}
