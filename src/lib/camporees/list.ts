import type {
  Camporee,
  CamporeeCounters,
  CamporeePhase,
  UnionCamporee,
} from "@/lib/api/camporees";
import type { CamporeeEventSection } from "@/lib/api/camporee-events";
import { resolveCamporeePhase } from "@/lib/camporees/phase";
import { todayInDisplayZone } from "@/lib/format-locale";
import { isClubRegistrationClosed } from "@/lib/camporees/club-registration";
import { readUnionNameFromCamporee } from "@/lib/camporees/union-name";
import type { CamporeeKind } from "@/lib/camporees/normalize";

export type CamporeeRegistrationState = "open" | "closed" | "inactive";

export type CamporeeListRow = {
  id: number;
  kind: CamporeeKind;
  name: string;
  start_date: string;
  end_date: string;
  place: string | null;
  /** Union name for union camporees, local field name for local ones. */
  owner: string | null;
  active: boolean;
  registrationClosedAt: string | null;
  registration: CamporeeRegistrationState;
  /** API phase, or the date-derived fallback when the API does not send it. */
  phase: CamporeePhase;
  localFieldId: number | null;
  unionId: number | null;
  sections: CamporeeEventSection[];
  /** Counters are null while the API does not publish them (UI shows "—"). */
  enrolledClubs: number | null;
  enrolledPeople: number | null;
  pending: number | null;
  fieldsCount: number | null;
};

export type CamporeeScopeFilter = "all" | "local" | "union";
export type CamporeePhaseFilter = "current" | "done" | "all";

export type CamporeeRangeFilter = "upcoming" | "past" | "all";

export function registrationStateOf(input: {
  active: boolean;
  closedAt?: string | null;
}): CamporeeRegistrationState {
  if (!input.active) return "inactive";
  return isClubRegistrationClosed(input.closedAt) ? "closed" : "open";
}

function count(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return value != null && value !== "" && Number.isFinite(n) && n >= 0
    ? n
    : null;
}

function countersOf(raw: CamporeeCounters) {
  return {
    enrolledClubs: count(raw.enrolled_clubs_count),
    enrolledPeople: count(raw.enrolled_people_count),
    pending: count(raw.pending_count),
    fieldsCount: count(raw.local_fields_count),
  };
}

function sectionsOf(raw: {
  includes_adventurers?: boolean;
  includes_pathfinders?: boolean;
  includes_master_guides?: boolean;
}): CamporeeEventSection[] {
  // Same defaults as normalizeCamporee: pathfinders unless explicitly off.
  return [
    raw.includes_adventurers === true ? "adventurers" : null,
    raw.includes_pathfinders !== false ? "pathfinders" : null,
    raw.includes_master_guides === true ? "master_guides" : null,
  ].filter((s): s is CamporeeEventSection => s !== null);
}

function pickId(...values: Array<number | null | undefined>): number {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      return value;
    }
  }
  return 0;
}

export function toLocalListRow(
  raw: Camporee,
  today: string = todayInDisplayZone(),
): CamporeeListRow {
  const active = raw.active !== false;
  const closedAt = raw.club_registration_closed_at ?? null;
  return {
    id: pickId(raw.local_camporee_id, raw.camporee_id, raw.id),
    kind: "local",
    name: raw.name,
    start_date: raw.start_date,
    end_date: raw.end_date,
    place: raw.local_camporee_place?.trim() || null,
    // The list returns the Prisma relation as `local_fields`; normalized records use `local_field`.
    owner:
      raw.local_field?.name?.trim() ||
      (
        raw as { local_fields?: { name?: string } }
      ).local_fields?.name?.trim() ||
      null,
    active,
    registrationClosedAt: closedAt,
    registration: registrationStateOf({ active, closedAt }),
    phase: resolveCamporeePhase(raw, today),
    localFieldId: raw.local_field_id ?? null,
    unionId: null,
    sections: sectionsOf(raw),
    ...countersOf(raw),
  };
}

export function toUnionListRow(
  raw: UnionCamporee,
  today: string = todayInDisplayZone(),
): CamporeeListRow {
  const active = raw.active !== false;
  const closedAt = raw.club_registration_closed_at ?? null;
  return {
    id: pickId(raw.union_camporee_id, raw.id),
    kind: "union",
    name: raw.name,
    start_date: raw.start_date,
    end_date: raw.end_date,
    place: (raw.union_camporee_place ?? raw.place)?.trim() || null,
    // The list returns the Prisma relation as `unions`; older shapes carry `union_name`.
    owner: readUnionNameFromCamporee(raw as unknown as Record<string, unknown>),
    active,
    registrationClosedAt: closedAt,
    registration: registrationStateOf({ active, closedAt }),
    phase: resolveCamporeePhase(raw, today),
    localFieldId: null,
    unionId: raw.union_id ?? null,
    sections: sectionsOf(raw),
    ...countersOf(raw),
  };
}

function dayOf(value: string): string {
  return value.slice(0, 10);
}

/** `today` is `YYYY-MM-DD`. A camporee is "upcoming" until its last day ends. */
export function matchesRange(
  row: Pick<CamporeeListRow, "end_date">,
  range: CamporeeRangeFilter,
  today: string,
): boolean {
  if (range === "all") return true;
  const ended = dayOf(row.end_date) < today;
  return range === "past" ? ended : !ended;
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function filterCamporeeRows(
  rows: CamporeeListRow[],
  filters: { query: string; range: CamporeeRangeFilter; today: string },
): CamporeeListRow[] {
  const query = fold(filters.query.trim());
  return rows.filter((row) => {
    if (!matchesRange(row, filters.range, filters.today)) return false;
    if (!query) return true;
    return [row.name, row.place ?? "", row.owner ?? ""].some((text) =>
      fold(text).includes(query),
    );
  });
}

/** Rows with registration open (active and not closed): the list's finding. */
export function countOpenRegistration(rows: CamporeeListRow[]): number {
  return rows.filter((row) => row.registration === "open").length;
}

/** A finished camporee leaves the "current" filter. */
export function isCurrentPhase(phase: CamporeePhase): boolean {
  return phase !== "finished";
}

export function filterHubRows<T extends CamporeeListRow>(
  rows: T[],
  filters: {
    query: string;
    phase: CamporeePhaseFilter;
    scope: CamporeeScopeFilter;
  },
): T[] {
  const query = fold(filters.query.trim());
  return rows.filter((row) => {
    if (filters.phase === "current" && !isCurrentPhase(row.phase)) return false;
    if (filters.phase === "done" && isCurrentPhase(row.phase)) return false;
    if (filters.scope !== "all" && row.kind !== filters.scope) return false;
    if (!query) return true;
    return [row.name, row.place ?? ""].some((text) =>
      fold(text).includes(query),
    );
  });
}

/** Current ones by start date ascending; finished (or "done" view) newest first. */
export function sortHubRows<T extends CamporeeListRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    isCurrentPhase(a.phase) && isCurrentPhase(b.phase)
      ? a.start_date.localeCompare(b.start_date)
      : b.start_date.localeCompare(a.start_date),
  );
}

export type CamporeeGroupKey =
  "in_progress" | "registration" | "preparation" | "finished";

export function groupKeyOf(phase: CamporeePhase): CamporeeGroupKey {
  if (phase === "in_progress") return "in_progress";
  if (phase === "registration_open" || phase === "registration_closed")
    return "registration";
  return phase === "preparation" ? "preparation" : "finished";
}

const GROUP_ORDER: CamporeeGroupKey[] = [
  "in_progress",
  "registration",
  "preparation",
  "finished",
];

export function groupHubRows<T extends CamporeeListRow>(
  rows: T[],
): Array<{ key: CamporeeGroupKey; rows: T[] }> {
  return GROUP_ORDER.map((key) => ({
    key,
    rows: rows.filter((row) => groupKeyOf(row.phase) === key),
  })).filter((group) => group.rows.length > 0);
}

/** A list row plus what the signed-in user may do with it (computed on the server). */
export type CamporeeHubRow = CamporeeListRow & {
  /** Organizer territory AND not read-only: gates the "Por atender" count. */
  writes: boolean;
  canEdit: boolean;
  canDelete: boolean;
};
