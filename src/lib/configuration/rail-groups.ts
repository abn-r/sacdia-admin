/**
 * Grouping of the Configuración rail (lista lateral). Pure: the server wrapper
 * supplies the permission predicate and the localised labels, so the grouping,
 * the filter by permission and the "first visible item" rule are testable.
 *
 * Several items live outside `/dashboard/configuration` (scoring categories,
 * role requirements, evidence templates); each of those routes wraps itself in
 * the same frame so the rail follows the user across them.
 */

export type ConfigurationRailGroupId = "summary" | "investiture" | "evaluation" | "system";

export type ConfigurationRailItemId =
  | "summary"
  | "investitureWindow"
  | "evidenceTemplates"
  | "scoringCategories"
  | "roleRequirements"
  | "achievements"
  | "variables";

export interface ConfigurationRailEntry {
  id: ConfigurationRailItemId;
  /** Real route of the screen (also what the permission gate resolves). */
  url: string;
  /** Section anchor inside the same screen; not part of the gate. */
  hash?: string;
}

export interface ConfigurationRailGroupDef {
  id: ConfigurationRailGroupId;
  entries: readonly ConfigurationRailEntry[];
}

export const INVESTITURE_SETTINGS_URL = "/dashboard/configuration/investiture";
export const CONFIGURATION_SUMMARY_URL = "/dashboard/configuration";

export const CONFIGURATION_RAIL_GROUPS: readonly ConfigurationRailGroupDef[] = [
  // The index is the Resumen now: first, with no group title.
  { id: "summary", entries: [{ id: "summary", url: CONFIGURATION_SUMMARY_URL }] },
  {
    id: "investiture",
    entries: [
      // Window and pastors are one screen (V2).
      { id: "investitureWindow", url: INVESTITURE_SETTINGS_URL },
      { id: "evidenceTemplates", url: "/dashboard/clubs/evidence-folders/templates" },
    ],
  },
  {
    id: "evaluation",
    entries: [
      { id: "achievements", url: "/dashboard/configuration/achievements" },
      { id: "scoringCategories", url: "/dashboard/settings/scoring-categories" },
      { id: "roleRequirements", url: "/dashboard/role-requirements" },
    ],
  },
  {
    id: "system",
    entries: [{ id: "variables", url: "/dashboard/configuration/variables" }],
  },
];

export interface ConfigurationRailItem {
  href: string;
  label: string;
  /** Number shown at the right of the item (active achievements, districts without a pastor…). */
  count?: number;
  /** The count is something to look at, not a total. */
  warn?: boolean;
}

export interface ConfigurationRailGroup {
  label: string;
  items: ConfigurationRailItem[];
}

export interface BuildConfigurationRailOptions {
  /** True when the user may open that screen (same predicate as the page gate). */
  canOpen: (entry: ConfigurationRailEntry) => boolean;
  itemLabel: (id: ConfigurationRailItemId) => string;
  /** The summary group has no title: return "". */
  groupLabel: (id: ConfigurationRailGroupId) => string;
  groups?: readonly ConfigurationRailGroupDef[];
  /** Counts per item; an item without an entry shows none. */
  counts?: Partial<Record<ConfigurationRailItemId, { count: number; warn?: boolean }>>;
}

/** Rail groups limited to what the user can open; empty groups are dropped. */
export function buildConfigurationRailGroups({
  canOpen,
  itemLabel,
  groupLabel,
  groups = CONFIGURATION_RAIL_GROUPS,
  counts = {},
}: BuildConfigurationRailOptions): ConfigurationRailGroup[] {
  const result: ConfigurationRailGroup[] = [];
  for (const group of groups) {
    const items: ConfigurationRailItem[] = [];
    for (const entry of group.entries) {
      if (!canOpen(entry)) continue;
      const count = counts[entry.id];
      items.push({
        href: entry.hash ? `${entry.url}#${entry.hash}` : entry.url,
        label: itemLabel(entry.id),
        ...(count ? { count: count.count, ...(count.warn ? { warn: true } : {}) } : {}),
      });
    }
    if (items.length > 0) result.push({ label: groupLabel(group.id), items });
  }
  return result;
}

/** First screen the user can open after the Resumen (used when the Resumen itself is not visible). */
export function firstVisibleConfigurationHref(
  groups: readonly ConfigurationRailGroup[],
): string | null {
  return groups.flatMap((group) => group.items).find((item) => item.href !== CONFIGURATION_SUMMARY_URL)?.href ?? null;
}
