import type { CamporeeKind } from "@/lib/camporees/normalize";

/**
 * Tabs of the camporee detail (`?tab=`). `ahora` is the default and changes
 * with the phase; the rest are stable areas of work.
 */
export const CAMPOREE_TABS = [
  "ahora",
  "inscripciones",
  "programa",
  "logistica",
  "puntuacion",
  "datos",
] as const;
export type CamporeeTab = (typeof CAMPOREE_TABS)[number];

/**
 * Views inside a tab (`?view=`). The first one is the mockup composition; the
 * rest are the detailed panels that were already there, kept reachable.
 */
export const CAMPOREE_TAB_VIEWS = {
  ahora: [],
  inscripciones: ["summary", "pending", "members", "clubs", "payments"],
  programa: ["agenda", "staff"],
  logistica: ["summary", "merchandise", "orders"],
  puntuacion: [],
  datos: [],
} as const satisfies Record<CamporeeTab, readonly string[]>;

export type CamporeeViewOf<T extends CamporeeTab> = (typeof CAMPOREE_TAB_VIEWS)[T][number];

export type CamporeeLocation = { tab: CamporeeTab; view: string | null };

const loc = (tab: CamporeeTab, view: string | null = null): CamporeeLocation => ({ tab, view });

/**
 * The detail went from 12 flat tabs, to 5 groups, to the 6 tabs of today.
 * Links and redirects written for any earlier value keep landing on the right
 * tab and view. Group values depend on the old `?view=`.
 */
const LEGACY_GROUPS: Record<string, (view: string | null) => CamporeeLocation> = {
  summary: () => loc("ahora"),
  registrations: (view) =>
    view === "pending" || view === "members" || view === "clubs"
      ? loc("inscripciones", view)
      : loc("inscripciones", "summary"),
  // `money` used to open on payments, so a bare `?tab=money` is still payments.
  money: (view) => {
    if (view === "orders" || view === "merchandise") return loc("logistica", view);
    if (view === "supplies") return loc("logistica", "summary");
    return loc("inscripciones", "payments");
  },
  program: (view) => (view === "staff" ? loc("programa", "staff") : loc("programa", "agenda")),
  scores: () => loc("puntuacion"),
};

const LEGACY_TABS: Record<string, CamporeeLocation> = {
  info: loc("ahora"),
  members: loc("inscripciones", "members"),
  clubs: loc("inscripciones", "clubs"),
  payments: loc("inscripciones", "payments"),
  "payment-orders": loc("logistica", "orders"),
  "merchandise-orders": loc("logistica", "merchandise"),
  supplies: loc("logistica", "summary"),
  events: loc("programa", "agenda"),
  staff: loc("programa", "staff"),
  judges: loc("puntuacion"),
  scores: loc("puntuacion"),
  ranking: loc("puntuacion"),
};

export function isCamporeeTab(value: unknown): value is CamporeeTab {
  return typeof value === "string" && (CAMPOREE_TABS as readonly string[]).includes(value);
}

export function defaultViewOf(tab: CamporeeTab): string | null {
  return CAMPOREE_TAB_VIEWS[tab][0] ?? null;
}

function legacyLocation(value: string, view: string | null): CamporeeLocation | null {
  const group = LEGACY_GROUPS[value];
  if (group) return group(view);
  return LEGACY_TABS[value] ?? null;
}

/** Resolves `?tab=&view=` (new or legacy values) to a valid tab and view. */
export function resolveCamporeeLocation(
  tab: string | null | undefined,
  view?: string | null,
): CamporeeLocation {
  const value = tab?.trim() ?? "";
  if (isCamporeeTab(value)) {
    const views = CAMPOREE_TAB_VIEWS[value] as readonly string[];
    return { tab: value, view: view && views.includes(view) ? view : defaultViewOf(value) };
  }
  return legacyLocation(value, view?.trim() || null) ?? loc("ahora");
}

export function camporeeBasePath(kind: CamporeeKind, id: number | string): string {
  return kind === "union"
    ? `/dashboard/campamentos/union/${id}`
    : `/dashboard/campamentos/${id}`;
}

/** Detail URL for a tab (and view). `ahora` is the bare path. */
export function camporeeTabHref(
  kind: CamporeeKind,
  id: number | string,
  tab: CamporeeTab,
  view?: string | null,
): string {
  const base = camporeeBasePath(kind, id);
  const params = new URLSearchParams();
  if (tab !== "ahora") params.set("tab", tab);
  if (view && view !== defaultViewOf(tab)) params.set("view", view);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

/**
 * Non-canonical `?tab=` values (old flat tabs, old groups). Returns the
 * canonical URL (keeping every other parameter, e.g. the event filters) or
 * `null` when the URL is already canonical or unknown.
 */
export function legacyDetailRedirect(
  kind: CamporeeKind,
  id: number | string,
  searchParams: Record<string, string | string[] | undefined>,
): string | null {
  const tab = typeof searchParams.tab === "string" ? searchParams.tab : undefined;
  if (!tab || isCamporeeTab(tab)) return null;
  const view = typeof searchParams.view === "string" ? searchParams.view : null;
  const target = legacyLocation(tab, view);
  if (!target) return null;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (key === "tab" || key === "view" || typeof value !== "string") continue;
    params.set(key, value);
  }
  if (target.tab !== "ahora") params.set("tab", target.tab);
  if (target.view && target.view !== defaultViewOf(target.tab)) params.set("view", target.view);
  const base = camporeeBasePath(kind, id);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
