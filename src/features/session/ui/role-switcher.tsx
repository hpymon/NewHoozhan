import { roleIcons } from "@/app/layout/icons";
import type { WorkspaceRole } from "../model/permissions";
import { roleLabels } from "../model/roles";

// Display only. Users cannot change their server-assigned role from the UI.
export function WorkspaceRoleBadge({ role }: { role: WorkspaceRole }) {
  const Icon = roleIcons[role];
  return <div className="role-trigger" aria-label={`نقش دسترسی: ${roleLabels[role]}`}>
    <span className="role-glyph"><Icon size={20} aria-hidden="true" /></span>
    <span className="role-trigger-copy"><small>فضای کاری</small><strong>{roleLabels[role]}</strong></span>
  </div>;
}
