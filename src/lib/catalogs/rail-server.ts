import { cache } from "react";
import { getTranslations } from "next-intl/server";

import { getAdminCatalogSummary } from "@/lib/api/admin-catalog-summary";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import type { NavTranslator } from "@/lib/auth/screen-catalog/screen-title";
import type { AuthUser } from "@/lib/auth/types";
import { sidebarItemMessageKey } from "@/navigation/sidebar/sidebar-i18n";

import { buildCatalogRailGroups, railCountsFromSummary, type CatalogRailGroup } from "./rail-groups";

/** One summary call per request (the layout and the index both build the rail). */
const loadRailCounts = cache(async (): Promise<Record<string, number> | undefined> => {
  try {
    const summary = await getAdminCatalogSummary();
    return railCountsFromSummary(summary.items);
  } catch {
    return undefined;
  }
});

/**
 * Rail groups for this user, localised. Only catalogs the user can open (same
 * gate as the page), each with its count of active rows from the summary
 * endpoint. A summary that fails or answers 403 leaves the rail without numbers.
 */
export async function getCatalogRailGroups(user: AuthUser): Promise<CatalogRailGroup[]> {
  const [tNav, t, counts] = await Promise.all([
    getTranslations("nav"),
    getTranslations("admin.catalogs"),
    loadRailCounts(),
  ]);
  const nav = tNav as unknown as NavTranslator;
  return buildCatalogRailGroups({
    canOpen: (entry) => canAccessDashboardPath(user, entry.url),
    catalogLabel: (entry) => {
      const key = sidebarItemMessageKey(entry.id);
      return nav.has(key) ? nav(key) : entry.id;
    },
    groupLabel: (id) => t(`rail.groups.${id}`),
    ...(counts ? { counts } : {}),
  });
}
