import { Building2, CalendarHeart, Heart, type LucideIcon, PenLine, Store, UserRound, UsersRound } from "lucide-react";
import type { WrapType } from "@/lib/wrap/types";

const ICONS: Record<WrapType, LucideIcon> = {
  couple: Heart,
  group: UsersRound,
  custom: PenLine,
  business: Store,
  couple_manual: CalendarHeart,
  organisation: Building2,
  solo: UserRound,
};

export function TypeIcon({ type, className = "h-5 w-5" }: { type: WrapType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon className={className} strokeWidth={2} />;
}
