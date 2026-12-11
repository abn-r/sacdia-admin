import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

// ─── Types ────────────────────────────────────────────────────────────────────

export const PLATFORM_LABELS: Record<number, string> = {
  0: "Presencial",
  1: "Virtual",
  2: "Híbrido",
};

export const ACTIVITY_TYPE_LABELS: Record<number, string> = {
  1: "Regular",
  2: "Especial",
  3: "Camporee",
};

export type ActivityType = {
  activity_type_id: number;
  name: string;
  description?: string | null;
};

export type ActivityAudienceClass = {
  class_id: number;
  name: string;
  asset_code?: string | null;
  club_type_id?: number;
};

/** One participating section's figures (`include=section_attendance`). */
export type ActivitySectionAttendance = {
  club_section_id: number;
  /** People of the section who came; null while the roll was never taken. */
  present: number | null;
  /** Members of the section on the activity date that the audience reaches; null without a date. */
  expected: number | null;
};

/** Current members of a visible section (top level of the list with `include=section_attendance`). */
export type ActivitySectionMembers = {
  club_section_id: number;
  members: number;
};

/** The series an activity belongs to, as the list and the detail send it. */
export type ActivitySeriesRef = {
  activity_series_id: number;
  /** `weekly` or `interval`, the kinds the admin form creates. */
  kind: string;
  interval_days: number | null;
  weekdays: number[];
  until_date: string;
};

/** One session of a series (`GET /activity-series/:id`), cancelled ones included. */
export type ActivitySeriesSession = {
  activity_id: number;
  activity_date: string;
  activity_time: string | null;
  active: boolean;
};

/** A member of `GET /activities/:id/attendance-roster`. */
export type AttendanceRosterMember = {
  user_id: string;
  name: string;
  user_image: string | null;
  rsvp: "going" | "not_going" | null;
  confirmed: boolean;
  club_section_id: number;
  club_section_ids: number[];
  sections: { club_section_id: number; role_name: string | null; class_name: string | null }[];
};

/** Name and avatar of someone who came (detail payload). */
export type AttendeeProfile = {
  user_id: string;
  name: string;
  user_image: string | null;
};

/** A participating section of a joint activity, as `instances[]` sends it. */
export type ActivityInstance = {
  section_id: number;
  club_id: number | null;
  club_type_name: string | null;
};

export type Activity = {
  activity_id: number;
  name: string;
  description?: string | null;
  club_id: number;
  club_name?: string | null;
  club_type_id: number;
  club_section_id: number;
  lat: number;
  long: number;
  activity_date?: string | null;
  activity_end_date?: string | null;
  activity_time?: string | null;
  activity_place: string;
  image?: string | null;
  platform?: number | null;
  activity_type_id: number;
  activity_type?: ActivityType | null;
  link_meet?: string | null;
  additional_data?: string | null;
  classes?: number[];
  audience?: "all" | "board" | "classes";
  audience_classes?: ActivityAudienceClass[];
  active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  activity_series_id?: number | null;
  /** Joint activity: several sections of the club take part. */
  is_joint?: boolean;
  /** Participating sections of a joint activity (owner included when the API lists it). */
  instances?: ActivityInstance[];
  /** Owner first, then the other participating sections. Never empty when the owner is known. */
  section_ids?: number[];
  /** Ids of the people who came; null when the roll was never taken. */
  attendees?: string[] | null;
  section_attendance?: ActivitySectionAttendance[] | null;
  series?: ActivitySeriesRef | null;
  /** Who created it (`users` of the API include): name and first last name; null when absent. */
  created_by_name?: string | null;
  /** The creator's avatar, only when it is an absolute URL. */
  created_by_image?: string | null;
  /** Detail only: who came, in roll order (unknown ids dropped). */
  attendee_profiles?: AttendeeProfile[];
};

export type ActivityListQuery = {
  page?: number;
  limit?: number;
  activityTypeId?: number;
  active?: boolean;
  clubTypeId?: number;
  seriesId?: number;
  /** Inclusive first `activity_date`, YYYY-MM-DD. With from/to the API orders by date. */
  from?: string;
  /** Inclusive last `activity_date`, YYYY-MM-DD. */
  to?: string;
  /** Only activities the section takes part in (owner or joint). */
  sectionId?: number;
  /** `section_attendance` needs both `from` and `to`. */
  include?: "section_attendance";
};

export type ActivityListResponse = {
  data: Activity[];
  total?: number;
  page?: number;
  limit?: number;
};

export type CreateActivityPayload = {
  name: string;
  description?: string;
  club_type_id: number;
  lat: number;
  long: number;
  activity_time?: string;
  activity_date?: string;
  activity_end_date?: string;
  activity_place: string;
  image?: string;
  platform?: number;
  activity_type_id: number;
  link_meet?: string;
  additional_data?: string;
  classes?: number[];
  audience?: "all" | "board" | "classes";
  club_section_id: number;
};

export type RecurrencePayload = {
  kind: "interval" | "weekly";
  interval_days?: number;
  weekdays?: number[];
  until?: string;
};

export type CreateActivitySeriesPayload = CreateActivityPayload & {
  recurrence: RecurrencePayload;
  activity_date: string;
};

export type ActivitySeriesPreview = {
  count: number;
  dates: string[];
  until: string;
  ecclesiastical_year: {
    year_id: number;
    start_date?: string;
    end_date?: string;
  };
};

export type ActivitySeriesSummary = {
  activity_series_id: number;
  club_id: number;
  ecclesiastical_year_id: number;
  name: string;
  first_date?: string;
  until_date: string;
  kind: string;
  interval_days?: number | null;
  weekdays?: number[];
  activity_time?: string | null;
  is_joint?: boolean;
  club_section_id?: number | null;
  club_section_ids?: number[];
  counts?: {
    total: number;
    active: number;
    upcoming: number;
    past: number;
  };
  sessions?: ActivitySeriesSession[];
};

function unwrapApiObject<T>(payload: unknown): T {
  if (payload && typeof payload === "object" && "data" in payload) {
    const data = (payload as { data: unknown }).data;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as T;
    }
  }
  return payload as T;
}

function toDateOnly(value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim().length === 0) return undefined;
  return value.slice(0, 10);
}

export type UpdateActivityPayload = {
  name?: string;
  description?: string;
  lat?: number;
  long?: number;
  activity_time?: string;
  activity_date?: string;
  activity_end_date?: string;
  activity_place?: string;
  image?: string;
  platform?: number;
  activity_type_id?: number;
  link_meet?: string;
  active?: boolean;
  classes?: number[];
};

export type RegisterAttendancePayload = {
  user_ids: string[];
};

// ─── Server-side API functions (use apiRequest — reads cookie server-side) ────

function listParams(query: ActivityListQuery): Record<string, string | number | boolean | undefined> {
  const params: Record<string, string | number | boolean | undefined> = {};
  if (query.page) params.page = query.page;
  if (query.limit) params.limit = query.limit;
  if (query.activityTypeId) params.activityTypeId = query.activityTypeId;
  if (typeof query.active === "boolean") params.active = query.active;
  if (query.clubTypeId) params.clubTypeId = query.clubTypeId;
  if (query.seriesId) params.seriesId = query.seriesId;
  if (query.from) params.from = query.from;
  if (query.to) params.to = query.to;
  if (query.sectionId) params.sectionId = query.sectionId;
  if (query.include) params.include = query.include;
  return params;
}

export async function listActivities(
  clubId: number,
  query: ActivityListQuery = {},
): Promise<unknown> {
  return apiRequest(`/clubs/${clubId}/activities`, { params: listParams(query) });
}

/** `include=section_attendance` adds each section's roll (the list needs `from`/`to`; the detail uses its quarter). */
export async function getActivity(
  activityId: number,
  query: { include?: "section_attendance" } = {},
): Promise<unknown> {
  return apiRequest(`/activities/${activityId}`, query.include ? { params: { include: query.include } } : {});
}

// ─── Client-side API functions (use apiRequestFromClient — uses withCredentials axios) ─

export async function listActivitiesFromClient(
  clubId: number,
  query: ActivityListQuery = {},
): Promise<unknown> {
  return apiRequestFromClient(`/clubs/${clubId}/activities`, { params: listParams(query) });
}

/** Everyone the roll lists (every participating section). Needs `attendance:manage`. */
export async function getAttendanceRoster(activityId: number): Promise<unknown> {
  return apiRequestFromClient(`/activities/${activityId}/attendance-roster`);
}

export async function createActivity(
  clubId: number,
  data: CreateActivityPayload,
): Promise<unknown> {
  return apiRequestFromClient(`/clubs/${clubId}/activities`, {
    method: "POST",
    body: data,
  });
}

export async function updateActivity(
  activityId: number,
  data: UpdateActivityPayload,
): Promise<unknown> {
  return apiRequestFromClient(`/activities/${activityId}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deleteActivity(activityId: number): Promise<unknown> {
  return apiRequestFromClient(`/activities/${activityId}`, {
    method: "DELETE",
  });
}

export async function previewActivitySeries(
  clubId: number,
  data: CreateActivitySeriesPayload,
): Promise<ActivitySeriesPreview> {
  const payload = await apiRequestFromClient<unknown>(
    `/clubs/${clubId}/activity-series/preview`,
    { method: "POST", body: data },
  );
  return unwrapApiObject<ActivitySeriesPreview>(payload);
}

export async function createActivitySeries(
  clubId: number,
  data: CreateActivitySeriesPayload,
): Promise<{ created_count: number; activity_ids?: number[] }> {
  const payload = await apiRequestFromClient<unknown>(
    `/clubs/${clubId}/activity-series`,
    { method: "POST", body: data },
  );
  return unwrapApiObject(payload);
}

export async function getActivitySeries(
  seriesId: number,
): Promise<ActivitySeriesSummary> {
  const payload = await apiRequestFromClient<unknown>(
    `/activity-series/${seriesId}`,
  );
  return unwrapApiObject<ActivitySeriesSummary>(payload);
}

export async function cancelFutureActivitySeries(
  seriesId: number,
): Promise<{ canceled_count: number }> {
  const payload = await apiRequestFromClient<unknown>(
    `/activity-series/${seriesId}/cancel-future`,
    { method: "POST", body: {} },
  );
  return unwrapApiObject(payload);
}

export async function extendActivitySeries(
  seriesId: number,
  until: string,
): Promise<{ created_count: number; activity_ids: number[] }> {
  const payload = await apiRequestFromClient<unknown>(
    `/activity-series/${seriesId}/extend`,
    { method: "POST", body: { until } },
  );
  return unwrapApiObject(payload);
}

export async function getCurrentEcclesiasticalYearFromClient(): Promise<{
  year_id: number;
  start_date?: string;
  end_date?: string;
}> {
  const payload = await apiRequestFromClient<unknown>(
    "/catalogs/ecclesiastical-years/current",
  );
  const year = unwrapApiObject<{
    year_id?: number;
    ecclesiastical_year_id?: number;
    start_date?: string | Date;
    end_date?: string | Date;
  }>(payload);
  return {
    year_id: Number(year.year_id ?? year.ecclesiastical_year_id ?? 0),
    start_date: toDateOnly(year.start_date),
    end_date: toDateOnly(year.end_date),
  };
}

export async function registerAttendance(
  activityId: number,
  data: RegisterAttendancePayload,
): Promise<unknown> {
  return apiRequestFromClient(`/activities/${activityId}/attendance`, {
    method: "POST",
    body: data,
  });
}
