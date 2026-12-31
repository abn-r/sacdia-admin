import {
  CLUB_SIGNAL_KEYS,
  MANAGED_CLUBS_SCOPE,
  type ClubSectionSignals,
  type ClubSignalKey,
  type ClubSignals,
  type ClubYearRef,
} from "@/lib/api/clubs";

export type ClubListSection = {
  club_section_id?: number;
  active?: boolean;
  club_type_id?: number;
  club_types?: { club_type_id?: number; name?: string } | null;
  /** Present with `include=signals`. */
  signals?: ClubSectionSignals;
};

export type ClubListItem = {
  club_id?: number;
  id?: number;
  name?: string;
  active?: boolean;
  local_field_id?: number;
  district_id?: number;
  church_id?: number;
  local_field?: { name?: string } | null;
  local_fields?: { name?: string } | null;
  district?: { name?: string } | null;
  districts?: { name?: string } | null;
  church?: { name?: string } | null;
  churches?: { name?: string } | null;
  club_sections?: ClubListSection[];
  /** `covered`: only the sections the viewer covers (coordinator); `all` otherwise. */
  sections_scope?: "covered" | "all";
  /** Present with `include=signals`. */
  signals?: ClubSignals;
  [key: string]: unknown;
};

export type ClubsListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ClubsListQuery = {
  page: number;
  limit: number;
  active?: boolean;
  localFieldId?: number;
  districtId?: number;
  search?: string;
  /** Tab of the list; `all` (or none) asks for every club. */
  signal?: ClubSignalKey;
};

/** What the signals add to `meta` of `GET /clubs?include=signals`. */
export type ClubsSignalsMeta = {
  /** Clubs per tab over the whole scope (search, field, district and status applied, tab not). */
  counts: Record<ClubSignalKey, number>;
  currentYear: ClubYearRef | null;
  nextYear: ClubYearRef | null;
  reportMonth: { year: number; month: number } | null;
  finding: { sectionsNoDirectorNextYear: number; toEnrollPeople: number } | null;
  /** Clubs, sections and members of the whole scope (client filters applied, tab ignored). */
  totals: { clubs: number; sections: number; members: number };
  /** Every district in the viewer's scope, sorted by name, ignoring the client filters. */
  districts: Array<{ label: string; value: number }>;
  /** Every local field in the viewer's scope, ignoring the client filters. */
  localFields: Array<{ label: string; value: number }>;
  /** `covered`: the viewer sees only the sections they cover (coordinator). Present even with no clubs. */
  sectionsScope: "covered" | "all";
  /** The viewer may see club reports (from permission, present with zero clubs). */
  reportsVisible: boolean;
};

export function getClubListId(club: ClubListItem): number | null {
  const id = club.club_id ?? club.id;
  return typeof id === "number" && Number.isFinite(id) ? id : null;
}

export function getClubLocalFieldName(club: ClubListItem): string | null {
  return club.local_field?.name ?? club.local_fields?.name ?? null;
}

export function getClubDistrictName(club: ClubListItem): string | null {
  return club.district?.name ?? club.districts?.name ?? null;
}

export function getClubChurchName(club: ClubListItem): string | null {
  return club.church?.name ?? club.churches?.name ?? null;
}

export function buildClubsListParams(query: ClubsListQuery): URLSearchParams {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    scope: MANAGED_CLUBS_SCOPE,
    include: "signals",
  });
  if (query.signal && query.signal !== "all") params.set("signal", query.signal);
  if (query.active === true) params.set("active", "true");
  if (query.active === false) params.set("active", "false");
  if (query.localFieldId) params.set("localFieldId", String(query.localFieldId));
  if (query.districtId) params.set("districtId", String(query.districtId));
  const search = query.search?.trim();
  if (search) params.set("search", search);
  return params;
}

type AnyRecord = Record<string, unknown>;

function asRecord(value: unknown): AnyRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as AnyRecord)
    : null;
}

function asCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function asYear(value: unknown): ClubYearRef | null {
  const record = asRecord(value);
  if (!record || typeof record.id !== "number" || typeof record.label !== "string") return null;
  return record.label.trim() ? { id: record.id, label: record.label } : null;
}

/**
 * Reads the signals out of a `GET /clubs?include=signals` payload. `null` when
 * the counts are missing or malformed: the list then shows an error instead of
 * pretending every club is ready.
 */
export function parseClubsSignalsMeta(payload: unknown): ClubsSignalsMeta | null {
  const root = asRecord(payload);
  const nested = asRecord(root?.data);
  const meta = asRecord(nested?.meta) ?? asRecord(root?.meta);
  const rawCounts = asRecord(meta?.signal_counts);
  if (!meta || !rawCounts) return null;

  const counts = {} as Record<ClubSignalKey, number>;
  for (const key of CLUB_SIGNAL_KEYS) {
    const value = asCount(rawCounts[key]);
    // `no_director_next_year` may be absent when the next year does not exist yet.
    if (value === null && key !== "no_director_next_year") return null;
    counts[key] = value ?? 0;
  }

  const month = asRecord(meta.report_month);
  const finding = asRecord(meta.finding);
  const totals = asRecord(meta.scope_totals);
  const totalsClubs = asCount(totals?.clubs);
  const totalsSections = asCount(totals?.sections);
  const totalsMembers = asCount(totals?.members);
  if (totalsClubs === null || totalsSections === null || totalsMembers === null) return null;
  if (typeof meta.reports_visible !== "boolean") return null;
  if (meta.sections_scope !== "covered" && meta.sections_scope !== "all") return null;
  if (!Array.isArray(meta.districts) || !Array.isArray(meta.local_fields)) return null;
  const localFields = (meta.local_fields as unknown[]).flatMap((entry) => {
    const record = asRecord(entry);
    return record && typeof record.local_field_id === "number" && typeof record.name === "string"
      ? [{ label: record.name, value: record.local_field_id }]
      : [];
  });
  const districts = (meta.districts as unknown[]).flatMap((entry) => {
    const record = asRecord(entry);
    return record && typeof record.district_id === "number" && typeof record.name === "string"
      ? [{ label: record.name, value: record.district_id }]
      : [];
  });

  return {
    counts,
    currentYear: asYear(meta.current_year),
    nextYear: asYear(meta.next_year),
    reportMonth:
      month && typeof month.year === "number" && typeof month.month === "number"
        ? { year: month.year, month: month.month }
        : null,
    finding: finding
      ? {
          sectionsNoDirectorNextYear: asCount(finding.sections_no_director_next_year) ?? 0,
          toEnrollPeople: asCount(finding.to_enroll_people) ?? 0,
        }
      : null,
    totals: { clubs: totalsClubs, sections: totalsSections, members: totalsMembers },
    districts,
    localFields,
    sectionsScope: meta.sections_scope,
    reportsVisible: meta.reports_visible,
  };
}
