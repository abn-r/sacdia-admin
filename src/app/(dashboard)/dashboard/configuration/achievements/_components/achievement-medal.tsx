import Image from "next/image";
import {
  Award,
  CalendarDays,
  GraduationCap,
  Lock,
  Tent,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { TIER_COLORS } from "@/lib/achievements/rules";
import type { AchievementTier } from "@/lib/api/achievements";
import { cn } from "@/lib/utils";

/** Category icon names the backend seeds (`achievement_categories.icon`) mapped to the panel's icons. */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "graduation-cap": GraduationCap,
  award: Award,
  "calendar-check": CalendarDays,
  compass: Tent,
  users: Users,
  flame: Zap,
};

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return (name && CATEGORY_ICONS[name]) || Award;
}

/** The icon of a category (or a lock), as an element so it is not created during render. */
export function CategoryGlyph({
  name,
  secret = false,
  className,
  style,
}: {
  name?: string | null;
  secret?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const props = { "aria-hidden": true as const, className, style };
  if (secret) return <Lock {...props} />;
  switch (name) {
    case "graduation-cap":
      return <GraduationCap {...props} />;
    case "calendar-check":
      return <CalendarDays {...props} />;
    case "compass":
      return <Tent {...props} />;
    case "users":
      return <Users {...props} />;
    case "flame":
      return <Zap {...props} />;
    default:
      return <Award {...props} />;
  }
}

interface AchievementMedalProps {
  tier: AchievementTier;
  secret?: boolean;
  /** Greyed out: the achievement is off. */
  inactive?: boolean;
  /** Category icon name; the medal shows its own image instead when it has one. */
  icon?: string | null;
  imageUrl?: string | null;
  size?: number;
  className?: string;
}

/**
 * The medal of an achievement: its badge image when it has one (never squashed:
 * one fixed side, `object-contain`), otherwise the tier colour with the category
 * icon, or a lock when the achievement is secret.
 */
export function AchievementMedal({
  tier,
  secret = false,
  inactive = false,
  icon,
  imageUrl,
  size = 36,
  className,
}: AchievementMedalProps) {
  const color = TIER_COLORS[tier] ?? TIER_COLORS.BRONZE;
  const wrapper = cn("relative inline-flex shrink-0 items-center justify-center", inactive && "grayscale opacity-60", className);

  if (imageUrl && !secret) {
    return (
      <span className={wrapper} style={{ width: size, height: size }} aria-hidden="true">
        <Image
          src={imageUrl}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="h-full w-auto max-w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span className={wrapper} style={{ width: size, height: size, color: color.ink }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 40 40" className="absolute inset-0">
        <circle cx="20" cy="20" r="19.5" fill={color.metal} />
        <circle cx="20" cy="20" r="15.5" fill="none" stroke={color.ink} strokeOpacity=".4" strokeWidth="1.5" />
      </svg>
      <CategoryGlyph name={icon} secret={secret} className="relative" style={{ width: Math.round(size * 0.44), height: Math.round(size * 0.44) }} />
    </span>
  );
}
