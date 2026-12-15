import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

/*
 * Recursos V2 (contract §3.6). Every response shape the panel reads lives
 * here, so reconciling with the backend is one file. Resource ids are UUIDs.
 */

// ─── Shared shapes ───────────────────────────────────────────────────────────

export type ResourceType = "document" | "audio" | "image" | "video_link" | "text";
export type ScopeLevel = "system" | "division" | "union" | "local_field";
export type ResourceSort = "recent" | "name" | "size";

export const RESOURCE_TYPES: readonly ResourceType[] = ["document", "audio", "image", "video_link", "text"];
/** Broadest to narrowest. */
export const SCOPE_LEVELS: readonly ScopeLevel[] = ["system", "division", "union", "local_field"];
export const RESOURCE_SORTS: readonly ResourceSort[] = ["recent", "name", "size"];

export type ResourcePerson = { user_id: string; name: string };

export type ResourceCategoryRef = { resource_category_id: number; name: string; active?: boolean };
export type ClubTypeRef = { club_type_id: number; name: string };

/** One row of `GET /resources` (panel). */
export type ResourceItem = {
  resource_id: string;
  title: string;
  description: string | null;
  resource_type: ResourceType;
  resource_category_id: number | null;
  resource_categories?: ResourceCategoryRef | null;
  club_type_id: number | null;
  club_types?: ClubTypeRef | null;
  scope_level: ScopeLevel;
  scope_id: number | null;
  /** Division / union / local field name; `null` for `system`. */
  scope_name: string | null;
  file_name?: string | null;
  file_size?: number | null;
  file_mime_type?: string | null;
  external_url?: string | null;
  content?: string | null;
  active: boolean;
  created_at: string;
  modified_at?: string | null;
  uploaded_by_user: ResourcePerson | null;
  can_edit: boolean;
  can_delete: boolean;
};

/** One row of `GET /resources/trash` (§3.6, §9.8–9.9). */
export type ResourceTrashItem = ResourceItem & {
  deleted_at: string | null;
  deleted_by_user: ResourcePerson | null;
  /** Only at the viewer's exact anchor; rows below it are read-only. */
  can_restore: boolean;
};

export type ResourcePageMeta = { page: number; limit: number; total: number; totalPages: number };
export type ResourcePage<T> = { items: T[]; meta: ResourcePageMeta };

// ─── GET /resources, /resources/trash, /resources/summary ────────────────────

export type ResourceListQuery = {
  search?: string;
  resource_type?: ResourceType;
  resource_category_id?: number;
  scope_level?: ScopeLevel;
  club_type_id?: number;
  /** «Todos los clubes»: only resources with no club type. */
  no_club_type?: boolean;
  sort?: ResourceSort;
  page?: number;
  limit?: number;
};

type Params = Record<string, string | number | boolean | undefined>;

/** Query string of the list, trash and summary. Sends `search` only, never `q` (F4). */
export function buildResourceListParams(query: ResourceListQuery): Params {
  const params: Params = {};
  const search = query.search?.trim();
  if (search) params.search = search;
  if (query.resource_type) params.resource_type = query.resource_type;
  if (query.resource_category_id && query.resource_category_id > 0) {
    params.resource_category_id = Math.floor(query.resource_category_id);
  }
  if (query.scope_level) params.scope_level = query.scope_level;
  if (query.no_club_type) params.no_club_type = true;
  else if (query.club_type_id && query.club_type_id > 0) params.club_type_id = Math.floor(query.club_type_id);
  if (query.sort && query.sort !== "recent") params.sort = query.sort;
  if (query.page && query.page > 0) params.page = Math.floor(query.page);
  if (query.limit && query.limit > 0) params.limit = Math.min(100, Math.floor(query.limit));
  return params;
}

function toRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function positive(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * A paged list in any of the controller's envelopes: `{ data: T[], meta }`,
 * `{ data: { data|items: T[], meta } }`, `{ items, meta }` or a bare array.
 */
export function toResourcePage<T>(payload: unknown, fallback: { page: number; limit: number }): ResourcePage<T> {
  const root = toRecord(payload);
  const nested = toRecord(root?.data);
  let items: unknown[] = [];
  if (Array.isArray(payload)) items = payload;
  else if (Array.isArray(root?.data)) items = root.data as unknown[];
  else if (Array.isArray(nested?.data)) items = nested.data as unknown[];
  else if (Array.isArray(nested?.items)) items = nested.items as unknown[];
  else if (Array.isArray(root?.items)) items = root.items as unknown[];

  const meta = toRecord(nested?.meta) ?? toRecord(root?.meta) ?? nested ?? root;
  const page = positive(meta?.page) ?? fallback.page;
  const limit = positive(meta?.limit) ?? fallback.limit;
  const total = positive(meta?.total) ?? (meta?.total === 0 ? 0 : (fallback.page - 1) * fallback.limit + items.length);
  const totalPages = positive(meta?.totalPages) ?? positive(meta?.total_pages) ?? Math.max(1, Math.ceil(total / limit));
  return { items: items as T[], meta: { page, limit, total, totalPages } };
}

export async function listResources(query: ResourceListQuery = {}): Promise<ResourcePage<ResourceItem>> {
  const payload = await apiRequest<unknown>("/resources", { params: buildResourceListParams(query) });
  return toResourcePage<ResourceItem>(payload, { page: query.page ?? 1, limit: query.limit ?? 20 });
}

export async function listResourceTrash(query: ResourceListQuery = {}): Promise<ResourcePage<ResourceTrashItem>> {
  const payload = await apiRequest<unknown>("/resources/trash", { params: buildResourceListParams(query) });
  return toResourcePage<ResourceTrashItem>(payload, { page: query.page ?? 1, limit: query.limit ?? 20 });
}

export type ResourcesSummary = {
  published: number;
  published_by_my_territory: number;
  new_30d: number;
  by_type: Record<ResourceType, number>;
  /** `null` without `resources:delete`. */
  deleted: number | null;
};

/** Same filters as the list except `resource_type` (the type chips count with them). */
export async function getResourcesSummary(query: ResourceListQuery = {}): Promise<ResourcesSummary> {
  const params = buildResourceListParams({ ...query, resource_type: undefined, sort: undefined, page: undefined, limit: undefined });
  return unwrapApiData(await apiRequest<unknown>("/resources/summary", { params }));
}

// ─── GET /resources/:id/overview ─────────────────────────────────────────────

export type ResourceReach = {
  clubs: number;
  people: number;
  by_club_type: Array<{ club_type_id: number; name: string; clubs: number; people: number }>;
};

export type ResourceMemberView = {
  scope_name: string | null;
  others: number;
  /** ≤5, same category first. */
  sample: Array<{ resource_id: string; title: string; resource_type: ResourceType }>;
};

export type ResourceOverview = ResourceItem & {
  signed_url: string | null;
  reach: ResourceReach | null;
  member_view: ResourceMemberView | null;
  deleted_at: string | null;
  deleted_by_user: ResourcePerson | null;
  can_restore?: boolean;
};

/** The overview may come flat or as `{ resource, signed_url, reach, … }`. */
export function toResourceOverview(payload: unknown): ResourceOverview {
  const data = toRecord(unwrapApiData(payload)) ?? {};
  const resource = toRecord(data.resource);
  const merged = resource ? { ...resource, ...data, resource: undefined } : data;
  return {
    signed_url: null,
    reach: null,
    member_view: null,
    deleted_at: null,
    deleted_by_user: null,
    ...(merged as Partial<ResourceOverview>),
  } as ResourceOverview;
}

export async function getResourceOverview(id: string): Promise<ResourceOverview> {
  return toResourceOverview(await apiRequest<unknown>(`/resources/${encodeURIComponent(id)}/overview`));
}

export async function getResourceSignedUrl(id: string): Promise<string | null> {
  const data = toRecord(unwrapApiData(await apiRequest<unknown>(`/resources/${encodeURIComponent(id)}/signed-url`)));
  const url = data?.signed_url ?? data?.url;
  return typeof url === "string" && url ? url : null;
}

// ─── GET /resources/publish-targets ──────────────────────────────────────────

export type PublishTarget = {
  level: ScopeLevel;
  nodes: Array<{ id: number | null; name: string; context: string | null }>;
};

export async function getPublishTargets(): Promise<PublishTarget[]> {
  const data = unwrapApiData<unknown>(await apiRequest<unknown>("/resources/publish-targets"));
  return Array.isArray(data) ? (data as PublishTarget[]) : [];
}

// ─── Writes ──────────────────────────────────────────────────────────────────

/** Multipart create (the backend uploads the file to R2). */
export async function createResource(body: FormData): Promise<ResourceItem> {
  return unwrapApiData(await apiRequest<unknown>("/resources", { method: "POST", body }));
}

/**
 * Editable fields (contract §3.6): type, scope and `active` are not editable.
 * `null` clears the category or the club type; `undefined` keeps it.
 */
export type ResourceUpdate = {
  title?: string;
  description?: string;
  external_url?: string;
  content?: string;
  resource_category_id?: number | null;
  club_type_id?: number | null;
};

/** JSON for data, multipart with `file` to replace the file (same type). */
export async function updateResource(id: string, body: ResourceUpdate | FormData): Promise<ResourceItem> {
  return unwrapApiData(await apiRequest<unknown>(`/resources/${encodeURIComponent(id)}`, { method: "PATCH", body }));
}

export async function deleteResource(id: string): Promise<void> {
  await apiRequest(`/resources/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function restoreResource(id: string): Promise<ResourceItem> {
  return unwrapApiData(
    await apiRequest<unknown>(`/resources/${encodeURIComponent(id)}/restore`, { method: "POST" }),
  );
}

// ─── Categories ──────────────────────────────────────────────────────────────

export type ResourceCategory = {
  resource_category_id: number;
  name: string;
  description: string | null;
  active: boolean;
  /** Active resources; only with `with_counts=true`. */
  resource_count?: number;
};

export type ResourceCategoryPayload = { name?: string; description?: string; active?: boolean };

export async function listResourceCategories(
  query: { includeInactive?: boolean; with_counts?: boolean } = {},
): Promise<ResourceCategory[]> {
  const params: Params = {};
  if (query.includeInactive) params.includeInactive = true;
  if (query.with_counts) params.with_counts = true;
  const data = unwrapApiData<unknown>(await apiRequest<unknown>("/resource-categories", { params }));
  const items = Array.isArray(data) ? data : (toRecord(data)?.items as unknown[] | undefined) ?? [];
  return (items as ResourceCategory[]).map((item) => ({
    ...item,
    description: item.description ?? null,
    active: item.active !== false,
  }));
}

export async function createResourceCategory(payload: ResourceCategoryPayload): Promise<ResourceCategory> {
  return unwrapApiData(await apiRequest<unknown>("/resource-categories", { method: "POST", body: payload }));
}

export async function updateResourceCategory(id: number, payload: ResourceCategoryPayload): Promise<ResourceCategory> {
  return unwrapApiData(await apiRequest<unknown>(`/resource-categories/${id}`, { method: "PATCH", body: payload }));
}

/** Hard delete; 400 `RESOURCE_CATEGORY_IN_USE` while it has active resources. */
export async function deleteResourceCategory(id: number): Promise<void> {
  await apiRequest(`/resource-categories/${id}`, { method: "DELETE" });
}
