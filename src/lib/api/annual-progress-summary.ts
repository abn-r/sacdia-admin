import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

/** Evaluated sections per tier slug, plus `none` for the ones below every tier. */
export type TierCounts = Record<string, number> & { none: number };

export type TerritoryProgressLevel = "division" | "union" | "local_field";

/** One child territory of GET /annual-rankings/territory-summary. */
export type TerritoryProgressRow = {
  id: number;
  name: string;
  level: TerritoryProgressLevel;
  clubs_count: number;
  /** The field (or every field of the union / division) has an active budget. */
  configured: boolean;
  fields_count: number;
  configured_fields_count: number;
  sections_count: number;
  evaluated_count: number;
  without_evaluated_folder_count: number;
  /** `null` while nothing is calculated for the year. */
  by_tier: TierCounts | null;
  gold_or_better_count: number | null;
  progress_calculated_at: string | null;
  /** Only with `scope=all`: the unions of each division. */
  children?: TerritoryProgressRow[];
};

export type CloseToNextSection = {
  club_id: number;
  club_name: string;
  club_section_id: number;
  local_field_id: number;
  local_field_name: string;
  next_tier_slug: string;
  points_to_reach: number;
};

export type TerritoryProgressParent = {
  level: "all" | TerritoryProgressLevel;
  id: number | null;
  /** Empty for `all`: the panel names it «Todo el sistema». */
  name: string;
  fields_count: number;
  configured_fields_count: number;
  sections_count: number;
  evaluated_count: number;
  without_evaluated_folder_count: number;
  by_tier: TierCounts | null;
  progress_calculated_at: string | null;
  /** Up to 5 sections at the fewest points from their next tier. */
  close_to_next: CloseToNextSection[];
};

export type TerritoryProgressSummary = {
  rows: TerritoryProgressRow[];
  parent: TerritoryProgressParent;
};

export type TerritoryProgressSummaryQuery = {
  /** Children of this union (its local fields). */
  unionId?: number;
  /** Only the parent block of this field. Never combined with another territory id. */
  localFieldId?: number;
  /** Super-admin root: every division with its unions in `children`. */
  scopeAll?: boolean;
  /** Always sent: the summary counts one club type at a time. */
  clubTypeId: number;
  yearId?: number;
};

type Envelope = {
  status?: string;
  data?: TerritoryProgressRow[];
  parent?: TerritoryProgressParent;
};

/**
 * The backend answers 400 when `scope=all` or `local_field_id` is combined with
 * another territory id, so only one of them is ever sent.
 */
export function territorySummaryParams(query: TerritoryProgressSummaryQuery) {
  const params: Record<string, string | number | undefined> = {
    club_type_id: query.clubTypeId,
    year_id: query.yearId,
  };
  if (query.scopeAll) params.scope = "all";
  else if (query.localFieldId !== undefined) params.local_field_id = query.localFieldId;
  else if (query.unionId !== undefined) params.union_id = query.unionId;
  return params;
}

function toSummary(payload: Envelope): TerritoryProgressSummary {
  const parent = payload?.parent;
  if (!parent) {
    throw new Error("territory-summary response without parent");
  }
  return {
    rows: Array.isArray(payload.data) ? payload.data : [],
    parent: { ...parent, close_to_next: Array.isArray(parent.close_to_next) ? parent.close_to_next : [] },
  };
}

export async function fetchTerritoryProgressSummary(
  query: TerritoryProgressSummaryQuery,
): Promise<TerritoryProgressSummary> {
  const payload = await apiRequest<Envelope>("/annual-rankings/territory-summary", {
    params: territorySummaryParams(query),
  });
  return toSummary(payload);
}

export async function fetchTerritoryProgressSummaryFromClient(
  query: TerritoryProgressSummaryQuery,
): Promise<TerritoryProgressSummary> {
  const payload = await apiRequestFromClient<Envelope>("/annual-rankings/territory-summary", {
    params: territorySummaryParams(query),
  });
  return toSummary(payload);
}
