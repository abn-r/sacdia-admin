import { useTranslations } from "next-intl";
import { Award, Gem, Medal, MinusCircle, type LucideIcon } from "lucide-react";

import { StatusBadge } from "@/components/ui/status-badge";

/** Recognition icon by position among the active tiers, best first. */
export function tierIcon(position: number | null | undefined): LucideIcon {
  if (position === 0) return Gem;
  if (position === 1) return Award;
  if (typeof position === "number" && position > 1) return Medal;
  return Award;
}

/** Position (0 = best) of a tier among the active tiers, matched by slug then name. */
export function tierPosition(
  tiers: readonly { slug: string; name: string }[],
  tier: { slug?: string | null; name?: string | null } | null | undefined,
): number | null {
  if (!tier) return null;
  const bySlug = tier.slug ? tiers.findIndex((item) => item.slug === tier.slug) : -1;
  if (bySlug >= 0) return bySlug;
  const byName = tier.name ? tiers.findIndex((item) => item.name === tier.name) : -1;
  return byName >= 0 ? byName : null;
}

export type TierChipProps = {
  /** Tier name as the API sends it («Oro»); `null` = no recognition yet. */
  name: string | null;
  /**
   * Position of the tier among the active tiers, best first: 0 = gem,
   * 1 = award, the rest = medal. Unknown position falls back to award.
   */
  position?: number | null;
  size?: "xs" | "sm" | "default";
  className?: string;
};

/**
 * Recognition of a club section in «Progreso anual»: tinted chip with icon and
 * name. Never a place number. Without a tier it reads «Sin reconocimiento».
 */
export function TierChip({ name, position, size = "sm", className }: TierChipProps) {
  const t = useTranslations("evaluation.progress.annual.recognition");
  if (!name) {
    return <StatusBadge intent="neutral" icon={MinusCircle} label={t("none")} size={size} className={className} />;
  }
  return <StatusBadge intent="progress-1" icon={tierIcon(position)} label={name} size={size} className={className} />;
}
