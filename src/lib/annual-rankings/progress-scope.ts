import type { TerritoryProgressSummaryQuery, TierCounts } from "@/lib/api/annual-progress-summary";
import type {
  AnnualRankingConfig,
  AnnualRankingLeaderboardRow,
  RankingTier,
} from "@/lib/api/annual-rankings";
import type { SectionRankingItem } from "@/lib/api/section-rankings";
import type { AdminTerritoryScope } from "@/lib/auth/territory-scope";

/**
 * «Progreso anual» lives on one screen whose state is the URL:
 * `tab`, the territory node (`division_id`, `union_id`, `local_field_id`),
 * `club_type_id`, `year_id` and `page`. The actor's own territory is the root;
 * the query can only go deeper, and the API checks the territory again.
 */

export const PROGRESS_BASE_PATH = "/dashboard/annual-folders/rankings";

export const PROGRESS_TABS = ["clubs", "sections", "config"] as const;
export type ProgressTab = (typeof PROGRESS_TABS)[number];

export type ProgressLevel = "all" | "division" | "union" | "local_field";

/** Points or fewer to the next recognition that count as «cerca del siguiente». */
export const CLOSE_TO_NEXT_POINTS = 30;

/** Sections per page in the Secciones tab. */
export const SECTIONS_PAGE_SIZE = 20;

export type ProgressQuery = {
  tab: ProgressTab;
  divisionId?: number;
  unionId?: number;
  localFieldId?: number;
  clubTypeId?: number;
  yearId?: number;
  page: number;
};

export type ProgressNode = {
  level: ProgressLevel;
  divisionId?: number;
  unionId?: number;
  localFieldId?: number;
};

type RawSearchParams = Record<string, string | string[] | undefined>;

/** First value of a search param as a positive integer, or `undefined`. */
export function readPositiveInt(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function parseProgressTab(value: string | string[] | undefined): ProgressTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return PROGRESS_TABS.find((tab) => tab === raw) ?? "clubs";
}

export function parseProgressQuery(params: RawSearchParams): ProgressQuery {
  return {
    tab: parseProgressTab(params.tab),
    divisionId: readPositiveInt(params.division_id),
    unionId: readPositiveInt(params.union_id),
    localFieldId: readPositiveInt(params.local_field_id),
    clubTypeId: readPositiveInt(params.club_type_id),
    yearId: readPositiveInt(params.year_id),
    page: readPositiveInt(params.page) ?? 1,
  };
}

export function rootLevel(scope: AdminTerritoryScope): ProgressLevel {
  return scope.level;
}

/** Deepest node the query asks for, never above the actor's own territory. */
export function resolveProgressNode(scope: AdminTerritoryScope, query: ProgressQuery): ProgressNode {
  if (scope.level === "local_field") {
    return {
      level: "local_field",
      localFieldId: scope.localFieldId,
      unionId: scope.unionId ?? undefined,
      divisionId: scope.divisionId ?? undefined,
    };
  }
  if (scope.level === "union") {
    const base = { unionId: scope.unionId, divisionId: scope.divisionId ?? undefined };
    return query.localFieldId
      ? { level: "local_field", ...base, localFieldId: query.localFieldId }
      : { level: "union", ...base };
  }
  if (scope.level === "division") {
    const base = { divisionId: scope.divisionId };
    if (query.localFieldId) {
      return { level: "local_field", ...base, unionId: query.unionId, localFieldId: query.localFieldId };
    }
    if (query.unionId) return { level: "union", ...base, unionId: query.unionId };
    return { level: "division", ...base };
  }
  if (query.localFieldId) {
    return {
      level: "local_field",
      divisionId: query.divisionId,
      unionId: query.unionId,
      localFieldId: query.localFieldId,
    };
  }
  if (query.unionId) return { level: "union", divisionId: query.divisionId, unionId: query.unionId };
  if (query.divisionId) return { level: "division", divisionId: query.divisionId };
  return { level: "all" };
}

/**
 * Query of GET /annual-rankings/territory-summary for a node above the field.
 * - super root and super at a division: `scope=all` (the division's unions come in `children`);
 * - the actor's own division or union: no territory id (the API uses the actor's unit);
 * - a union below the actor: `union_id`;
 * - a field: `local_field_id` alone.
 */
export function summaryQueryForNode(
  node: ProgressNode,
  root: ProgressLevel,
  filters: { clubTypeId: number; yearId?: number },
): TerritoryProgressSummaryQuery {
  const base = { clubTypeId: filters.clubTypeId, yearId: filters.yearId };
  switch (node.level) {
    case "all":
      return { ...base, scopeAll: true };
    case "division":
      return root === "all" ? { ...base, scopeAll: true } : base;
    case "union":
      return root === "union" ? base : { ...base, unionId: node.unionId };
    case "local_field":
      return { ...base, localFieldId: node.localFieldId };
  }
}

/** Child level shown in the Clubes table of a node. */
export function childLevel(level: ProgressLevel): ProgressLevel | null {
  if (level === "all") return "division";
  if (level === "division") return "union";
  if (level === "union") return "local_field";
  return null;
}

/**
 * Secciones are reviewed per union, but only the super admin (root `all`) is
 * asked to go down first, at «Todo» or at a division. A division actor sees
 * its whole division: the API already limits it to that division.
 */
export function sectionsNeedUnion(level: ProgressLevel, root: ProgressLevel): boolean {
  return root === "all" && (level === "all" || level === "division");
}

export type ProgressHrefState = {
  tab?: ProgressTab;
  divisionId?: number;
  unionId?: number;
  localFieldId?: number;
  clubTypeId?: number;
  yearId?: number;
  page?: number;
};

/** URL of the screen for a state; defaults (`tab=clubs`, page 1) are left out. */
export function progressHref(state: ProgressHrefState): string {
  const params = new URLSearchParams();
  if (state.tab && state.tab !== "clubs") params.set("tab", state.tab);
  if (state.divisionId) params.set("division_id", String(state.divisionId));
  if (state.unionId) params.set("union_id", String(state.unionId));
  if (state.localFieldId) params.set("local_field_id", String(state.localFieldId));
  if (state.clubTypeId) params.set("club_type_id", String(state.clubTypeId));
  if (state.yearId) params.set("year_id", String(state.yearId));
  if (state.page && state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `${PROGRESS_BASE_PATH}?${query}` : PROGRESS_BASE_PATH;
}

/**
 * Href of a Configuración modal route (new budget, edit budget, recognitions)
 * carrying `tab=config` and the current level and filters. The intercepted
 * URL then keeps «Configuración» selected behind the modal, and a direct load
 * knows where to go back (see `configReturnHref`).
 */
export function configModalHref(
  path: string,
  node: ProgressNode,
  filters: { clubTypeId?: number; yearId?: number },
): string {
  const query = progressHref(nodeHrefState(node, { tab: "config", ...filters })).split("?")[1];
  return query ? `${path}?${query}` : path;
}

/** Configuración tab with the level and filters a modal route carried (`configModalHref`). */
export function configReturnHref(params: URLSearchParams | RawSearchParams | null | undefined): string {
  const read = (key: string) =>
    params instanceof URLSearchParams ? readPositiveInt(params.get(key) ?? undefined) : readPositiveInt(params?.[key]);
  return progressHref({
    tab: "config",
    divisionId: read("division_id"),
    unionId: read("union_id"),
    localFieldId: read("local_field_id"),
    clubTypeId: read("club_type_id"),
    yearId: read("year_id"),
  });
}

/** State of a node plus filters, ready for `progressHref`. */
export function nodeHrefState(
  node: ProgressNode,
  filters: { tab?: ProgressTab; clubTypeId?: number; yearId?: number },
): ProgressHrefState {
  return {
    tab: filters.tab,
    divisionId: node.divisionId,
    unionId: node.level === "division" || node.level === "all" ? undefined : node.unionId,
    localFieldId: node.level === "local_field" ? node.localFieldId : undefined,
    clubTypeId: filters.clubTypeId,
    yearId: filters.yearId,
  };
}

/** Node one level down from `node` through child `id`. */
export function childNode(node: ProgressNode, id: number): ProgressNode {
  if (node.level === "all") return { level: "division", divisionId: id };
  if (node.level === "division") return { level: "union", divisionId: node.divisionId, unionId: id };
  return { level: "local_field", divisionId: node.divisionId, unionId: node.unionId, localFieldId: id };
}

// ─── Tabs ────────────────────────────────────────────────────────────────────

export type ProgressAccess = {
  sections: boolean;
  config: boolean;
};

export function visibleProgressTabs(access: ProgressAccess): ProgressTab[] {
  return PROGRESS_TABS.filter(
    (tab) => tab === "clubs" || (tab === "sections" && access.sections) || (tab === "config" && access.config),
  );
}

// ─── Budgets ─────────────────────────────────────────────────────────────────

export type AppliedBudget = {
  config: AnnualRankingConfig;
  source: "union" | "local_field";
};

function matchesFilters(config: AnnualRankingConfig, filters: { clubTypeId: number; yearId: number }) {
  return (
    config.active &&
    config.club_type_id === filters.clubTypeId &&
    config.ecclesiastical_year_id === filters.yearId
  );
}

/** Active union-level budget for the union, type and year. */
export function unionBudget(
  configs: readonly AnnualRankingConfig[],
  filters: { unionId: number; clubTypeId: number; yearId: number },
): AnnualRankingConfig | null {
  return (
    configs.find(
      (c) => matchesFilters(c, filters) && c.local_field_id === null && c.union_id === filters.unionId,
    ) ?? null
  );
}

/**
 * Budget that applies in a field: the union's wins; a field budget only exists
 * while its union has none. Inactive budgets never apply.
 */
export function appliedBudgetForField(
  configs: readonly AnnualRankingConfig[],
  filters: { localFieldId: number; unionId?: number | null; clubTypeId: number; yearId: number },
): AppliedBudget | null {
  if (filters.unionId) {
    const union = unionBudget(configs, { ...filters, unionId: filters.unionId });
    if (union) return { config: union, source: "union" };
  }
  const own = configs.find((c) => matchesFilters(c, filters) && c.local_field_id === filters.localFieldId);
  return own ? { config: own, source: "local_field" } : null;
}

/** Points of each axis of a budget, in its order. */
export function budgetAxes(config: AnnualRankingConfig): { key: string; label: string; points: number }[] {
  return [...(config.axes ?? [])]
    .filter((axis) => axis.active !== false)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((axis) => ({ key: axis.axis_key, label: axis.label, points: axis.max_points }));
}

// ─── Recognitions ────────────────────────────────────────────────────────────

export type TierThreshold = {
  slug: string;
  name: string;
  /** Lower bound as a share of the maximum, 0-100. */
  fromPct: number;
  /** Lower bound in points for `maxPoints`; `null` without a budget. */
  fromPoints: number | null;
};

/**
 * Lower bound of each tier, best first. `band_percentage` is the width of each
 * band counted down from 100 % (the backend's ranking-tier calculator).
 */
export function tierThresholds(tiers: readonly RankingTier[], maxPoints: number | null): TierThreshold[] {
  let cumulative = 0;
  return [...tiers]
    .filter((tier) => tier.active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((tier) => {
      cumulative += Number(tier.band_percentage);
      const fromPct = Math.max(0, Math.round((100 - cumulative) * 100) / 100);
      return {
        slug: tier.slug,
        name: tier.name,
        fromPct,
        fromPoints: maxPoints === null ? null : Math.max(0, Math.ceil(maxPoints * (1 - cumulative / 100))),
      };
    });
}

/** Bands from «desde %» values (best first, descending), the inverse of `tierThresholds`. */
export function bandsFromThresholds(fromPcts: readonly number[]): number[] {
  let previous = 100;
  return fromPcts.map((from) => {
    const band = Math.round((previous - from) * 100) / 100;
    previous = from;
    return band;
  });
}

export type CloseToNext = {
  clubId: number;
  clubName: string;
  sectionId: number;
  fieldName?: string;
  nextTierSlug: string;
  nextTierName?: string;
  pointsToReach: number;
};

export type RecognitionCounts = {
  byTier: TierCounts;
  evaluated: number;
};

/** Live counts of a field from its leaderboard rows. */
export function countFieldRecognitions(rows: readonly AnnualRankingLeaderboardRow[]): RecognitionCounts {
  const byTier: TierCounts = { none: 0 };
  for (const row of rows) {
    const slug = row.current_tier?.slug;
    if (slug) byTier[slug] = (byTier[slug] ?? 0) + 1;
    else byTier.none += 1;
  }
  return { byTier, evaluated: rows.length };
}

/** Sections of a field at 30 points or fewer from their next tier, closest first. */
/**
 * The one place the «30 pts or less» threshold applies, for both the field
 * leaderboard and the aggregate `close_to_next` (the API sends the 5 closest
 * whatever their distance). Closest first, then by club name.
 */
export function closeToNextWithin(items: readonly CloseToNext[], limit = 4): CloseToNext[] {
  return items
    .filter((item) => item.pointsToReach <= CLOSE_TO_NEXT_POINTS)
    .sort((a, b) => a.pointsToReach - b.pointsToReach || a.clubName.localeCompare(b.clubName))
    .slice(0, limit);
}

export function fieldCloseToNext(rows: readonly AnnualRankingLeaderboardRow[], limit = 4): CloseToNext[] {
  return closeToNextWithin(
    rows.flatMap((row) =>
      row.next_tier !== null && row.next_tier.points_to_reach !== null
        ? [
            {
              clubId: row.club_id,
              clubName: row.club_name,
              sectionId: row.club_section_id,
              nextTierSlug: row.next_tier.slug,
              nextTierName: row.next_tier.name,
              pointsToReach: row.next_tier.points_to_reach,
            },
          ]
        : [],
    ),
    limit,
  );
}

/** Evaluated sections with any recognition. */
export function recognizedCount(byTier: TierCounts | null): number {
  if (!byTier) return 0;
  return Object.entries(byTier).reduce((sum, [slug, count]) => (slug === "none" ? sum : sum + count), 0);
}

/** Evaluated sections whose tier is not calculated yet (shown only when > 0). */
export function uncalculatedCount(evaluated: number, byTier: TierCounts | null): number {
  if (!byTier) return evaluated;
  const counted = Object.values(byTier).reduce((sum, count) => sum + count, 0);
  return Math.max(0, evaluated - counted);
}

/** Leaderboard rows best first (the API order is by place, which the panel never shows). */
export function sortRowsByProgress<T extends Pick<AnnualRankingLeaderboardRow, "progress_percentage" | "current_points" | "club_name">>(
  rows: readonly T[],
): T[] {
  return [...rows].sort(
    (a, b) =>
      b.progress_percentage - a.progress_percentage ||
      b.current_points - a.current_points ||
      a.club_name.localeCompare(b.club_name),
  );
}

export type SectionScoreState = "scored" | "noMembers" | "notCalculated";

/**
 * Why a club section shows (or lacks) an average. The backend averages only
 * scored operational members: once calculated, a null score means nobody
 * counts (`active_enrollment_count` 0); with no calculation date it was never
 * calculated.
 */
export function sectionScoreState(
  item: Pick<SectionRankingItem, "composite_score_pct" | "composite_calculated_at" | "active_enrollment_count">,
): SectionScoreState {
  if (item.composite_score_pct !== null) return "scored";
  if (item.composite_calculated_at === null) return "notCalculated";
  return item.active_enrollment_count === 0 ? "noMembers" : "notCalculated";
}
