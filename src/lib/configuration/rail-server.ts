import { getTranslations } from "next-intl/server";

import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import type { AuthUser } from "@/lib/auth/types";

import {
  buildConfigurationRailGroups,
  type ConfigurationRailGroup,
  type ConfigurationRailItemId,
} from "./rail-groups";
import { getConfigurationSummary, type ConfigurationSummary } from "./summary";
import { pastorWarnCount } from "./summary-model";

/** The rail must not hold a screen back: counts that take longer than this are left out. */
const RAIL_COUNTS_TIMEOUT_MS = 1500;

function summaryForRail(): Promise<ConfigurationSummary | null> {
  return Promise.race([
    getConfigurationSummary().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), RAIL_COUNTS_TIMEOUT_MS)),
  ]);
}

/**
 * Rail groups for this user, localised; only screens the user can open, with
 * the counts the Resumen already computed (a failed area shows no count).
 */
export async function getConfigurationRailGroups(user: AuthUser): Promise<ConfigurationRailGroup[]> {
  const [t, summary] = await Promise.all([
    getTranslations("admin.configuration"),
    summaryForRail(),
  ]);

  const counts: Partial<Record<ConfigurationRailItemId, { count: number; warn?: boolean }>> = {};
  const districts = summary?.investiture?.status === "ok" ? pastorWarnCount(summary.investiture.data) : null;
  if (districts) counts.investitureWindow = { count: districts, warn: true };
  if (summary?.achievements?.status === "ok") {
    counts.achievements = { count: summary.achievements.data.active };
  }

  return buildConfigurationRailGroups({
    canOpen: (entry) => canAccessDashboardPath(user, entry.url),
    itemLabel: (id) => t(`rail.items.${id}`),
    groupLabel: (id) => (id === "summary" ? "" : t(`rail.groups.${id}`)),
    counts,
  });
}
