import type { Metadata } from "next";
import { Clock, MapPin, Radio, TrendingUp } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ProgressClubsTab, type ClubsTabView, type TierRef } from "@/components/annual-rankings/progress-clubs-tab";
import { ProgressConfigTab, type ConfigFieldView, type ConfigTabView } from "@/components/annual-rankings/progress-config-tab";
import { ProgressFiltersBar } from "@/components/annual-rankings/progress-filters-bar";
import { ProgressScopeCrumbs, type ProgressCrumb } from "@/components/annual-rankings/progress-scope-crumbs";
import { ProgressSectionsTab, type SectionsTabView } from "@/components/annual-rankings/progress-sections-tab";
import type { BudgetRow } from "@/components/annual-rankings/progress-budgets-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { UrlTabs } from "@/components/shared/url-tabs";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import {
  loadFieldLeaderboard,
  loadProgressCatalogs,
  loadSections,
  loadTerritoryNames,
  loadTerritorySummary,
  resolveClubType,
  resolveYear,
} from "@/lib/annual-rankings/load-progress-page-data";
import {
  SECTIONS_PAGE_SIZE,
  appliedBudgetForField,
  budgetAxes,
  childLevel,
  childNode,
  closeToNextWithin,
  configModalHref,
  nodeHrefState,
  parseProgressQuery,
  progressHref,
  resolveProgressNode,
  sectionsNeedUnion,
  summaryQueryForNode,
  tierThresholds,
  unionBudget,
  visibleProgressTabs,
  type ProgressLevel,
  type ProgressNode,
  type ProgressTab,
} from "@/lib/annual-rankings/progress-scope";
import type { TerritoryProgressRow, TerritoryProgressSummary } from "@/lib/api/annual-progress-summary";
import type { AnnualRankingConfig, RankingTier } from "@/lib/api/annual-rankings";
import type { ClubType, EcclesiasticalYear } from "@/lib/api/catalogs";
import type { Block } from "@/lib/annual-rankings/load-progress-page-data";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { readAuthorizationTerritory, resolveAdminTerritoryScope, type AdminTerritoryScope } from "@/lib/auth/territory-scope";
import { getFormatDate } from "@/lib/format-locale";

type SearchParams = Record<string, string | string[] | undefined>;
type Filters = { clubTypeId: number; yearId: number };

const LEVELS: ProgressLevel[] = ["all", "division", "union", "local_field"];
const NEW_BUDGET_PATH = "/dashboard/annual-folders/ranking-config/new";
const TIERS_PATH = "/dashboard/annual-folders/ranking-config/tiers";
/** Points of the tiers example when the level has no budget of its own. */
const EXAMPLE_POINTS = 1000;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.progress.annual");
  return { title: t("title") };
}

function ancestorAt(node: ProgressNode, level: ProgressLevel): ProgressNode {
  if (level === "all") return { level: "all" };
  if (level === "division") return { level: "division", divisionId: node.divisionId };
  if (level === "union") return { level: "union", divisionId: node.divisionId, unionId: node.unionId };
  return node;
}

function scopeName(scope: AdminTerritoryScope, level: ProgressLevel): string | undefined {
  if (level === "division" && scope.level === "division") return scope.divisionName ?? undefined;
  if (level === "union" && scope.level === "union") return scope.unionName ?? undefined;
  if (level === "local_field" && scope.level === "local_field") return scope.localFieldName ?? undefined;
  return undefined;
}

function tierRefs(tiers: readonly RankingTier[]): TierRef[] {
  return [...tiers]
    .filter((tier) => tier.active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((tier) => ({ slug: tier.slug, name: tier.name }));
}

function summaryOf(
  node: ProgressNode,
  root: ProgressLevel,
  filters: Filters,
): Promise<Block<TerritoryProgressSummary>> {
  const query = summaryQueryForNode(node, root, filters);
  return loadTerritorySummary(filters.clubTypeId, filters.yearId, query.unionId, query.localFieldId, Boolean(query.scopeAll));
}

/** Rows of the node's children and its counts; a division seen by the super comes inside `scope=all`. */
function childrenOf(node: ProgressNode, root: ProgressLevel, summary: TerritoryProgressSummary) {
  if (node.level === "division" && root === "all") {
    const row = summary.rows.find((item) => item.id === node.divisionId);
    return { counts: row ?? null, rows: row?.children ?? [], name: row?.name, calculatedAt: row?.progress_calculated_at ?? null };
  }
  return {
    counts: summary.parent,
    rows: summary.rows,
    name: summary.parent.name || undefined,
    calculatedAt: summary.parent.progress_calculated_at,
  };
}

function isInNode(config: AnnualRankingConfig, node: ProgressNode): boolean {
  if (node.level === "all") return true;
  const unionId = config.local_field_id !== null ? config.local_field?.union_id : config.union_id;
  const divisionId =
    config.local_field_id !== null ? config.local_field?.unions?.division_id : config.union?.division_id;
  if (node.level === "division") return divisionId == null || divisionId === node.divisionId;
  if (node.level === "union") return unionId === node.unionId;
  return config.local_field_id === node.localFieldId || (config.local_field_id === null && config.union_id === node.unionId);
}

export default async function AnnualProgressPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireAdminUser();
  const t = await getTranslations("evaluation.progress.annual");
  const formatDate = await getFormatDate();
  const query = parseProgressQuery(await searchParams);

  // A non-territorial actor has no root to summarize: the API refuses every summary.
  if (readAuthorizationTerritory(user).level === "open") {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={MapPin} title={t("noScope.title")} description={t("noScope.description")} />
      </div>
    );
  }

  const catalogs = await loadProgressCatalogs();
  if (!catalogs.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ErrorState kind={catalogs.error.kind} {...(catalogs.error.detail ? { detail: catalogs.error.detail } : {})} retry />
      </div>
    );
  }
  const clubType = resolveClubType(catalogs.data.clubTypes, query.clubTypeId);
  const year = resolveYear(catalogs.data.years, query.yearId);
  if (!clubType || !year) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={TrendingUp} title={t("noCatalogs.title")} description={t("noCatalogs.description")} />
      </div>
    );
  }

  const scope = resolveAdminTerritoryScope(user);
  const root = scope.level;
  const node = resolveProgressNode(scope, query);
  const tabs = visibleProgressTabs({
    sections: canViewScreen(user, "section-rankings"),
    config: canViewScreen(user, "annual-folders-ranking-config"),
  });
  const tab: ProgressTab = tabs.includes(query.tab) ? query.tab : "clubs";
  const filters: Filters = { clubTypeId: clubType.club_type_id, yearId: year.ecclesiastical_year_id };
  const yearName = year.name;
  const catalogYears = catalogs.data.years;
  const clubTypeNames = Object.fromEntries(catalogs.data.clubTypes.map((type: ClubType) => [type.club_type_id, type.name]));

  // Names for the path; the summary of the level fills what the catalogs miss.
  const names = await loadTerritoryNames(
    node.level === "all" ? undefined : node.divisionId,
    node.level === "union" || node.level === "local_field" ? node.unionId : undefined,
    node.level === "local_field" ? node.localFieldId : undefined,
  );
  const needsSummary = node.level !== "local_field" && (tab === "clubs" || sectionsNeedUnion(node.level, root));
  const summary = needsSummary ? await summaryOf(node, root, filters) : null;
  const level = summary?.ok ? childrenOf(node, root, summary.data) : null;

  const nameAt = (at: ProgressLevel): string => {
    if (at === "all") return t("allSystem");
    const fromCatalog = at === "division" ? names.division : at === "union" ? names.union : names.field;
    const fromSummary = at === node.level ? level?.name : undefined;
    return fromCatalog ?? fromSummary ?? scopeName(scope, at) ?? t(`levels.singular.${at}`);
  };
  const territoryName = nameAt(node.level);
  const crumbs: ProgressCrumb[] = LEVELS.slice(LEVELS.indexOf(root), LEVELS.indexOf(node.level) + 1).map((at) => ({
    key: at,
    label: nameAt(at),
    href: progressHref(nodeHrefState(ancestorAt(node, at), { tab, ...filters })),
  }));

  const tabList = (
    <UrlTabs
      ariaLabel={t("tabs.label")}
      defaultValue="clubs"
      tabs={tabs.map((value) => ({
        value,
        label: t(`tabs.${value}`),
        href: progressHref(nodeHrefState(node, { tab: value, ...filters })),
      }))}
    />
  );

  const freshness =
    tab !== "clubs" ? null : node.level === "local_field" ? (
      <span className="inline-flex items-center gap-1.5">
        <Radio className="size-3.5" aria-hidden />
        {t("live")}
      </span>
    ) : level?.calculatedAt ? (
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-3.5" aria-hidden />
        {t("closedAt", { date: formatDate(level.calculatedAt, { day: "numeric", month: "short" }) })}
      </span>
    ) : null;

  let content: React.ReactNode;
  if (tab === "clubs") {
    content = (
      <ProgressClubsTab
        clubTypeName={clubType.name}
        yearName={yearName}
        territoryName={territoryName}
        tiers={tierRefs((await loadRankingConfigPageData()).tiers)}
        tabs={tabList}
        view={await clubsView()}
      />
    );
  } else if (tab === "sections") {
    content = (
      <ProgressSectionsTab
        clubTypeName={clubType.name}
        clubTypeNames={clubTypeNames}
        yearName={yearName}
        territoryName={territoryName}
        clubHrefBase={{ yearId: filters.yearId }}
        tabs={tabList}
        view={await sectionsView()}
      />
    );
  } else {
    const canManageBudgets = canCapability(user, "annual-folders-ranking-config", "manage_budgets");
    content = (
      <ProgressConfigTab
        clubTypeName={clubType.name}
        yearName={yearName}
        territoryName={territoryName}
        canManageBudgets={canManageBudgets}
        canEditTiers={canCapability(user, "annual-folders-ranking-config", "edit_recognitions")}
        newBudgetHref={configModalHref(NEW_BUDGET_PATH, node, filters)}
        tiersHref={configModalHref(TIERS_PATH, node, filters)}
        tabs={tabList}
        view={await configView()}
      />
    );
  }

  async function clubsView(): Promise<ClubsTabView> {
    if (node.level === "local_field" && node.localFieldId) {
      const fieldId = node.localFieldId;
      const [board, config] = await Promise.all([
        loadFieldLeaderboard(fieldId, filters.clubTypeId, filters.yearId),
        loadRankingConfigPageData(),
      ]);
      if (!board.ok) return { kind: "error", error: board.error };
      const applied = appliedBudgetForField(config.configs, { localFieldId: fieldId, unionId: node.unionId, ...filters });
      const firstRow = board.data.rows[0];
      const budget = applied
        ? {
            maxPoints: applied.config.max_points,
            scopeName: applied.source === "union" ? (applied.config.union?.name ?? nameAt("union")) : territoryName,
          }
        : firstRow
          ? { maxPoints: firstRow.max_points, scopeName: territoryName }
          : null;
      return {
        kind: "field",
        rows: board.data.rows,
        withoutFolder: board.data.withoutEvaluatedFolder,
        budget,
        clubHrefs: Object.fromEntries(
          board.data.rows.map((row) => [
            row.club_section_id,
            `/dashboard/annual-folders/rankings/${row.club_section_id}?year_id=${filters.yearId}`,
          ]),
        ),
        configHref: tabs.includes("config") ? progressHref(nodeHrefState(node, { tab: "config", ...filters })) : null,
        canManageBudgets: canCapability(user, "annual-folders-ranking-config", "manage_budgets"),
      };
    }
    if (!summary) return { kind: "error", error: { kind: "error" } };
    if (!summary.ok) return { kind: "error", error: summary.error };
    const below = childLevel(node.level);
    const counts = level?.counts ?? null;
    const tiers = tierRefs((await loadRankingConfigPageData()).tiers);
    const tierName = (slug: string) => tiers.find((tier) => tier.slug === slug)?.name ?? slug;
    // A division seen from the whole system has no list of its own (the API only sends it for `scope=all`).
    const ownList = !(node.level === "division" && root === "all");
    return {
      kind: "aggregate",
      childLevel: below === null || below === "all" ? "local_field" : below,
      counts: counts ?? {
        fields_count: 0,
        configured_fields_count: 0,
        sections_count: 0,
        evaluated_count: 0,
        without_evaluated_folder_count: 0,
        by_tier: null,
      },
      children: level?.rows ?? [],
      childHrefs: Object.fromEntries(
        (level?.rows ?? []).map((row: TerritoryProgressRow) => [
          row.id,
          progressHref(nodeHrefState(childNode(node, row.id), { tab: "clubs", ...filters })),
        ]),
      ),
      close: ownList
        ? closeToNextWithin(
            summary.data.parent.close_to_next.map((item) => ({
              clubId: item.club_id,
              clubName: item.club_name,
              sectionId: item.club_section_id,
              fieldName: item.local_field_name,
              nextTierSlug: item.next_tier_slug,
              nextTierName: tierName(item.next_tier_slug),
              pointsToReach: item.points_to_reach,
            })),
          )
        : null,
    };
  }

  async function sectionsView(): Promise<SectionsTabView> {
    if (sectionsNeedUnion(node.level, root)) {
      if (!summary) return { kind: "error", error: { kind: "error" } };
      if (!summary.ok) return { kind: "error", error: summary.error };
      const unions =
        node.level === "all"
          ? summary.data.rows.flatMap((division) =>
              (division.children ?? []).map((union) => ({ union, divisionId: division.id, sub: division.name })),
            )
          : (level?.rows ?? []).map((union) => ({ union, divisionId: node.divisionId, sub: undefined }));
      return {
        kind: "pick",
        unions: unions.map(({ union, divisionId, sub }) => ({
          id: union.id,
          name: union.name,
          sub,
          href: progressHref(
            nodeHrefState({ level: "union", divisionId, unionId: union.id }, { tab: "sections", ...filters }),
          ),
        })),
      };
    }
    const result = await loadSections(
      filters.yearId,
      filters.clubTypeId,
      node.level === "union" ? node.unionId : undefined,
      node.level === "local_field" ? node.localFieldId : undefined,
      undefined,
      "progress_asc",
      query.page,
      SECTIONS_PAGE_SIZE,
    );
    if (!result.ok) return { kind: "error", error: result.error };
    return {
      kind: "list",
      items: result.data.items,
      summary: result.data.summary,
      total: result.data.total,
      page: result.data.page,
      totalPages: result.data.totalPages,
      limit: result.data.limit,
      multiField: node.level === "union" || node.level === "division",
    };
  }

  async function configView(): Promise<ConfigTabView> {
    const config = await loadRankingConfigPageData();
    if (config.loadError && config.configs.length === 0 && config.tiers.length === 0) {
      return { kind: "error", error: { kind: "error" } };
    }
    const typeName = (id: number) => clubTypeNames[id] ?? "";
    const yearOf = (id: number) =>
      [...catalogYears, ...config.ecclesiasticalYears].find(
        (item: EcclesiasticalYear) => item.ecclesiastical_year_id === id,
      )?.name ?? String(id);
    const fieldsOfUnion = (unionId: number | null | undefined) =>
      config.localFields.filter((field) => field.union_id === unionId);

    const budgets: BudgetRow[] = config.configs
      .filter((item) => item.active && isInNode(item, node))
      .sort(
        (a, b) =>
          b.ecclesiastical_year_id - a.ecclesiastical_year_id ||
          a.club_type_id - b.club_type_id ||
          (a.union?.name ?? a.local_field?.name ?? "").localeCompare(b.union?.name ?? b.local_field?.name ?? ""),
      )
      .map((item) => {
        const isUnion = item.local_field_id === null;
        const unionHasBudget =
          !isUnion &&
          item.local_field?.union_id != null &&
          unionBudget(config.configs, {
            unionId: item.local_field.union_id,
            clubTypeId: item.club_type_id,
            yearId: item.ecclesiastical_year_id,
          }) !== null;
        return {
          config: item,
          scopeName: (isUnion ? item.union?.name : item.local_field?.name) ?? "",
          scopeKind: isUnion ? "union" : "local_field",
          clubTypeName: typeName(item.club_type_id),
          yearName: yearOf(item.ecclesiastical_year_id),
          axes: budgetAxes(item).map((axis) => axis.points),
          fieldsUsing: isUnion ? fieldsOfUnion(item.union_id).length : unionHasBudget ? 0 : 1,
          editHref: configModalHref(`/dashboard/annual-folders/ranking-config/${item.annual_ranking_config_id}`, node, filters),
        };
      });

    let field: ConfigFieldView;
    let basePoints: number | null = null;
    if (node.level === "local_field" && node.localFieldId) {
      const applied = appliedBudgetForField(config.configs, { localFieldId: node.localFieldId, unionId: node.unionId, ...filters });
      const union = node.unionId ? unionBudget(config.configs, { unionId: node.unionId, ...filters }) : null;
      const own = config.configs.find(
        (item) =>
          item.active &&
          item.local_field_id === node.localFieldId &&
          item.club_type_id === filters.clubTypeId &&
          item.ecclesiastical_year_id === filters.yearId,
      );
      const unionName = applied?.config.union?.name ?? (node.unionId ? nameAt("union") : null);
      basePoints = applied?.config.max_points ?? null;
      field = {
        kind: "field",
        applied: applied
          ? {
              points: applied.config.max_points,
              source: applied.source,
              unionName: unionName ?? "",
              axes: budgetAxes(applied.config),
            }
          : null,
        union: unionName ? { name: unionName, points: union?.max_points ?? null } : null,
        ownPoints: own && !union ? own.max_points : null,
      };
    } else if (node.level === "union" && node.unionId) {
      const budget = unionBudget(config.configs, { unionId: node.unionId, ...filters });
      basePoints = budget?.max_points ?? null;
      field = {
        kind: "union",
        budget: budget ? { points: budget.max_points, axes: budgetAxes(budget) } : null,
        fields: fieldsOfUnion(node.unionId).map((item) => {
          const own = config.configs.find(
            (configItem) =>
              configItem.active &&
              configItem.local_field_id === item.local_field_id &&
              configItem.club_type_id === filters.clubTypeId &&
              configItem.ecclesiastical_year_id === filters.yearId,
          );
          return {
            id: item.local_field_id,
            name: item.name,
            use: budget ? "union" : own ? "own" : "none",
            points: own?.max_points ?? null,
          } as const;
        }),
      };
    } else {
      if (!summary) return { kind: "error", error: { kind: "error" } };
      if (!summary.ok) return { kind: "error", error: summary.error };
      const counts = level?.counts;
      field = {
        kind: "aggregate",
        configured: counts?.configured_fields_count ?? 0,
        total: counts?.fields_count ?? 0,
        childLevel: node.level === "all" ? "division" : "union",
        children: (level?.rows ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          configured: row.configured_fields_count,
          total: row.fields_count,
        })),
      };
    }

    return {
      kind: "ready",
      field,
      budgets,
      tiers: tierThresholds(config.tiers, basePoints ?? EXAMPLE_POINTS),
      tierBase: { points: basePoints ?? EXAMPLE_POINTS, applied: basePoints !== null },
    };
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <ProgressScopeCrumbs crumbs={crumbs} />
        <PageHeader
          title={t("title")}
          description={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>{t("yearContext", { year: yearName })}</span>
              {freshness}
            </span>
          }
        />
      </div>
      <ProgressFiltersBar
        clubTypes={catalogs.data.clubTypes.map((type) => ({ id: type.club_type_id, name: type.name }))}
        years={catalogs.data.years.map((item) => ({ id: item.ecclesiastical_year_id, name: item.name, active: Boolean(item.active) }))}
        clubTypeId={filters.clubTypeId}
        yearId={filters.yearId}
        canRecalculate={canCapability(user, "annual-folders-rankings", "recalculate")}
      />
      {content}
    </div>
  );
}
