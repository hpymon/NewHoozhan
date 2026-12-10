import { BookOpen, Bot, ChartNoAxesCombined, ClipboardCheck, CodeXml, Compass, FileText, House, MessageCircle, RefreshCw, ShieldCheck, Sparkles, Users, type LucideIcon } from "lucide-react";
import type { IconName } from "@/features/session/model/permissions";
import type { Role } from "@/features/session/model/roles";
export const pageIcons: Record<IconName, LucideIcon> = {
  home: House, chat: MessageCircle, users: Users, book: BookOpen, spark: Sparkles,
  code: CodeXml, refresh: RefreshCw, chart: ChartNoAxesCombined, compass: Compass,
  file: FileText, bot: Bot, shield: ShieldCheck, assessment: ClipboardCheck,
};
export const roleIcons: Record<Role, LucideIcon> = {
  new: Compass, mentor: Users, team: BookOpen, manager: ChartNoAxesCombined, admin: ShieldCheck,
};
