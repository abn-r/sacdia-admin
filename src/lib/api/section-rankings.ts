import { apiRequest, apiRequestFromClient } from "@/lib/api/client";
import { normalizeRankingListMeta } from "@/lib/api/ranking-list-meta";

/**
 * GET /section-rankings: formation progress of each club section (classes,
 * investiture, camporees). The panel shows the section's average only; the
 * progress of each member lives in the club's Unidades points.
 */

/** Share of each component in the section's composite, 0-100. */
export type SectionComposition = {
  class_pct: number | null;
  investiture_pct: number | null;
  camporee_pct: number | null;
};

export type SectionRankingItem = {
  club_section_id: number;
  section_name: string;
  club_id: number | null;
  club_name: string | null;
  club_type_id: number | null;
  local_field_id: number | null;
  local_field_name: string | null;
  composite_score_pct: number | null;
  active_enrollment_count: number;
  composite_calculated_at: string | null;
  /** `null` when the backend has no composition for the section (R14). */
  composition: SectionComposition | null;
};

/** Counts over every section of the filter, not only the page. */
export type SectionRankingsSummary = {
  avg_pct: number | null;
  at_least_70: number;
  from_50_to_69: number;
  below_50: number;
  without_score: number;
};

export type SectionRankingsSort = "rank" | "progress_asc";

export type SectionRankingsQuery = {
  yearId: number;
  localFieldId?: number;
  unionId?: number;
  clubTypeId?: number;
  clubId?: number;
  sort?: SectionRankingsSort;
  page?: number;
  /** Clamped by the backend to [1, 100]. */
  limit?: number;
};

export type SectionRankingsResult = {
  items: SectionRankingItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: SectionRankingsSummary;
};

type GenericRecord = Record<string, unknown>;

function asRecord(value: unknown): GenericRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as GenericRecord) : null;
}

function pickString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function pickNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function normalizeComposition(value: unknown): SectionComposition | null {
  const r = asRecord(value);
  if (!r) return null;
  return {
    class_pct: pickNumber(r.class_pct),
    investiture_pct: pickNumber(r.investiture_pct),
    camporee_pct: pickNumber(r.camporee_pct),
  };
}

export function normalizeSectionRankingItem(item: GenericRecord): SectionRankingItem | null {
  const sectionId = pickNumber(item.club_section_id);
  if (sectionId === null) return null;
  return {
    club_section_id: sectionId,
    section_name: pickString(item.section_name) ?? "",
    club_id: pickNumber(item.club_id),
    club_name: pickString(item.club_name),
    club_type_id: pickNumber(item.club_type_id),
    local_field_id: pickNumber(item.local_field_id),
    local_field_name: pickString(item.local_field_name),
    composite_score_pct: pickNumber(item.composite_score_pct),
    active_enrollment_count: pickNumber(item.active_enrollment_count) ?? 0,
    composite_calculated_at: pickString(item.composite_calculated_at),
    composition: normalizeComposition(item.composition),
  };
}

function normalizeSummary(value: unknown): SectionRankingsSummary {
  const r = asRecord(value);
  return {
    avg_pct: pickNumber(r?.avg_pct),
    at_least_70: pickNumber(r?.at_least_70) ?? 0,
    from_50_to_69: pickNumber(r?.from_50_to_69) ?? 0,
    below_50: pickNumber(r?.below_50) ?? 0,
    without_score: pickNumber(r?.without_score) ?? 0,
  };
}

export function sectionRankingsParams(query: SectionRankingsQuery) {
  const positive = (value: number | undefined) =>
    value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined;
  return {
    year_id: query.yearId,
    local_field_id: positive(query.localFieldId),
    union_id: positive(query.unionId),
    club_type_id: positive(query.clubTypeId),
    club_id: positive(query.clubId),
    sort: query.sort,
    page: positive(query.page),
    limit: positive(query.limit),
  };
}

function toResult(payload: unknown): SectionRankingsResult {
  const root = asRecord(payload);
  const raw = Array.isArray(root?.data) ? root.data : Array.isArray(payload) ? payload : [];
  const items = raw
    .map((item) => asRecord(item))
    .filter((item): item is GenericRecord => item !== null)
    .map(normalizeSectionRankingItem)
    .filter((item): item is SectionRankingItem => item !== null);
  return { items, ...normalizeRankingListMeta(payload), summary: normalizeSummary(root?.summary) };
}

/** Throws `ApiError`: the caller shows the error in its own block. */
export async function listSectionRankings(query: SectionRankingsQuery): Promise<SectionRankingsResult> {
  const payload = await apiRequest<unknown>("/section-rankings", { params: sectionRankingsParams(query) });
  return toResult(payload);
}

export async function listSectionRankingsFromClient(
  query: SectionRankingsQuery,
): Promise<SectionRankingsResult> {
  const payload = await apiRequestFromClient<unknown>("/section-rankings", {
    params: sectionRankingsParams(query),
  });
  return toResult(payload);
}
