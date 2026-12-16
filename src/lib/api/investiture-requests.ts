import { apiRequest, apiRequestFromClient } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

export type InvestiturePersonStatus =
  | "PENDING"
  | "INVESTED"
  | "REJECTED_BY_PERSON"
  | "REJECTED_BY_SYSTEM"
  | "REMOVED"
  | "CLOSED_YEAR";

export type InvestitureRequestPerson = {
  person_id: string;
  user_id: string;
  user_name: string | null;
  class_id: number;
  class_name: string | null;
  section_name: string | null;
  enrollment_id: number;
  investiture_date: string;
  status: InvestiturePersonStatus;
  /**
   * Whether the viewer can decide this person now (pending, window open, viewer
   * authorizes the section). Older responses meant only `status === "PENDING"`.
   */
  can_authorize: boolean;
  /** Same meaning as `can_authorize` under the rule above; wins when present. */
  can_decide?: boolean;
  authorization_comment: string | null;
  rejection_reason: string | null;
  system_reason: string | null;
  resolution_code: string | null;
  resolved_by_id: string | null;
  resolved_by_name: string | null;
  /** `system` when the platform resolved the person ("Ya no cumple", year close). */
  resolved_by_kind?: "person" | "system" | null;
  /** When the person left PENDING (ISO instant). */
  resolved_at?: string | null;
  date_changed_by_id: string | null;
  date_changed_at: string | null;
};

export type InvestitureWindowState = "open" | "not_started" | "closed";

/** Decision window of the section's Field for the year. */
export type InvestitureRequestWindow = {
  start_date: string | null;
  end_date: string | null;
  state: InvestitureWindowState;
  configured?: boolean;
  local_field_id?: number | null;
};

export type InvestitureClubRole = "director" | "secretary" | "secretary-treasurer";

export type InvestitureRequestAuthors = {
  user_id: string;
  name: string | null;
  club_role?: InvestitureClubRole | null;
};

export type InvestitureRequestAuthorizers = {
  /** The Field always authorizes in its own Field. */
  field: boolean;
  pastors: Array<{ user_id: string; name: string | null }>;
};

/** Who can decide a request, from the angle of the person looking at it. */
export function canDecidePerson(person: InvestitureRequestPerson): boolean {
  return person.status === "PENDING" && (person.can_decide ?? person.can_authorize);
}

export type InvestitureRequest = {
  request_id: string;
  club_section_id: number;
  ecclesiastical_year_id: number;
  club_id?: number | null;
  club_name?: string | null;
  section_name?: string | null;
  district_name?: string | null;
  pending_count?: number;
  earliest_investiture_date?: string | null;
  created_at?: string;
  /** Only the authorizer list carries the resolved totals. */
  invested_count?: number;
  rejected_count?: number;
  created_by?: InvestitureRequestAuthors | null;
  district_id?: number | null;
  local_field_id?: number | null;
  local_field_name?: string | null;
  authorizers?: InvestitureRequestAuthorizers;
  window?: InvestitureRequestWindow | null;
  /** Latest `resolved_at` among the people (ISO instant). */
  last_resolved_at?: string | null;
  people: InvestitureRequestPerson[];
};

export type InvestitureResolutionInput = {
  invest?: Array<{ person_id: string; comment?: string }>;
  reject?: Array<{ person_id: string; reason: string }>;
};

export type InvestitureResolution = {
  request_id: string;
  invested: InvestitureRequestPerson[];
  rejected_by_person: InvestitureRequestPerson[];
  rejected_by_system: InvestitureRequestPerson[];
  retired: InvestitureRequestPerson[];
  blocked: Array<{ person_id: string; code: string }>;
  already_resolved: Array<{ person_id: string; status: InvestiturePersonStatus }>;
};

export async function listInvestitureRequestsForAuthorizer(
  ecclesiasticalYearId: number,
  options: { includeResolved?: boolean; localFieldId?: number | null } = {},
): Promise<InvestitureRequest[]> {
  const raw = await apiRequest<unknown>("/investiture-requests", {
    params: listParams(ecclesiasticalYearId, options),
  });
  return unwrapApiData<InvestitureRequest[]>(raw);
}

/** Same list read from the browser (the detail page rebuilds its order with it). */
export async function listInvestitureRequestsFromClient(
  ecclesiasticalYearId: number,
  options: { includeResolved?: boolean; localFieldId?: number | null } = {},
): Promise<InvestitureRequest[]> {
  const raw = await apiRequestFromClient<unknown>("/investiture-requests", {
    params: listParams(ecclesiasticalYearId, options),
  });
  return unwrapApiData<InvestitureRequest[]>(raw);
}

function listParams(
  ecclesiasticalYearId: number,
  options: { includeResolved?: boolean; localFieldId?: number | null },
) {
  return {
    ecclesiastical_year_id: ecclesiasticalYearId,
    ...(options.includeResolved ? { include_resolved: true } : {}),
    ...(options.localFieldId ? { local_field_id: options.localFieldId } : {}),
  };
}

export async function getInvestitureRequest(requestId: string): Promise<InvestitureRequest> {
  const raw = await apiRequest<unknown>(`/investiture-requests/${encodeURIComponent(requestId)}`);
  return unwrapApiData<InvestitureRequest>(raw);
}

export async function resolveInvestitureRequest(
  requestId: string,
  input: InvestitureResolutionInput,
): Promise<InvestitureResolution> {
  const raw = await apiRequestFromClient<unknown>(
    `/investiture-requests/${encodeURIComponent(requestId)}/resolutions`,
    { method: "POST", body: input },
  );
  return unwrapApiData<InvestitureResolution>(raw);
}
