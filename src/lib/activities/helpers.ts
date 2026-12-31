import type {
  Activity,
  ActivityInstance,
  ActivitySectionAttendance,
  ActivitySectionMembers,
  ActivitySeriesRef,
  ActivitySeriesSession,
  AttendanceRosterMember,
  AttendeeProfile,
} from "@/lib/api/activities";

type AnyRecord = Record<string, unknown>;

export function extractArray(payload: unknown): AnyRecord[] {
  if (Array.isArray(payload)) return payload as AnyRecord[];
  if (payload && typeof payload === "object") {
    const root = payload as AnyRecord;
    if (Array.isArray(root.data)) return root.data as AnyRecord[];
    const nested = root.data as AnyRecord | null;
    if (nested && typeof nested === "object" && Array.isArray(nested.data)) {
      return nested.data as AnyRecord[];
    }
  }
  return [];
}

function pickString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function pickDateString(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    return trimmed.slice(0, 10);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
}

function parseAudienceClasses(value: unknown): Activity["audience_classes"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as AnyRecord;
    const classId = Number(row.class_id);
    const name = pickString(row.name);
    if (!Number.isInteger(classId) || classId <= 0 || !name) return [];
    return [
      {
        class_id: classId,
        name,
        asset_code: pickString(row.asset_code),
        club_type_id: Number(row.club_type_id) || undefined,
      },
    ];
  });
}

function parseInstances(value: unknown): ActivityInstance[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as AnyRecord;
    const sectionId = Number(row.section_id ?? row.club_section_id);
    if (!Number.isInteger(sectionId) || sectionId <= 0) return [];
    const clubId = Number(row.club_id);
    return [
      {
        section_id: sectionId,
        club_id: Number.isInteger(clubId) && clubId > 0 ? clubId : null,
        club_type_name: pickString(row.club_type_name),
      },
    ];
  });
}

function parseAttendees(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((id): id is string => typeof id === "string" && id.trim().length > 0);
}

function countOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parseSectionAttendance(value: unknown): ActivitySectionAttendance[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as AnyRecord;
    const sectionId = Number(row.club_section_id);
    if (!Number.isInteger(sectionId) || sectionId <= 0) return [];
    return [{ club_section_id: sectionId, present: countOrNull(row.present), expected: countOrNull(row.expected) }];
  });
}

function parseSeriesRef(value: unknown): ActivitySeriesRef | null {
  if (!value || typeof value !== "object") return null;
  const row = value as AnyRecord;
  const id = Number(row.activity_series_id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const interval = Number(row.interval_days);
  return {
    activity_series_id: id,
    kind: typeof row.kind === "string" ? row.kind : "",
    interval_days: row.interval_days != null && Number.isInteger(interval) && interval > 0 ? interval : null,
    weekdays: Array.isArray(row.weekdays) ? row.weekdays.map(Number).filter((day) => Number.isInteger(day)) : [],
    until_date: pickDateString(row.until_date) ?? "",
  };
}

/** Full name from the name parts the API sends (`name`, then the two last names). */
function personName(row: AnyRecord): string {
  return [row.name, row.paternal_last_name, row.maternal_last_name]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(" ");
}

function parseAttendeeProfiles(value: unknown): AttendeeProfile[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as AnyRecord;
    const id = pickString(row.user_id);
    if (!id) return [];
    return [{ user_id: id, name: personName(row) || id, user_image: pickString(row.user_image) }];
  });
}

/** Top-level `section_members` of the list response; empty when absent. */
export function parseSectionMembers(payload: unknown): ActivitySectionMembers[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return [];
  const root = payload as AnyRecord;
  const nested = root.data && typeof root.data === "object" && !Array.isArray(root.data) ? (root.data as AnyRecord) : null;
  const value = Array.isArray(root.section_members) ? root.section_members : nested?.section_members;
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as AnyRecord;
    const sectionId = Number(row.club_section_id);
    const members = countOrNull(row.members);
    if (!Number.isInteger(sectionId) || sectionId <= 0 || members === null) return [];
    return [{ club_section_id: sectionId, members }];
  });
}

/** `sessions[]` of `GET /activity-series/:id`, in date order. */
export function parseSeriesSessions(value: unknown): ActivitySeriesSession[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as AnyRecord;
      const id = Number(row.activity_id);
      const date = pickDateString(row.activity_date);
      if (!Number.isInteger(id) || id <= 0 || !date) return [];
      return [{ activity_id: id, activity_date: date, activity_time: pickString(row.activity_time), active: row.active !== false }];
    })
    .sort((a, b) => a.activity_date.localeCompare(b.activity_date) || a.activity_id - b.activity_id);
}

/** `members[]` of `GET /activities/:id/attendance-roster`. */
export function parseRoster(payload: unknown): AttendanceRosterMember[] {
  const root = payload && typeof payload === "object" ? (payload as AnyRecord) : {};
  const data = root.data && typeof root.data === "object" && !Array.isArray(root.data) ? (root.data as AnyRecord) : root;
  if (!Array.isArray(data.members)) return [];
  return data.members.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as AnyRecord;
    const id = pickString(row.user_id);
    if (!id) return [];
    const sectionId = Number(row.club_section_id) || 0;
    const sectionIds = Array.isArray(row.club_section_ids)
      ? row.club_section_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : [];
    const sections = Array.isArray(row.sections)
      ? row.sections.flatMap((entry) => {
          if (!entry || typeof entry !== "object") return [];
          const sec = entry as AnyRecord;
          const secId = Number(sec.club_section_id);
          if (!Number.isInteger(secId) || secId <= 0) return [];
          return [{ club_section_id: secId, role_name: pickString(sec.role_name), class_name: pickString(sec.class_name) }];
        })
      : [];
    return [
      {
        user_id: id,
        name: pickString(row.name) ?? id,
        user_image: pickString(row.user_image),
        rsvp: row.rsvp === "going" || row.rsvp === "not_going" ? row.rsvp : null,
        confirmed: row.confirmed === true,
        club_section_id: sectionId,
        club_section_ids: sectionIds.length ? sectionIds : sectionId ? [sectionId] : [],
        sections,
      },
    ];
  });
}

/** The creator (`users: { name, paternal_last_name, user_image }`). */
function parseCreator(value: unknown): { name: string | null; image: string | null } {
  if (!value || typeof value !== "object") return { name: null, image: null };
  const row = value as AnyRecord;
  const name = [row.name, row.paternal_last_name]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(" ");
  const image = pickString(row.user_image);
  return { name: name || null, image: image && /^https?:\/\//.test(image) ? image : null };
}

/** `club_id` arrives flat; older payloads only carry it under the owner section. */
function pickClubId(raw: AnyRecord): number {
  const flat = Number(raw.club_id);
  if (Number.isInteger(flat) && flat > 0) return flat;
  const nested = (raw.club_sections as AnyRecord | null | undefined)?.main_club_id;
  const fromSection = Number(nested);
  return Number.isInteger(fromSection) && fromSection > 0 ? fromSection : 0;
}

export function normalizeActivity(
  raw: AnyRecord,
  clubName?: string | null,
): Activity {
  const activityDate =
    pickDateString(raw.activity_date) ?? pickDateString(raw.created_at);
  const ownerSectionId = Number(raw.club_section_id ?? 0);
  const instances = parseInstances(raw.instances);
  const sectionIds = [
    ...new Set([
      ...(ownerSectionId > 0 ? [ownerSectionId] : []),
      ...instances.map((instance) => instance.section_id),
    ]),
  ];

  return {
    activity_id: Number(raw.activity_id ?? raw.id ?? 0),
    name: String(raw.name ?? ""),
    description: pickString(raw.description),
    club_id: pickClubId(raw),
    club_name: clubName ?? pickString(raw.club_name),
    club_type_id: Number(raw.club_type_id ?? 0),
    club_section_id: ownerSectionId,
    lat: Number(raw.lat ?? 0),
    long: Number(raw.long ?? 0),
    activity_date: activityDate,
    activity_end_date: pickDateString(raw.activity_end_date),
    activity_time: pickString(raw.activity_time),
    activity_place: String(raw.activity_place ?? ""),
    image: pickString(raw.image),
    platform: typeof raw.platform === "number" ? raw.platform : null,
    activity_type_id: Number(raw.activity_type_id ?? 0),
    activity_type:
      raw.activity_type && typeof raw.activity_type === "object"
        ? (raw.activity_type as Activity["activity_type"])
        : raw.activity_types && typeof raw.activity_types === "object"
          ? (raw.activity_types as Activity["activity_type"])
          : null,
    link_meet: pickString(raw.link_meet),
    additional_data: pickString(raw.additional_data),
    classes: Array.isArray(raw.classes) ? (raw.classes as number[]) : [],
    audience:
      raw.audience === "board" || raw.audience === "classes"
        ? raw.audience
        : "all",
    audience_classes: parseAudienceClasses(raw.audience_classes),
    active: raw.active !== false,
    created_at: pickString(raw.created_at),
    updated_at: pickString(raw.updated_at),
    activity_series_id:
      raw.activity_series_id == null ? null : Number(raw.activity_series_id),
    is_joint: raw.is_joint === true || sectionIds.length > 1,
    instances,
    section_ids: sectionIds,
    attendees: parseAttendees(raw.attendees),
    section_attendance: parseSectionAttendance(raw.section_attendance),
    series: parseSeriesRef(raw.series),
    created_by_name: parseCreator(raw.users).name,
    created_by_image: parseCreator(raw.users).image,
    attendee_profiles: parseAttendeeProfiles(raw.attendee_profiles),
  };
}

export function normalizeActivities(
  payload: unknown,
  clubName?: string | null,
): Activity[] {
  return extractArray(payload)
    .map((raw) => normalizeActivity(raw, clubName))
    .filter((activity) => activity.activity_id > 0);
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

/** `YYYY-MM-DD` moved by `days` calendar days. */
export function addDaysKey(key: string, days: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export const ACTIVITIES_BASE_PATH = "/dashboard/clubs/activities";

export function activityDetailPath(activityId: number): string {
  return `${ACTIVITIES_BASE_PATH}/${activityId}`;
}

/**
 * The activity image is optional in the API. An empty value is valid; a value must be an
 * absolute http(s) URL (the backend rejects anything else with a 400).
 */
export function isEmptyOrHttpUrl(value: string | undefined): boolean {
  const trimmed = value?.trim() ?? "";
  if (trimmed === "") return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Trimmed value, or `undefined` when empty so the field is omitted from the payload. */
export function optionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}
