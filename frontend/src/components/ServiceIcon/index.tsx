import {
  Briefcase,
  Building2,
  CalendarCheck,
  Code,
  GraduationCap,
  Handshake,
  Headset,
  House,
  Lightbulb,
  type LucideIcon,
  Megaphone,
  MessagesSquare,
  PenTool,
  Rocket,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  Wrench,
} from "lucide-react";

import type { ServiceIconName } from "@/lib/directus/services";

// Volby pole Ikona u služby v Directusu (cms/directus-config) → komponenta lucide-react.
// Record přes všechny hodnoty: nová volba v CMS bez ikony tady skončí chybou TypeScriptu.
const ICONS: Record<ServiceIconName, LucideIcon> = {
  lightbulb: Lightbulb,
  briefcase: Briefcase,
  "messages-square": MessagesSquare,
  "pen-tool": PenTool,
  code: Code,
  wrench: Wrench,
  settings: Settings,
  headset: Headset,
  "trending-up": TrendingUp,
  users: Users,
  "shield-check": ShieldCheck,
  rocket: Rocket,
  megaphone: Megaphone,
  "calendar-check": CalendarCheck,
  house: House,
  "building-2": Building2,
  truck: Truck,
  handshake: Handshake,
  "graduation-cap": GraduationCap,
  sparkles: Sparkles,
};

type Props = {
  name: ServiceIconName | null | undefined;
  className?: string;
};

export function ServiceIcon({ name, className }: Props) {
  const Icon = (name && ICONS[name]) || Sparkles;
  return <Icon aria-hidden="true" strokeWidth={1.5} className={className} />;
}
