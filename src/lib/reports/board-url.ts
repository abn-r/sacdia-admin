import type { DeliveryScope, ReportKind, ScopeLevel } from "@/lib/api/reports-delivery";

export const REPORTS_BASE: Record<ReportKind, string> = {
  monthly: "/dashboard/reports",
  quarterly: "/dashboard/reports/quarterly",
  annual: "/dashboard/reports/annual",
};

export const MOM_BASE = "/dashboard/member-of-month";

export type BoardView = "territory" | "attention";

/** URL state of a board. `open` is the section whose sheet is open (period and scope are already in the URL). */
export type BoardState = {
  period?: string;
  scope?: string;
  view?: BoardView;
  open?: number;
  page?: number;
};

const SCOPE_PATTERN = /^(division|union|local_field|club):[1-9]\d{0,9}$/;

/** The `scope` param the API accepts (`level:id`), or undefined. */
export function parseScopeParam(raw: string | null | undefined): string | undefined {
  const value = raw?.trim();
  return value && SCOPE_PATTERN.test(value) ? value : undefined;
}

export function encodeScope(level: ScopeLevel, id: number): string {
  return `${level}:${id}`;
}

function positiveInt(raw: string | null | undefined): number | undefined {
  if (!raw || !/^\d{1,9}$/.test(raw)) return undefined;
  const value = Number(raw);
  return value > 0 ? value : undefined;
}

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function readBoardState(query: Query): BoardState {
  const open = positiveInt(first(query.open));
  return {
    period: first(query.period)?.trim() || undefined,
    scope: parseScopeParam(first(query.scope)),
    // A sheet only opens from «Por atender».
    view: first(query.view) === "attention" || open ? "attention" : "territory",
    open,
    page: positiveInt(first(query.page)),
  };
}

export function boardHref(base: string, state: BoardState): string {
  const params = new URLSearchParams();
  if (state.period) params.set("period", state.period);
  if (state.scope) params.set("scope", state.scope);
  if (state.view === "attention") params.set("view", "attention");
  if (state.open) params.set("open", String(state.open));
  if (state.page && state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

/** Full report of one section and period. */
export function sectionReportHref(sectionId: number, kind: ReportKind, period: string): string {
  return `/dashboard/reports/sections/${sectionId}/${kind}/${encodeURIComponent(period)}`;
}

export type Crumb = { key: string; label: string | null; href?: string };

/**
 * Territory crumbs from the scope's path. `rootIsAll` prepends «Todo el
 * sistema» (label null: the component names it). The first crumb links
 * without a scope; the last is the current place.
 */
export function territoryCrumbs(
  scope: Pick<DeliveryScope, "level" | "path">,
  hrefOf: (scope: string | undefined) => string,
  rootIsAll: boolean,
): Crumb[] {
  if (scope.level === "coordinator") return [];
  const crumbs: Crumb[] = [];
  if (rootIsAll) crumbs.push({ key: "all", label: null, href: hrefOf(undefined) });
  scope.path.forEach((item, index) => {
    const isRoot = !rootIsAll && index === 0;
    crumbs.push({
      key: `${item.level}:${item.id}`,
      label: item.name,
      href: hrefOf(isRoot ? undefined : encodeScope(item.level, item.id)),
    });
  });
  // The current place is not a link.
  if (crumbs.length > 0) crumbs[crumbs.length - 1] = { ...crumbs[crumbs.length - 1], href: undefined };
  return crumbs.length > 1 ? crumbs : [];
}
