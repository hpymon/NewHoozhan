import type { WorkspaceRole } from "./permissions.ts";

// The backend owns roles. Do not infer privileges from user IDs, email, or demo state.
// The API contract uses owner, trainee and member; legacy UI names are internal only.
// Support common named role representations; numeric IDs and unknown roles fail closed.
export interface RoleFields {
  role?: unknown;
  roles?: unknown;
  role_name?: unknown;
  role_slug?: unknown;
}
interface Membership extends RoleFields {
  id: number;
  is_active: boolean;
  pivot?: (RoleFields & { is_active: boolean }) | undefined;
}
interface RoleSession extends RoleFields {
  token: string;
  user: RoleFields & { is_active: boolean };
  organizations: readonly Membership[];
}

export function normalizeWorkspaceRole(value: unknown): WorkspaceRole | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const role = value as Record<string, unknown>;
    return normalizeWorkspaceRole(role.slug ?? role.code ?? role.name ?? role.key);
  }
  if (typeof value !== "string") return null;
  switch (value.trim().toLowerCase()) {
    case "owner": return "manager";
    case "trainee": return "new";
    case "member": return "team";
    default: return null;
  }
}

function candidates(fields: RoleFields | undefined): unknown[] {
  if (!fields) return [];
  const result = [fields.role, fields.role_name, fields.role_slug].filter((value) => value !== undefined && value !== null);
  if (fields.roles !== undefined && fields.roles !== null) {
    if (Array.isArray(fields.roles) && fields.roles.length) result.push(...fields.roles);
    else result.push(fields.roles);
  }
  return result;
}
function resolve(values: unknown[]): WorkspaceRole | null {
  const roles = values.map(normalizeWorkspaceRole);
  const first = roles[0];
  return first && roles.every((role) => role === first) ? first : null;
}

export function workspaceRoleFor(session: RoleSession | null, organizationId: number | null): WorkspaceRole | null {
  if (!session?.token?.trim() || !session.user.is_active || organizationId === null) return null;
  const organization = session.organizations.find((org) => org.id === organizationId && org.is_active && org.pivot?.is_active !== false);
  if (!organization) return null;
  // Organization membership overrides global fields; an explicit but unknown role never falls back.
  const scoped = [...candidates(organization.pivot), ...candidates(organization)];
  if (scoped.length) return resolve(scoped);
  // Global role is only unambiguous for a single active membership.
  if (session.organizations.filter((org) => org.is_active && org.pivot?.is_active !== false).length !== 1) return null;
  return resolve([...candidates(session.user), ...candidates(session)]);
}
