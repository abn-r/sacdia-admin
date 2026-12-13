/**
 * Pure helpers of Seguros › Cobertura (portada and club detail): figures,
 * rows of the club and field tables, sorting, filters and the people groups.
 * Words live in the components; nothing here knows a language.
 */
import type {
  CoverageMark,
  InsuranceCounts,
  InsuranceCoverage,
  InsuranceCoverageClub,
  InsuranceCoverageField,
  InsuranceCoverageViewer,
  InsurancePerson,
} from "@/lib/api/insurance-coverage";
import {
  clubMark,
  coveredPct,
  fieldMark,
  processCount,
} from "@/lib/api/insurance-coverage";
import type { InsurancePersonStatus } from "@/lib/api/insurance";

/** Lowercase without accents, so «Orion» finds «Orión». */
export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

// ─── Figures ──────────────────────────────────────────────────────────────────

export type CoverageFigures = InsuranceCounts & {
  /** People in an order that is not covered yet. */
  process: number;
  /** Whole percent covered; 0 when nobody is registered. */
  pct: number;
};

export const ZERO_COUNTS: InsuranceCounts = {
  total: 0,
  covered: 0,
  uninsured: 0,
  in_order: 0,
  in_review: 0,
  proof_rejected: 0,
  free: 0,
};

export function figuresOf(counts: InsuranceCounts): CoverageFigures {
  return { ...counts, process: processCount(counts), pct: coveredPct(counts) };
}

export function sumCounts(list: readonly InsuranceCounts[]): InsuranceCounts {
  return list.reduce<InsuranceCounts>(
    (acc, counts) => ({
      total: acc.total + counts.total,
      covered: acc.covered + counts.covered,
      uninsured: acc.uninsured + counts.uninsured,
      in_order: acc.in_order + counts.in_order,
      in_review: acc.in_review + counts.in_review,
      proof_rejected: acc.proof_rejected + counts.proof_rejected,
      free: acc.free + counts.free,
    }),
    { ...ZERO_COUNTS },
  );
}

// ─── Rows ─────────────────────────────────────────────────────────────────────

export type ClubRow = {
  kind: "club";
  id: number;
  name: string;
  church: string | null;
  fieldId: number;
  fieldName: string;
  club: InsuranceCoverageClub;
  figures: CoverageFigures;
  mark: CoverageMark | null;
  pending: boolean;
};

export type FieldRow = {
  kind: "field";
  id: number;
  name: string;
  fieldName: string;
  clubsCount: number;
  field: InsuranceCoverageField;
  figures: CoverageFigures;
  mark: CoverageMark | null;
  pending: boolean;
};

export type CoverageRow = ClubRow | FieldRow;

/** Club types of a field that have clubs and no price. */
export function missingPriceTypes(field: InsuranceCoverageField): string[] {
  return field.prices
    .filter((price) => price.clubs_count > 0 && price.unit_cost === null)
    .map((price) => price.club_type_name);
}

/** True when no club type with clubs in the field has a price. */
export function fieldWithoutAnyPrice(field: InsuranceCoverageField): boolean {
  const withClubs = field.prices.filter((price) => price.clubs_count > 0);
  return withClubs.length > 0 && withClubs.every((price) => price.unit_cost === null);
}

function hasPending(counts: InsuranceCounts, missingPrice: boolean): boolean {
  return counts.uninsured + processCount(counts) > 0 || missingPrice;
}

export function clubRows(
  coverage: Pick<InsuranceCoverage, "clubs" | "local_fields">,
  fieldId: number | null,
): ClubRow[] {
  const names = new Map(coverage.local_fields.map((f) => [f.local_field_id, f.name]));
  return coverage.clubs
    .filter((club) => fieldId === null || club.local_field_id === fieldId)
    .map((club) => ({
      kind: "club" as const,
      id: club.club_id,
      name: club.name,
      church: club.church_name,
      fieldId: club.local_field_id,
      fieldName: names.get(club.local_field_id) ?? "",
      club,
      figures: figuresOf(club.counts),
      mark: clubMark(club),
      pending: hasPending(
        club.counts,
        club.sections.some((section) => !section.has_price),
      ),
    }));
}

export function fieldRows(
  coverage: Pick<InsuranceCoverage, "local_fields">,
): FieldRow[] {
  return coverage.local_fields.map((field) => ({
    kind: "field" as const,
    id: field.local_field_id,
    name: field.name,
    fieldName: field.name,
    clubsCount: field.clubs_count,
    field,
    figures: figuresOf(field.counts),
    mark: fieldMark(field),
    pending: hasPending(field.counts, missingPriceTypes(field).length > 0),
  }));
}

/** Clubs whose name or church contains the search (accent and case insensitive). */
export function matchClub(row: ClubRow, query: string): boolean {
  const q = foldText(query);
  if (!q) return true;
  return foldText(`${row.name} ${row.church ?? ""}`).includes(q);
}

// ─── Sorting ──────────────────────────────────────────────────────────────────

export type CoverageSortKey =
  | "name"
  | "field"
  | "covered"
  | "uninsured"
  | "process"
  | "free";

export type CoverageSort = { key: CoverageSortKey; dir: 1 | -1 };

/** Most uninsured people first. */
export const DEFAULT_COVERAGE_SORT: CoverageSort = { key: "uninsured", dir: -1 };

/** Same column flips the direction; a new column starts A→Z for names and high→low for figures. */
export function nextCoverageSort(
  current: CoverageSort,
  key: CoverageSortKey,
): CoverageSort {
  if (current.key === key) return { key, dir: current.dir === 1 ? -1 : 1 };
  return { key, dir: key === "name" || key === "field" ? 1 : -1 };
}

function sortValue(row: CoverageRow, key: CoverageSortKey): number | string {
  switch (key) {
    case "name":
      return foldText(row.name);
    case "field":
      return foldText(row.fieldName);
    case "covered":
      return row.figures.total > 0 ? row.figures.covered / row.figures.total : -1;
    case "uninsured":
      return row.figures.uninsured;
    case "process":
      return row.figures.process;
    case "free":
      return row.figures.free;
  }
}

/** Sorted copy; ties fall back to most uninsured, then by name. */
export function sortCoverageRows<T extends CoverageRow>(
  rows: readonly T[],
  sort: CoverageSort,
): T[] {
  return rows.slice().sort((a, b) => {
    const va = sortValue(a, sort.key);
    const vb = sortValue(b, sort.key);
    const primary = (va > vb ? 1 : va < vb ? -1 : 0) * sort.dir;
    return (
      primary ||
      b.figures.uninsured - a.figures.uninsured ||
      foldText(a.name).localeCompare(foldText(b.name), "es")
    );
  });
}

export type CoverageTotals = {
  total: number;
  covered: number;
  uninsured: number;
  process: number;
  free: number;
};

export function totalsOf(rows: readonly CoverageRow[]): CoverageTotals {
  return rows.reduce<CoverageTotals>(
    (acc, row) => ({
      total: acc.total + row.figures.total,
      covered: acc.covered + row.figures.covered,
      uninsured: acc.uninsured + row.figures.uninsured,
      process: acc.process + row.figures.process,
      free: acc.free + row.figures.free,
    }),
    { total: 0, covered: 0, uninsured: 0, process: 0, free: 0 },
  );
}

// ─── People of a club ─────────────────────────────────────────────────────────

export type PersonGroup = "uninsured" | "process" | "covered";
export type PersonFilter = "all" | PersonGroup;

export const PERSON_FILTERS: readonly PersonFilter[] = [
  "all",
  "uninsured",
  "process",
  "covered",
];

export function personGroup(status: InsurancePersonStatus): PersonGroup {
  if (status === "covered") return "covered";
  if (status === "uninsured") return "uninsured";
  return "process";
}

/** Order of the API: uninsured first, then the orders that need something, then covered. */
const STATUS_RANK: Record<InsurancePersonStatus, number> = {
  uninsured: 0,
  proof_rejected: 1,
  in_order: 2,
  in_review: 3,
  covered: 4,
};

export function filterPeople(
  people: readonly InsurancePerson[],
  filter: { status: PersonFilter; query: string },
): InsurancePerson[] {
  const q = foldText(filter.query);
  return people
    .filter((p) => filter.status === "all" || personGroup(p.status) === filter.status)
    .filter((p) => !q || foldText(`${p.name ?? ""} ${p.role_label ?? ""}`).includes(q))
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        (a.name ?? "").localeCompare(b.name ?? "", "es"),
    );
}

export function countByFilter(
  people: readonly InsurancePerson[],
  filter: PersonFilter,
): number {
  return filter === "all"
    ? people.length
    : people.filter((p) => personGroup(p.status) === filter).length;
}

/**
 * Whether a section group is open. While filtering it opens only when
 * something matches; otherwise the user's choice wins, and by default a
 * section with nothing pending (and a price) starts folded.
 */
export function isGroupOpen(input: {
  filtering: boolean;
  matches: number;
  choice: boolean | undefined;
  pending: number;
  hasPrice: boolean;
}): boolean {
  if (input.filtering) return input.matches > 0;
  return input.choice ?? (input.pending > 0 || !input.hasPrice);
}

// ─── Links ────────────────────────────────────────────────────────────────────

/**
 * Where the actor fixes the price of a field, or null when they cannot.
 * `viewer.can_configure` decides, never the bare permission.
 */
export function configHrefFor(
  viewer: Pick<
    InsuranceCoverageViewer,
    "can_configure" | "config_local_field_id" | "can_choose_config_field"
  >,
  localFieldId: number,
  base: string,
): string | null {
  if (!viewer.can_configure) return null;
  if (viewer.config_local_field_id !== null) {
    return viewer.config_local_field_id === localFieldId ? base : null;
  }
  return viewer.can_choose_config_field
    ? `${base}?local_field_id=${localFieldId}`
    : null;
}

export const INSURANCE_COVERAGE_HREF = "/dashboard/insurance";

export function clubCoverageHref(clubId: number, personId?: string | null): string {
  const base = `${INSURANCE_COVERAGE_HREF}/clubs/${clubId}`;
  return personId ? `${base}?person=${encodeURIComponent(personId)}` : base;
}

/** Whole days from the date to `now` (UTC days). */
export function daysSince(value: string, now: Date = new Date()): number {
  const day = Date.UTC(
    Number(value.slice(0, 4)),
    Number(value.slice(5, 7)) - 1,
    Number(value.slice(8, 10)),
  );
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.round((today - day) / 86_400_000));
}
