import type { AuthUser } from "@/lib/auth/types";
import { isPastorOnlyUser } from "@/lib/auth/permission-utils";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { readAuthorizationTerritory } from "@/lib/auth/territory-scope";
import type {
  ChildLevel,
  ClassBreakdownItem,
  DashboardMetrics,
  OperationsDashboardChild,
  OperationsDashboardQuery,
  OperationsDashboardScope,
} from "@/lib/api/operations-dashboard";

export function hrefPath(href: string): string {
  return href.split("?")[0] ?? href;
}

export function firstAccessibleHref(
  user: AuthUser,
  hrefs: readonly string[],
): string | undefined {
  return hrefs.find((href) => canAccessDashboardPath(user, hrefPath(href)));
}

export type HomeMode = "supervise" | "dispatch";

/**
 * Dispatch (work first) only for the actor's own local field or coordinator
 * scope. Wider levels and any drill-down supervise.
 */
export function resolveHomeMode(
  scope: OperationsDashboardScope,
  query: OperationsDashboardQuery,
): HomeMode {
  const drilledDown =
    query.division_id !== undefined ||
    query.union_id !== undefined ||
    query.local_field_id !== undefined;
  const dispatchLevel = scope.level === "local_field" || scope.level === "coordinator";
  return dispatchLevel && !drilledDown ? "dispatch" : "supervise";
}

/** Which Inicio a user gets: the pastor's, or one of the two modes. */
export type HomeLayoutKind = "pastor" | HomeMode;

/**
 * Layout guess before any data arrives (the loading skeleton): territories
 * above a field supervise, a field or a coordinator dispatches.
 */
export function homeLayoutKind(user: AuthUser | null | undefined): HomeLayoutKind {
  if (isPastorOnlyUser(user)) return "pastor";
  const level = readAuthorizationTerritory(user).level;
  return level === "all" || level === "division" || level === "union" ? "supervise" : "dispatch";
}

/** What one row under a scope is: the next territory down, or a club from a field (or a coordinator's set). */
export function homeChildLevel(scope: Pick<OperationsDashboardScope, "level">): ChildLevel {
  if (scope.level === "all") return "division";
  if (scope.level === "division") return "union";
  if (scope.level === "union") return "local_field";
  return "club";
}

/** The scope's rows are clubs: Inicio shows clubs (or sections) instead of territories. */
export function isClubsScope(scope: Pick<OperationsDashboardScope, "level">): boolean {
  return homeChildLevel(scope) === "club";
}

/** A child is below the rule when fewer reports than this came in for the month… */
export const REPORT_COVERAGE_TARGET_PCT = 85;
/** …or more than this share of its clubs does not operate. */
export const NON_OPERATIONAL_MAX_SHARE = 0.1;

export type GapReason =
  | { kind: "reports"; coveragePct: number }
  | { kind: "nonOperational"; count: number };

export type ChildGap = {
  reasons: GapReason[];
  hasGap: boolean;
  /** No clubs at all: neither a gap nor up to date, there is nothing to report on. */
  noClubs: boolean;
};

export function clubsOf(metrics: Pick<DashboardMetrics, "operations">): number {
  return metrics.operations.operational_clubs + metrics.operations.non_operational_clubs;
}

/**
 * Gap of a child territory for Inicio. Reports count only when a reporting
 * month exists. No pending-queue figure: per child there are only the five
 * territorial queues, which would not match Inicio's own count.
 */
export function childGap(
  child: Pick<DashboardMetrics, "operations" | "monthly_reports">,
  hasReportingMonth: boolean,
): ChildGap {
  if (clubsOf(child) === 0) return { reasons: [], hasGap: false, noClubs: true };
  const reasons: GapReason[] = [];
  const coverage = child.monthly_reports.coverage_pct;
  if (hasReportingMonth && coverage !== null && coverage < REPORT_COVERAGE_TARGET_PCT) {
    reasons.push({ kind: "reports", coveragePct: coverage });
  }
  const clubs = clubsOf(child);
  const nonOperational = child.operations.non_operational_clubs;
  if (clubs > 0 && nonOperational / clubs > NON_OPERATIONAL_MAX_SHARE) {
    reasons.push({ kind: "nonOperational", count: nonOperational });
  }
  return { reasons, hasGap: reasons.length > 0, noClubs: false };
}

export type RankedChild = { child: OperationsDashboardChild; gap: ChildGap };

/**
 * Children with a gap first (more reasons first), then the lowest report
 * coverage, then the name. Children without clubs go last.
 */
export function rankChildrenByGap(
  children: OperationsDashboardChild[],
  hasReportingMonth: boolean,
): RankedChild[] {
  const coverage = (entry: RankedChild) =>
    hasReportingMonth ? (entry.child.monthly_reports.coverage_pct ?? Number.POSITIVE_INFINITY) : 0;
  return children
    .map((child) => ({ child, gap: childGap(child, hasReportingMonth) }))
    .sort(
      (a, b) =>
        Number(a.gap.noClubs) - Number(b.gap.noClubs) ||
        b.gap.reasons.length - a.gap.reasons.length ||
        coverage(a) - coverage(b) ||
        a.child.name.localeCompare(b.child.name, "es"),
    );
}

/**
 * Sections that have not sent the month's report. Drafts and generated ones
 * count: `missing_sections` only means «no record at all».
 */
export function reportsNotSent(reports: Pick<DashboardMetrics["monthly_reports"], "expected_sections" | "submitted_sections">): number {
  return Math.max(0, reports.expected_sections - reports.submitted_sections);
}

/** A club on Inicio: does not operate, owes reports for the month, or is up to date. */
export type ClubHomeState = "nonOperational" | "missingReport" | "ok";

export function clubHomeState(
  club: Pick<DashboardMetrics, "operations" | "monthly_reports">,
  hasReportingMonth: boolean,
): ClubHomeState {
  if (club.operations.operational_clubs === 0 && club.operations.non_operational_clubs > 0) {
    return "nonOperational";
  }
  if (hasReportingMonth && reportsNotSent(club.monthly_reports) > 0) return "missingReport";
  return "ok";
}

export type RankedClub = { club: OperationsDashboardChild; state: ClubHomeState };

const CLUB_STATE_ORDER: Record<ClubHomeState, number> = { missingReport: 0, nonOperational: 1, ok: 2 };

/** Clubs that owe reports first (most missing on top), then the ones that do not operate, then the rest. */
export function rankClubs(clubs: OperationsDashboardChild[], hasReportingMonth: boolean): RankedClub[] {
  return clubs
    .map((club) => ({ club, state: clubHomeState(club, hasReportingMonth) }))
    .sort(
      (a, b) =>
        CLUB_STATE_ORDER[a.state] - CLUB_STATE_ORDER[b.state] ||
        reportsNotSent(b.club.monthly_reports) - reportsNotSent(a.club.monthly_reports) ||
        a.club.name.localeCompare(b.club.name, "es"),
    );
}

const CHART_FALLBACK_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

function normalizeName(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Section token by club type name; unknown types fall back to the chart palette. */
export function clubTypeColor(clubTypeName: string, fallbackIndex: number): string {
  const name = normalizeName(clubTypeName);
  if (name.includes("aventurer")) return "var(--section-aventureros)";
  if (name.includes("conquistador")) return "var(--section-conquistadores)";
  if (name.includes("guia")) return "var(--section-guias)";
  return CHART_FALLBACK_COLORS[fallbackIndex % CHART_FALLBACK_COLORS.length];
}

export type ClassTypeGroup = {
  id: number;
  name: string;
  color: string;
  total: number;
  items: ClassBreakdownItem[];
};

/** Classes with enrollments, in display order, grouped by club type (first-seen order). */
export function groupClassesByClubType(items: ClassBreakdownItem[]): ClassTypeGroup[] {
  const sorted = items
    .filter((item) => item.enrollment_count > 0)
    .sort((a, b) => a.display_order - b.display_order || a.class_id - b.class_id);
  const groups: ClassTypeGroup[] = [];
  const indexByType = new Map<number, ClassTypeGroup>();
  let unknownTypes = 0;

  for (const item of sorted) {
    let group = indexByType.get(item.club_type_id);
    if (!group) {
      const known = /aventurer|conquistador|guia/.test(normalizeName(item.club_type_name));
      group = {
        id: item.club_type_id,
        name: item.club_type_name,
        color: clubTypeColor(item.club_type_name, known ? 0 : unknownTypes++),
        total: 0,
        items: [],
      };
      indexByType.set(item.club_type_id, group);
      groups.push(group);
    }
    group.items.push(item);
    group.total += item.enrollment_count;
  }

  return groups;
}
