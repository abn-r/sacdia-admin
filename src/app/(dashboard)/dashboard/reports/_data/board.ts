import type { BoardYear, ReportsBoardProps } from "@/components/reports/board/reports-board";
import { ApiError } from "@/lib/api/client";
import { listEcclesiasticalYears, type EcclesiasticalYear } from "@/lib/api/catalogs";
import { apiErrorCode, isScopeMissingError, toApiErrorInfo } from "@/lib/api/error-code";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import {
  getDeliverySummary,
  listDeliverySections,
  type DeliveryPage,
  type DeliveryPeriodQuery,
  type DeliverySummary,
  type MonthlyCounts,
  type MonthlyDeliveryRow,
  type PeriodicCounts,
  type PeriodicDeliveryRow,
  type ReportKind,
} from "@/lib/api/reports-delivery";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { readAuthorizationTerritory } from "@/lib/auth/territory-scope";
import type { AuthUser } from "@/lib/auth/types";
import { readBoardState } from "@/lib/reports/board-url";
import {
  defaultMonthlyPeriod,
  formatPeriodParam,
  parsePeriodParam,
  type PeriodRef,
} from "@/lib/reports/period";

/** Largest page the API serves; the board pages beyond it. */
export const BOARD_LIMIT = 100;

export type BoardLoad<P> =
  | { status: "ok"; props: P }
  | { status: "error"; error: ErrorStateFromError }
  /** The account has no territory nor sections: a setup gap. */
  | { status: "noScope" }
  /** The territory in the URL is outside the actor's own. */
  | { status: "outOfScope" };

type Query = Record<string, string | string[] | undefined>;

export function toBoardYears(years: readonly EcclesiasticalYear[]): BoardYear[] {
  return years.map((year) => ({
    id: year.ecclesiastical_year_id,
    name: year.name,
    start_date: year.start_date,
    end_date: year.end_date,
  }));
}

export async function loadBoardYears(): Promise<BoardYear[]> {
  try {
    return toBoardYears(await listEcclesiasticalYears());
  } catch {
    // Without the catalog the board still loads; previous / next stay off.
    return [];
  }
}

/** Failures every board shares: no scope, a territory outside the actor's own, or a plain error. */
export function boardFailure(error: unknown): Exclude<BoardLoad<never>, { status: "ok" }> {
  if (error instanceof ApiError) {
    if (isScopeMissingError(toApiErrorInfo(error))) return { status: "noScope" };
    if (error.status === 403 && apiErrorCode(error) === "REPORTS_SCOPE_FORBIDDEN") return { status: "outOfScope" };
  }
  return { status: "error", error: errorStateFromError(error) };
}

/** The actor's root is the whole system: the crumbs start at «Todo el sistema». */
export function rootIsAll(user: AuthUser): boolean {
  const level = readAuthorizationTerritory(user).level;
  return level === "all" || level === "open";
}

function periodQuery(kind: ReportKind, ref: PeriodRef | null): DeliveryPeriodQuery {
  if (kind === "monthly") {
    const monthly = ref?.kind === "monthly" ? ref : defaultMonthlyPeriod();
    return { kind, year: monthly.year, month: monthly.month };
  }
  if (kind === "quarterly") {
    return ref?.kind === "quarterly" ? { kind, ecclesiastical_year_id: ref.yearId, quarter: ref.quarter } : { kind };
  }
  return ref?.kind === "annual" ? { kind, ecclesiastical_year_id: ref.yearId } : { kind };
}

/** The period the backend answered for (it resolves the year and quarter when the URL has none). */
function resolvedPeriod(kind: ReportKind, summary: DeliverySummary): PeriodRef {
  if (kind === "monthly") {
    return { kind, year: summary.period.year, month: summary.period.month ?? 1 };
  }
  if (kind === "quarterly") {
    return { kind, yearId: summary.ecclesiastical_year.year_id, quarter: summary.period.quarter ?? 1 };
  }
  return { kind: "annual", yearId: summary.ecclesiastical_year.year_id };
}

/** Levels whose board lists every section (not the territory's children). */
const SECTION_LEVELS = new Set(["coordinator", "local_field", "club"]);

export async function loadReportsBoard(
  user: AuthUser,
  kind: ReportKind,
  query: Query,
): Promise<BoardLoad<ReportsBoardProps>> {
  const state = readBoardState(query);
  const ref = parsePeriodParam(kind, state.period);
  const base = { ...periodQuery(kind, ref), ...(state.scope ? { scope: state.scope } : {}) };
  const page = state.page ?? 1;
  const attentionPage = state.view === "attention" ? page : 1;

  // A scope in the URL already says whether the board lists sections.
  const sectionsUpFront = state.scope?.startsWith("local_field:") || state.scope?.startsWith("club:");
  const listAll = () =>
    listDeliverySections<MonthlyDeliveryRow | PeriodicDeliveryRow>({
      ...base,
      view: "all",
      page: state.view === "attention" ? 1 : page,
      limit: BOARD_LIMIT,
    });

  const yearsLoad = loadBoardYears();
  let summary: DeliverySummary<MonthlyCounts | PeriodicCounts>;
  let attention: DeliveryPage<MonthlyDeliveryRow | PeriodicDeliveryRow>;
  let sections: DeliveryPage<MonthlyDeliveryRow | PeriodicDeliveryRow> | null;
  try {
    [summary, attention, sections] = await Promise.all([
      getDeliverySummary<MonthlyCounts | PeriodicCounts>(base),
      listDeliverySections<MonthlyDeliveryRow | PeriodicDeliveryRow>({
        ...base,
        view: "attention",
        page: attentionPage,
        limit: BOARD_LIMIT,
      }),
      sectionsUpFront ? listAll() : Promise.resolve(null),
    ]);
    if (!sections && SECTION_LEVELS.has(summary.scope.level)) sections = await listAll();
  } catch (error) {
    return boardFailure(error);
  }
  const years = await yearsLoad;

  const periodRef = resolvedPeriod(kind, summary);
  const generate = canCapability(user, "reports-quarterly", "generate");
  const regenerate = canCapability(user, "reports-quarterly", "regenerate");
  const common = {
    period: formatPeriodParam(periodRef),
    periodRef,
    years,
    view: state.view ?? "territory",
    page,
    scope: state.scope,
    rootIsAll: rootIsAll(user),
    canPeriodic: canViewScreen(user, "reports-quarterly"),
    actions: {
      deliverLate: canCapability(user, "reports-list", "deliver_late"),
      generate,
      regenerate,
      regenerateNote: generate && !regenerate,
    },
  };

  const props =
    kind === "monthly"
      ? {
          ...common,
          kind,
          summary: summary as DeliverySummary<MonthlyCounts>,
          attention: attention as DeliveryPage<MonthlyDeliveryRow>,
          sections: sections as DeliveryPage<MonthlyDeliveryRow> | null,
        }
      : {
          ...common,
          kind,
          summary: summary as DeliverySummary<PeriodicCounts>,
          attention: attention as DeliveryPage<PeriodicDeliveryRow>,
          sections: sections as DeliveryPage<PeriodicDeliveryRow> | null,
        };
  return { status: "ok", props };
}
