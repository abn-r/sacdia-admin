import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

export type ContinuationSuggestedClass = {
  status: "pending" | "blocked" | "resolved" | "complete";
  class_id?: number;
  code?: string;
};

/** Where the candidate comes from; `not_enrolled` is the list's «Por inscribir». */
export type ContinuationSource = "not_enrolled" | "historical" | "type_jump";

export type ContinuationListItem = {
  user_id: string;
  name: string;
  base_section_id: number;
  ecclesiastical_year_id: number;
  annual_status: "not_enrolled";
  /** Absent on an older API. */
  source?: ContinuationSource;
  current_role: string | null;
  eligibility: "eligible" | "blocked";
  blocked_reason: string | null;
  suggested_class: ContinuationSuggestedClass;
};

export type ContinuationUserResult = {
  user_id: string;
  outcome: "enrolled" | "path_complete" | "already_enrolled" | "blocked" | "failed";
  club_section_id: number;
  ecclesiastical_year_id: number;
  enrollment_id: number | null;
  error_code: string | null;
};

type Envelope<T> = {
  status?: string;
  data?: T;
};

function unwrapData<T>(payload: unknown): T {
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as Envelope<T>).data as T;
  }
  return payload as T;
}

export function unwrapContinuationItems(payload: unknown): ContinuationListItem[] {
  const inner = unwrapData<unknown>(payload);
  if (Array.isArray(inner)) {
    return inner as ContinuationListItem[];
  }
  if (inner && typeof inner === "object" && "data" in inner) {
    const rows = (inner as { data?: unknown }).data;
    return Array.isArray(rows) ? (rows as ContinuationListItem[]) : [];
  }
  return [];
}

export type ContinuationsPage = {
  items: ContinuationListItem[];
  total: number;
  /** Candidates with `source === "not_enrolled"`; the total when an item has no `source`. */
  toEnroll: number;
};

export function countToEnroll(items: ContinuationListItem[], total: number): number {
  if (items.some((item) => item.source == null)) return total;
  return items.filter((item) => item.source === "not_enrolled").length;
}

/** `meta.total` of the paginated payload; null when the API sent none. */
export function unwrapContinuationTotal(payload: unknown): number | null {
  const inner = unwrapData<unknown>(payload);
  if (inner && typeof inner === "object" && "meta" in inner) {
    const total = (inner as { meta?: { total?: unknown } }).meta?.total;
    return typeof total === "number" && Number.isFinite(total) ? total : null;
  }
  return null;
}

export async function listAnnualContinuations(
  sectionId: number,
  params?: { page?: number; limit?: number; search?: string },
): Promise<ContinuationListItem[]> {
  const payload = await apiRequest<unknown>(
    `/club-sections/${sectionId}/annual-continuations`,
    { params },
  );
  return unwrapContinuationItems(payload);
}

export async function listAnnualContinuationsFromClient(
  sectionId: number,
  params?: { page?: number; limit?: number; search?: string },
): Promise<ContinuationListItem[]> {
  const payload = await apiRequestFromClient<unknown>(
    `/club-sections/${sectionId}/annual-continuations`,
    { params },
  );
  return unwrapContinuationItems(payload);
}

export const CONTINUATIONS_PAGE_SIZE = 100;
const CONTINUATIONS_MAX_PAGES = 50;

/**
 * Every candidate of the section, not only the first page: the API caps a page at
 * 100 and `meta.total` is the real count. Without a `meta` the loaded rows are the total.
 */
export async function listAllAnnualContinuationsFromClient(
  sectionId: number,
): Promise<ContinuationsPage> {
  const items: ContinuationListItem[] = [];
  let total: number | null = null;
  for (let page = 1; page <= CONTINUATIONS_MAX_PAGES; page += 1) {
    const payload = await apiRequestFromClient<unknown>(
      `/club-sections/${sectionId}/annual-continuations`,
      { params: { page, limit: CONTINUATIONS_PAGE_SIZE } },
    );
    const rows = unwrapContinuationItems(payload);
    total = unwrapContinuationTotal(payload);
    items.push(...rows);
    if (rows.length < CONTINUATIONS_PAGE_SIZE || total == null || items.length >= total) break;
  }
  const all = Math.max(total ?? items.length, items.length);
  return { items, total: all, toEnroll: countToEnroll(items, all) };
}

export async function submitAnnualContinuationsFromClient(
  sectionId: number,
  userIds: string[],
): Promise<ContinuationUserResult[]> {
  const payload = await apiRequestFromClient<unknown>(
    `/club-sections/${sectionId}/annual-continuations`,
    {
      method: "POST",
      body: { user_ids: userIds },
    },
  );
  const inner = unwrapData<{ results?: ContinuationUserResult[] }>(payload);
  return Array.isArray(inner?.results) ? inner.results : [];
}
