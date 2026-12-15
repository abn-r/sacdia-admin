import { ApiError, apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

export type CoordinatorAssignmentType = "GENERAL" | "ZONE" | "SECTION";

/** Derived by the backend: `ended` (inactive or past its end), `scheduled` (starts after today), `current`. */
export type CoordinationAssignmentStatus = "current" | "scheduled" | "ended";

/** Coverage of a section today: a ZONE/SECTION assignment, only the GENERAL one, or nobody. */
export type CoordinationSectionCoverage = "covered" | "general_only" | "none";

export type CoordinationPerson = {
  user_id: string;
  name: string | null;
  paternal_last_name: string | null;
  maternal_last_name?: string | null;
  email?: string | null;
};

export type CoordinationAssignment = {
  assignment_id: string;
  assignment_type: CoordinatorAssignmentType;
  zone_id: number | null;
  club_type_id: number | null;
  club_section_id: number | null;
  active: boolean;
  start_date: string;
  end_date: string | null;
  status: CoordinationAssignmentStatus;
  /** Sections it covers today (0 unless `current`). */
  sections_count: number;
  user: CoordinationPerson;
  zone: { zone_id: number; name: string; active: boolean } | null;
  club_type: { club_type_id: number; name: string } | null;
  club_section: {
    club_section_id: number;
    club_id: number;
    club_name: string;
    club_type_id: number;
    club_type_name: string;
  } | null;
  created_at: string | null;
  created_by: CoordinationPerson | null;
};

export type CoordinationCandidate = {
  user_id: string;
  name: string | null;
  paternal_last_name: string | null;
  maternal_last_name: string | null;
  email: string | null;
  /** Highest coordinator role the person holds. */
  role_name: string;
  local_field_id: number | null;
  local_field_name: string | null;
  /** current + scheduled assignments in this field. */
  assignment_ids: string[];
  /** Sections of this field the person directs (cannot coordinate them). */
  director_section_ids: number[];
};

export type CoordinationDistrict = {
  district_id: number;
  name: string;
  /** Active zone with an active membership, or null (free district). */
  zone_id: number | null;
  clubs: number;
  sections: number;
};

export type CoordinationZone = {
  zone_id: number;
  name: string;
  description: string | null;
  active: boolean;
  district_ids: number[];
  clubs: number;
  sections: number;
};

export type CoordinationSection = {
  club_section_id: number;
  club_id: number;
  club_name: string;
  club_type_id: number;
  district_id: number;
  zone_id: number | null;
  coverage: CoordinationSectionCoverage;
  /** assignment_id of the ZONE/SECTION assignments that cover it today. */
  covered_by: string[];
};

export type CoordinationFieldSummary = {
  clubs: number;
  sections: number;
  with_coordinator: number;
  general_only: number;
  without: number;
  districts: number;
  free_districts: number;
  zones_active: number;
  assignments_current: number;
  unassigned_people: number;
};

/** GET /admin/coordination/local-fields/:lf/coverage: everything the screen of one field draws. */
export type CoordinationFieldCoverage = {
  local_field: { local_field_id: number; name: string; union_id: number | null; union_name: string | null };
  today: string;
  can_manage: boolean;
  /** Super-admin only: may assign people from other local fields. */
  can_search_all_fields?: boolean;
  club_types: Array<{ club_type_id: number; name: string }>;
  summary: CoordinationFieldSummary;
  general: CoordinationAssignment | null;
  districts: CoordinationDistrict[];
  zones: CoordinationZone[];
  sections: CoordinationSection[];
  assignments: CoordinationAssignment[];
  unassigned: CoordinationCandidate[];
};

export type CoordinationFieldRollup = {
  local_field_id: number;
  name: string;
  union_id: number | null;
  union_name: string | null;
  sections: number;
  with_coordinator: number;
  general_only: number;
  without: number;
  zones_active: number;
  districts: number;
  free_districts: number;
  assignments_current: number;
  unassigned_people: number;
  general: (CoordinationPerson & { start_date?: string | null }) | null;
  can_manage: boolean;
};

export type CreateCoordinationZonePayload = {
  name: string;
  description?: string;
  district_ids?: number[];
};

export type UpdateCoordinationZonePayload = {
  name?: string;
  description?: string;
  active?: boolean;
};

export type CreateCoordinatorAssignmentPayload = {
  user_id: string;
  assignment_type: CoordinatorAssignmentType;
  zone_id?: number;
  club_type_id?: number;
  club_section_id?: number;
  active?: boolean;
  start_date?: string;
  end_date?: string;
};

export type UpdateCoordinatorAssignmentPayload = {
  start_date?: string;
  end_date?: string | null;
};

function errorPayloadField(error: unknown, field: string): unknown {
  if (!(error instanceof ApiError)) return null;
  const payload = error.payload;
  if (!payload || typeof payload !== "object") return null;

  // The API sends the reason in the error body's `data`; `namedArgs` and
  // `details` (only outside production) are kept as fallbacks.
  const root = payload as Record<string, unknown>;
  const data =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : null;
  const namedArgs =
    root.namedArgs && typeof root.namedArgs === "object"
      ? (root.namedArgs as Record<string, unknown>)
      : null;
  const details =
    root.details && typeof root.details === "object"
      ? (root.details as Record<string, unknown>)
      : null;

  return data?.[field] ?? namedArgs?.[field] ?? details?.[field] ?? null;
}

export function extractCoordinationConflictReason(
  error: unknown,
): string | null {
  const reason = errorPayloadField(error, "reason");
  return typeof reason === "string" && reason.length > 0 ? reason : null;
}

/** `holder_assignment_id` of a slot-taken 409, when the error carries it. */
export function extractCoordinationHolderId(error: unknown): string | null {
  const id = errorPayloadField(error, "holder_assignment_id");
  return typeof id === "string" && id.length > 0 ? id : null;
}

export function buildCoordinatorAssignmentPayload(input: {
  userId: string;
  assignmentType: CoordinatorAssignmentType;
  zoneId?: number;
  clubTypeId?: number;
  clubSectionId?: number;
  startDate?: string;
  endDate?: string;
}): CreateCoordinatorAssignmentPayload {
  const dates = {
    ...(input.startDate ? { start_date: input.startDate } : {}),
    ...(input.endDate ? { end_date: input.endDate } : {}),
  };

  if (input.assignmentType === "GENERAL") {
    return {
      user_id: input.userId,
      assignment_type: "GENERAL",
      ...dates,
    };
  }

  if (input.assignmentType === "ZONE") {
    return {
      user_id: input.userId,
      assignment_type: "ZONE",
      zone_id: input.zoneId,
      club_type_id: input.clubTypeId,
      ...dates,
    };
  }

  return {
    user_id: input.userId,
    assignment_type: "SECTION",
    club_section_id: input.clubSectionId,
    ...dates,
  };
}

const BASE = "/admin/coordination";

export async function getCoordinationFieldCoverage(localFieldId: number) {
  const payload = await apiRequest<unknown>(`${BASE}/local-fields/${localFieldId}/coverage`);
  return unwrapApiData<CoordinationFieldCoverage>(payload);
}

export async function listCoordinationCoverage(filters: { union_id?: number; division_id?: number } = {}) {
  const payload = await apiRequest<unknown>(`${BASE}/coverage`, { params: filters });
  const data = unwrapApiData<{ fields?: CoordinationFieldRollup[] }>(payload);
  return Array.isArray(data?.fields) ? data.fields : [];
}

/** `allFields` only takes effect for super-admin (`coverage.can_search_all_fields`). */
export async function searchCoordinationCandidates(localFieldId: number, q: string, allFields = false) {
  const query = q.trim();
  const params = { ...(query ? { q: query } : {}), ...(allFields ? { all_fields: "true" } : {}) };
  const payload = await apiRequest<unknown>(`${BASE}/local-fields/${localFieldId}/candidates`, {
    params: Object.keys(params).length > 0 ? params : undefined,
  });
  const data = unwrapApiData<{ items?: CoordinationCandidate[]; truncated?: boolean }>(payload);
  return { items: Array.isArray(data?.items) ? data.items : [], truncated: Boolean(data?.truncated) };
}

export async function createCoordinationZone(
  localFieldId: number,
  body: CreateCoordinationZonePayload,
) {
  const payload = await apiRequest<unknown>(
    `${BASE}/local-fields/${localFieldId}/zones`,
    { method: "POST", body },
  );
  return unwrapApiData<{ zone_id: number; name: string }>(payload);
}

export async function updateCoordinationZone(
  zoneId: number,
  body: UpdateCoordinationZonePayload,
) {
  const payload = await apiRequest<unknown>(`${BASE}/zones/${zoneId}`, { method: "PATCH", body });
  return unwrapApiData<{ zone_id: number; name: string; active: boolean }>(payload);
}

/** Leaves exactly these districts in the zone (one transaction). */
export async function setCoordinationZoneDistricts(zoneId: number, districtIds: number[]) {
  const payload = await apiRequest<unknown>(`${BASE}/zones/${zoneId}/districts`, {
    method: "PUT",
    body: { district_ids: districtIds },
  });
  return unwrapApiData<{ zone_id: number; district_ids: number[] }>(payload);
}

export async function createCoordinatorAssignment(
  localFieldId: number,
  body: CreateCoordinatorAssignmentPayload,
) {
  const payload = await apiRequest<unknown>(
    `${BASE}/local-fields/${localFieldId}/assignments`,
    { method: "POST", body },
  );
  return unwrapApiData<CoordinationAssignment>(payload);
}

export async function updateCoordinatorAssignment(
  assignmentId: string,
  body: UpdateCoordinatorAssignmentPayload,
) {
  const payload = await apiRequest<unknown>(`${BASE}/assignments/${assignmentId}`, {
    method: "PATCH",
    body,
  });
  return unwrapApiData<CoordinationAssignment>(payload);
}

/** «Terminar»: fixes the end date (today by default); a scheduled one is withdrawn. */
export async function endCoordinatorAssignment(assignmentId: string, endDate?: string) {
  const payload = await apiRequest<unknown>(`${BASE}/assignments/${assignmentId}/end`, {
    method: "POST",
    body: endDate ? { end_date: endDate } : {},
  });
  return unwrapApiData<CoordinationAssignment>(payload);
}

/** «Reemplazar»: ends the assignment and creates the new one with the same scope, in one transaction. */
export async function replaceCoordinatorAssignment(
  assignmentId: string,
  body: { user_id: string; start_date?: string },
) {
  const payload = await apiRequest<unknown>(`${BASE}/assignments/${assignmentId}/replace`, {
    method: "POST",
    body,
  });
  return unwrapApiData<{ ended: CoordinationAssignment; created: CoordinationAssignment }>(payload);
}

export type CoordinatorBackfillSkipReason =
  | "already_has_general"
  | "already_assigned"
  | "director_conflict"
  | "general_slot_taken";

export type CoordinatorBackfillPerson = {
  user_id: string;
  email: string | null;
  name: string | null;
  paternal_last_name: string | null;
  maternal_last_name: string | null;
  role_name: string;
};

export type CoordinatorBackfillResult = {
  dry_run: boolean;
  local_field_id: number;
  existing_general: {
    assignment_id: string;
    user_id: string;
  } | null;
  created: Array<CoordinatorBackfillPerson & { assignment_id: string | null }>;
  skipped: Array<
    CoordinatorBackfillPerson & { reason: CoordinatorBackfillSkipReason }
  >;
};

export async function backfillCoordinatorAssignments(
  localFieldId: number,
  dryRun = true,
) {
  const payload = await apiRequest<unknown>(
    `${BASE}/local-fields/${localFieldId}/backfill`,
    { method: "POST", body: { dry_run: dryRun } },
  );
  return unwrapApiData<CoordinatorBackfillResult>(payload);
}

// ─── Caller's own coordination scope ─────────────────────────────────────────

export type CoordinatorScopeSection = {
  club_section_id: number;
  name: string | null;
  club_type_id: number;
  club_type_name: string | null;
  club_id: number | null;
  club_name: string | null;
  district_id: number | null;
  district_name: string | null;
  local_field_id: number | null;
  local_field_name: string | null;
};

export type CoordinatorScope = {
  is_coordinator: boolean;
  club_section_ids: number[];
  assignments: Array<{
    assignment_id: string;
    assignment_type: CoordinatorAssignmentType;
    local_field_id: number;
    zone_id: number | null;
    club_type_id: number | null;
    club_section_id: number | null;
  }>;
  /** Active sections covered by the caller's assignments (GENERAL / ZONE / SECTION expanded). */
  sections: CoordinatorScopeSection[];
};

/**
 * GET /api/v1/coordination/me/scope
 * Self-scoped (JWT only, no RBAC permission): the sections the caller
 * coordinates. Server-side (SSR).
 */
export async function getMyCoordinatorScope(): Promise<CoordinatorScope> {
  const payload = await apiRequest<unknown>("/coordination/me/scope");
  return unwrapApiData<CoordinatorScope>(payload);
}
