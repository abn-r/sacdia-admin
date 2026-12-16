import { apiRequest } from "@/lib/api/client";

export type Club = {
  club_id: number;
  name: string;
  description?: string | null;
  active: boolean;
  local_field_id: number;
  district_id?: number;
  districlub_type_id?: number;
  church_id: number;
  address?: string | null;
  coordinates?: {
    lat: number;
    lng: number;
  } | null;
};

export type ClubListQuery = {
  page?: number;
  limit?: number;
  search?: string;
  clubTypeId?: number;
  localFieldId?: number;
  districtId?: number;
  churchId?: number;
  active?: boolean;
};

/**
 * Tabs of the clubs list: one per pending the API counts. `all` is the default
 * and `needs_action` is every club whose worst step is not `ready`.
 */
export const CLUB_SIGNAL_KEYS = [
  "all",
  "needs_action",
  "no_director",
  "no_director_next_year",
  "to_enroll",
  "vacancies",
  "late_report",
] as const;
export type ClubSignalKey = (typeof CLUB_SIGNAL_KEYS)[number];

export function isClubSignalKey(value: unknown): value is ClubSignalKey {
  return typeof value === "string" && (CLUB_SIGNAL_KEYS as readonly string[]).includes(value);
}

/** Next step of a section or a club, in order of urgency (`ready` = nothing pending). */
export const CLUB_STEPS = [
  "no_director",
  "no_director_next_year",
  "to_enroll",
  "vacancies",
  "late_report",
  "ready",
] as const;
export type ClubStep = (typeof CLUB_STEPS)[number];

/** `GET /clubs?include=signals`: what the club as a whole needs next. */
export type ClubSignals = {
  step: ClubStep;
  step_section: { club_section_id: number; club_type_name: string } | null;
  /** Other sections with something pending besides the one named by `step`. */
  more: number;
  members: number;
};

export type ClubNextYearDirector = {
  status: "none" | "scheduled" | "activated" | "blocked" | "unavailable";
  user_id?: string;
  name?: string;
};

export type ClubReportState = "delivered" | "empty" | "capture" | "late" | "closed_undelivered";

export type ClubSectionReportState = {
  year: number;
  month: number;
  /** `late` is the only state that counts as pending. */
  state: ClubReportState;
  days_late: number | null;
};

/** `GET /clubs?include=signals`: the pending items of one section. */
export type ClubSectionSignals = {
  members: number;
  director: { user_id: string; name: string } | null;
  next_year_director: ClubNextYearDirector;
  to_enroll: number;
  /** Missing posts: `deputy_director`, `secretary`, `treasurer`. */
  vacancies: string[];
  /** `null` when the actor does not see reports (coordinator) or the section has none. */
  report: ClubSectionReportState | null;
};

export type ClubYearRef = { id: number; label: string };

export type ClubPayload = {
  name: string;
  description?: string;
  local_field_id: number;
  districlub_type_id: number;
  church_id: number;
  address?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  active?: boolean;
  enabled_club_type_ids: number[];
};

export type ClubSection = {
  club_section_id: number;
  club_type_id: number;
  club_type?: { name?: string; slug?: string } | null;
  club_types?: { club_type_id?: number; name?: string } | null;
  name?: string | null;
  active: boolean;
  souls_target?: number;
  fee?: number;
  meeting_day?: Array<{ day: string }>;
  meeting_time?: Array<{ time: string }>;
  members_count?: number;
};

export type ClubSectionPayload = {
  club_type_id: number;
  souls_target?: number;
  fee?: number;
  meeting_day?: Array<{ day: string }>;
  meeting_time?: Array<{ time: string }>;
  active?: boolean;
};

export type ClubSectionMembersQuery = {
  yearId?: number;
  active?: boolean;
};

export type ClubSectionMember = {
  assignment_id?: string;
  user_id: string;
  club_section_id?: number;
  name: string;
  picture_url?: string | null;
  /** Whole years; the API never returns the birth date. */
  age?: number | null;
  role?: string | null;
  role_display_name?: string | null;
  role_id?: string;
  current_class?: {
    id?: number;
    class_id?: number;
    name?: string;
    club_type_id?: number;
    enrollment_id?: number;
    ecclesiastical_year_id?: number;
    investiture_status?: string;
  } | null;
  current_class_id?: number | null;
  current_class_name?: string | null;
  enrollment_id?: number | null;
  start_date?: string;
  active?: boolean;
};

export type ClubRoleAssignmentCreatePayload = {
  user_id: string;
  role_id: string;
  ecclesiastical_year_id: number;
  start_date: string;
  end_date?: string;
};

export type ClubRoleAssignmentUpdatePayload = {
  role_id?: string;
  ecclesiastical_year_id?: number;
  start_date?: string;
  end_date?: string;
  status?: string;
};

export type ClassCounselorResponsibilityType =
  | "primary"
  | "assistant"
  | "substitute";

export type ClassCounselorAssignment = {
  assignment_id: string;
  user_id: string;
  club_section_id: number;
  class_id: number;
  ecclesiastical_year_id: number;
  responsibility_type: ClassCounselorResponsibilityType;
  active: boolean;
  exceptional?: boolean;
  exception_reason?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  users?: {
    user_id?: string;
    name?: string | null;
    paternal_last_name?: string | null;
    maternal_last_name?: string | null;
    email?: string | null;
    user_image?: string | null;
  } | null;
  classes?: {
    class_id?: number;
    name?: string | null;
    club_type_id?: number;
    display_order?: number | null;
  } | null;
};

export type ClassCounselorAssignmentsQuery = {
  yearId?: number;
  classId?: number;
  active?: boolean;
};

export type ClassCounselorAssignmentCreatePayload = {
  user_id: string;
  class_id: number;
  ecclesiastical_year_id?: number;
  responsibility_type?: ClassCounselorResponsibilityType;
  exceptional?: boolean;
  exception_reason?: string;
  start_date?: string;
  end_date?: string;
};

export type ClassCounselorAssignmentUpdatePayload = {
  responsibility_type?: ClassCounselorResponsibilityType;
  exceptional?: boolean;
  exception_reason?: string;
  start_date?: string;
  end_date?: string;
};

export type ClubDirectorSuccessionPayload = {
  current_assignment_id: string;
  successor_user_id: string;
  ecclesiastical_year_id: number;
  start_date?: string;
};

export type ClubDirectorInitialAssignmentPayload = {
  user_id: string;
  ecclesiastical_year_id: number;
  start_date?: string;
};

/**
 * Every club list in the panel is a management list. `GET /clubs` alone is the
 * post-registration directory (every club for an actor without territory);
 * `scope=managed` limits coordinators, pastors and club roles to the clubs
 * they cover. Territorial roles get their territory either way.
 */
export const MANAGED_CLUBS_SCOPE = "managed";
export const MANAGED_CLUBS_PATH = `/clubs?scope=${MANAGED_CLUBS_SCOPE}`;

export async function listClubs(query: ClubListQuery = {}) {
  return apiRequest("/clubs", {
    params: { ...query, scope: MANAGED_CLUBS_SCOPE },
  });
}

export async function getClubById(clubId: number) {
  return apiRequest(`/clubs/${clubId}`);
}

export async function createClub(payload: ClubPayload) {
  return apiRequest("/clubs", {
    method: "POST",
    body: payload,
  });
}

export async function updateClub(clubId: number, payload: Record<string, unknown>) {
  return apiRequest(`/clubs/${clubId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteClub(clubId: number) {
  return apiRequest(`/clubs/${clubId}`, {
    method: "DELETE",
  });
}

export async function reactivateClub(clubId: number) {
  return apiRequest(`/clubs/${clubId}/reactivate`, {
    method: "POST",
  });
}

export async function listClubSections(
  clubId: number,
  query: { includeInactive?: boolean } = {},
) {
  return apiRequest(`/clubs/${clubId}/sections`, {
    params: query.includeInactive ? { includeInactive: true } : undefined,
  });
}

/**
 * Alias of {@link listClubSections}. Returns the same payload — kept as a
 * distinct named export so callers can express intent (single-club lookup
 * for dropdowns) without re-reading the schema.
 */
export async function getClubSections(clubId: number) {
  return listClubSections(clubId);
}

export async function createClubSection(clubId: number, payload: ClubSectionPayload) {
  return apiRequest(`/clubs/${clubId}/sections`, {
    method: "POST",
    body: payload,
  });
}

export async function updateClubSection(
  clubId: number,
  sectionId: number,
  payload: Partial<ClubSectionPayload>,
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function listClubSectionMembers(
  clubId: number,
  sectionId: number,
  query: ClubSectionMembersQuery = {},
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}/members`, {
    params: query,
  });
}

export type AssignableRole = {
  role_id: string;
  role_name: string;
  allowed: boolean;
  violation_rule: string | null;
  violation_code: string | null;
};

export type AssignableRolesResponse = {
  guide_major_eligible: boolean;
  section_kind: string;
  roles: AssignableRole[];
};

export async function getAssignableRoles(
  clubId: number,
  sectionId: number,
  userId: string,
) {
  return apiRequest<AssignableRolesResponse>(
    `/clubs/${clubId}/sections/${sectionId}/members/${userId}/assignable-roles`,
  );
}

export async function createClubRoleAssignment(
  clubId: number,
  sectionId: number,
  payload: ClubRoleAssignmentCreatePayload,
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}/roles`, {
    method: "POST",
    body: payload,
  });
}

export async function updateClubRoleAssignment(
  assignmentId: string,
  payload: ClubRoleAssignmentUpdatePayload,
) {
  return apiRequest(`/club-roles/${assignmentId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function revokeClubRoleAssignment(assignmentId: string) {
  return apiRequest(`/club-roles/${assignmentId}`, {
    method: "DELETE",
  });
}

export async function listClassCounselorAssignments(
  clubId: number,
  sectionId: number,
  query: ClassCounselorAssignmentsQuery = {},
) {
  return apiRequest<ClassCounselorAssignment[]>(
    `/clubs/${clubId}/sections/${sectionId}/class-counselor-assignments`,
    { params: query },
  );
}

export async function createClassCounselorAssignment(
  clubId: number,
  sectionId: number,
  payload: ClassCounselorAssignmentCreatePayload,
) {
  return apiRequest<ClassCounselorAssignment>(
    `/clubs/${clubId}/sections/${sectionId}/class-counselor-assignments`,
    {
      method: "POST",
      body: payload,
    },
  );
}

export async function updateClassCounselorAssignment(
  assignmentId: string,
  payload: ClassCounselorAssignmentUpdatePayload,
) {
  return apiRequest<ClassCounselorAssignment>(
    `/class-counselor-assignments/${assignmentId}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
}

export async function revokeClassCounselorAssignment(assignmentId: string) {
  return apiRequest<ClassCounselorAssignment>(
    `/class-counselor-assignments/${assignmentId}`,
    {
      method: "DELETE",
    },
  );
}

export async function succeedClubSectionDirector(
  clubId: number,
  sectionId: number,
  payload: ClubDirectorSuccessionPayload,
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}/director-succession`, {
    method: "POST",
    body: payload,
  });
}

export async function assignInitialClubSectionDirector(
  clubId: number,
  sectionId: number,
  payload: ClubDirectorInitialAssignmentPayload,
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}/director-assignment`, {
    method: "POST",
    body: payload,
  });
}

// ─── Director Designation (future year) ──────────────────────────────────────

export type ClubDirectorDesignationPayload = {
  user_id: string;
  ecclesiastical_year_id: number;
};

export type ClubDirectorDesignationReplacePayload = {
  succession_id: string;
  version: number;
  successor_user_id: string;
};

export type ClubDirectorDesignation = {
  succession_id: string;
  user_id: string;
  ecclesiastical_year_id: number;
  effective_date: string;
  status: string;
  version: number;
  outgoing_assignment_id: string | null;
  attempt_count?: number;
  last_attempt_at?: string | null;
  block_code?: string | null;
} | null;

export async function getClubSectionDirectorDesignation(
  clubId: number,
  sectionId: number,
  yearId: number,
): Promise<ClubDirectorDesignation> {
  return apiRequest<ClubDirectorDesignation>(
    `/clubs/${clubId}/sections/${sectionId}/director-designation`,
    { params: { yearId } },
  );
}

export async function designateClubSectionDirector(
  clubId: number,
  sectionId: number,
  payload: ClubDirectorDesignationPayload,
  options?: { headers?: HeadersInit },
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}/director-designation`, {
    method: "POST",
    body: payload,
    headers: options?.headers,
  });
}

export async function replaceClubSectionDirectorDesignation(
  clubId: number,
  sectionId: number,
  payload: ClubDirectorDesignationReplacePayload,
) {
  return apiRequest(`/clubs/${clubId}/sections/${sectionId}/director-designation`, {
    method: "PATCH",
    body: payload,
  });
}

// ─── Club-level member aggregation ───────────────────────────────────────────

type RawMember = Record<string, unknown>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickString(record: Record<string, unknown> | null, key: string) {
  const value = record?.[key];
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function pickNumber(record: Record<string, unknown> | null, key: string) {
  const value = record?.[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeMember(
  raw: RawMember,
  sectionId?: number,
): ClubSectionMember | null {
  const user = asRecord(raw.users);
  const role = asRecord(raw.roles);
  const rawCurrentClass =
    asRecord(raw.current_class) ?? asRecord(user?.current_class);
  const currentClassName =
    pickString(rawCurrentClass, "name") ??
    pickString(raw, "current_class_name") ??
    pickString(user, "current_class_name");
  const currentClassId =
    pickNumber(rawCurrentClass, "class_id") ??
    pickNumber(rawCurrentClass, "id") ??
    pickNumber(raw, "current_class_id") ??
    pickNumber(user, "current_class_id");
  const enrollmentId =
    pickNumber(rawCurrentClass, "enrollment_id") ??
    pickNumber(raw, "enrollment_id");
  const currentClass =
    currentClassName || currentClassId
      ? {
          id: currentClassId ?? undefined,
          class_id: currentClassId ?? undefined,
          name: currentClassName ?? undefined,
          club_type_id:
            pickNumber(rawCurrentClass, "club_type_id") ?? undefined,
          enrollment_id: enrollmentId ?? undefined,
          ecclesiastical_year_id:
            pickNumber(rawCurrentClass, "ecclesiastical_year_id") ?? undefined,
          investiture_status:
            pickString(rawCurrentClass, "investiture_status") ?? undefined,
        }
      : null;

  const user_id =
    typeof raw.user_id === "string" && raw.user_id.trim().length > 0
      ? raw.user_id.trim()
      : null;
  if (!user_id) return null;

  const nestedName = [
    pickString(user, "name"),
    pickString(user, "paternal_last_name"),
    pickString(user, "maternal_last_name"),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const name =
    typeof raw.name === "string" && raw.name.trim().length > 0
      ? raw.name.trim()
      : nestedName.length > 0
        ? nestedName
      : user_id;

  return {
    assignment_id: typeof raw.assignment_id === "string" ? raw.assignment_id : undefined,
    user_id,
    club_section_id:
      typeof raw.club_section_id === "number" ? raw.club_section_id : sectionId,
    name,
    picture_url:
      typeof raw.picture_url === "string"
        ? raw.picture_url
        : pickString(user, "user_image"),
    age: pickNumber(raw, "age") ?? pickNumber(user, "age"),
    role:
      typeof raw.role === "string"
        ? raw.role
        : pickString(role, "role_name"),
    role_display_name: typeof raw.role_display_name === "string" ? raw.role_display_name : null,
    role_id:
      typeof raw.role_id === "string"
        ? raw.role_id
        : (pickString(role, "role_id") ?? undefined),
    current_class: currentClass,
    current_class_id: currentClass?.class_id ?? null,
    current_class_name: currentClass?.name ?? null,
    enrollment_id: currentClass?.enrollment_id ?? null,
    active: raw.active !== false,
  };
}

function unwrapMembers(payload: unknown): unknown[] {
  return Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown })?.data)
      ? ((payload as { data: unknown[] }).data)
      : [];
}

export async function listNormalizedClubSectionMembers(
  clubId: number,
  sectionId: number,
  query: ClubSectionMembersQuery = {},
): Promise<ClubSectionMember[]> {
  const payload = await listClubSectionMembers(clubId, sectionId, query);
  return unwrapMembers(payload)
    .map((raw) => normalizeMember(raw as RawMember, sectionId))
    .filter((member): member is ClubSectionMember => member !== null)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/**
 * Fetches all members for a club by first listing sections then aggregating
 * their members. Members are deduplicated by user_id (first occurrence wins).
 * Falls back to an empty array if any section call fails or returns nothing.
 */
export async function listClubMembers(clubId: number): Promise<ClubSectionMember[]> {
  let sectionsRaw: unknown;
  try {
    sectionsRaw = await apiRequest(`/clubs/${clubId}/sections`);
  } catch {
    return [];
  }

  const sections: Array<{ club_section_id: number }> = [];
  const sectionsArr = Array.isArray(sectionsRaw)
    ? sectionsRaw
    : Array.isArray((sectionsRaw as { data?: unknown })?.data)
      ? ((sectionsRaw as { data: unknown[] }).data)
      : [];

  for (const s of sectionsArr) {
    const rec = s as Record<string, unknown>;
    const id = typeof rec.club_section_id === "number" ? rec.club_section_id : null;
    if (id !== null) sections.push({ club_section_id: id });
  }

  if (sections.length === 0) return [];

  const results = await Promise.allSettled(
    sections.map((s) =>
      apiRequest(`/clubs/${clubId}/sections/${s.club_section_id}/members`),
    ),
  );

  const seen = new Set<string>();
  const members: ClubSectionMember[] = [];

  for (const [index, result] of results.entries()) {
    if (result.status !== "fulfilled") continue;
    const payload = result.value;
    const arr = unwrapMembers(payload);
    const sectionId = sections[index]?.club_section_id;

    for (const raw of arr) {
      const member = normalizeMember(raw as RawMember, sectionId);
      if (!member || seen.has(member.user_id)) continue;
      seen.add(member.user_id);
      members.push(member);
    }
  }

  return members.sort((a, b) => a.name.localeCompare(b.name, "es"));
}
