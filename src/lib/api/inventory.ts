import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

// ─── Types ────────────────────────────────────────────────────────────────────

export type InventoryAction = "CREATE" | "UPDATE" | "DELETE";

export type InventoryHistoryEntry = {
  history_id: number;
  action: InventoryAction;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  performed_by: {
    user_id?: string;
    name: string | null;
    paternal_last_name: string | null;
    avatar_url?: string | null;
  } | null;
  created_at: string;
};

export type InstanceType = "adv" | "pathf" | "mg";

export const INSTANCE_TYPE_LABELS: Record<InstanceType, string> = {
  adv: "Aventureros",
  pathf: "Conquistadores",
  mg: "Guías Mayores",
};

export type InventoryCategory = {
  inventory_category_id: number;
  name: string;
  description?: string | null;
};

export const INVENTORY_CONDITIONS = ["bueno", "regular", "malo"] as const;

export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];

export const DEFAULT_INVENTORY_CONDITION: InventoryCondition = "bueno";

export type InventoryItem = {
  inventory_id: number;
  name: string;
  description?: string | null;
  inventory_category_id: number;
  inventory_category?: InventoryCategory | null;
  club_id: number;
  amount: number;
  active: boolean;
  condition?: InventoryCondition;
  serial_number?: string | null;
  purchase_date?: string | null;
  estimated_value?: number | null;
  location?: string | null;
  assigned_to?: string | null;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

/** Optional extended fields shared by the create and update payloads. */
type InventoryExtendedFields<Clearable extends null = never> = {
  condition?: InventoryCondition;
  serial_number?: string | Clearable;
  /** Calendar date, `YYYY-MM-DD`. */
  purchase_date?: string | Clearable;
  /** Money, >= 0, 2 decimals. */
  estimated_value?: number | Clearable;
  location?: string | Clearable;
  assigned_to?: string | Clearable;
  notes?: string | Clearable;
};

export type CreateInventoryPayload = InventoryExtendedFields & {
  name: string;
  description?: string;
  inventory_category_id: number;
  amount: number;
  instanceType: InstanceType;
};

/** On update, a cleared extended field is sent as `null`. */
export type UpdateInventoryPayload = InventoryExtendedFields<null> & {
  name?: string;
  description?: string;
  inventory_category_id?: number;
  amount?: number;
};

// ─── Territorial reads (I1, I2) ───────────────────────────────────────────────

export type InventoryLocalFieldRef = { local_field_id: number; name: string };

export type InventoryClubSectionRef = {
  club_section_id: number;
  club_type_id: number;
  club_type_name: string;
};

/** One club of `GET /inventory/summary` (I1). `regular` and `bad` count items, not pieces. */
export type InventorySummaryClub = {
  club_id: number;
  name: string;
  local_field: InventoryLocalFieldRef;
  sections: InventoryClubSectionRef[];
  items: number;
  pieces: number;
  regular: number;
  bad: number;
  /** Decimal string, Σ value per piece × amount. */
  value_estimated: string;
  last_change_at: string | null;
  /** At least one item in Malo or three in Regular. */
  attention: boolean;
};

export type InventorySummary = {
  viewer: { multi_field: boolean; can_create: boolean; can_delete: boolean };
  totals: { clubs: number; attention_clubs: number; bad_items: number };
  clubs: InventorySummaryClub[];
};

export type InventoryEvidence = {
  evidence_id: number | string;
  /** Signed URL. */
  url: string;
  file_name?: string | null;
};

/** Item of `GET /inventory/clubs/:clubId/overview` (I2). */
export type InventoryOverviewItem = {
  inventory_id: number;
  name: string;
  description: string | null;
  inventory_category_id: number;
  category: { category_id: number; name: string } | null;
  amount: number;
  club_section_id: number;
  condition: InventoryCondition;
  serial_number: string | null;
  /** `YYYY-MM-DD`. */
  purchase_date: string | null;
  /** Value of one piece. */
  estimated_value: number | null;
  location: string | null;
  assigned_to: string | null;
  notes: string | null;
  active: boolean;
  created_at: string | null;
  updated_at: string | null;
  evidences?: InventoryEvidence[];
  last_change_at: string | null;
};

export type InventoryOverviewSection = InventoryClubSectionRef & {
  counts: { items: number; regular: number; bad: number };
  items: InventoryOverviewItem[];
};

export type InventoryClubOverview = {
  club: { club_id: number; name: string; local_field: InventoryLocalFieldRef };
  summary: {
    sections: number;
    items: number;
    pieces: number;
    regular: number;
    bad: number;
    value_estimated: string;
    last_change_at: string | null;
  };
  sections: InventoryOverviewSection[];
  viewer: { can_create: boolean; can_update: boolean; can_delete: boolean };
};

type Envelope<T> = { status?: string; data: T };

function unwrap<T>(payload: Envelope<T> | T): T {
  if (payload && typeof payload === "object" && "data" in (payload as object)) {
    return (payload as Envelope<T>).data;
  }
  return payload as T;
}

export type InventoryListQuery = {
  instanceType: InstanceType;
  category?: number;
};

// ─── Server-side API functions ────────────────────────────────────────────────

export async function listInventoryCategories(): Promise<unknown> {
  return apiRequest("/inventory/catalogs/inventory-categories");
}

export async function listClubInventory(
  clubId: number,
  query: InventoryListQuery,
): Promise<unknown> {
  const params: Record<string, string | number> = {
    instanceType: query.instanceType,
  };
  if (query.category) params.category = query.category;

  return apiRequest(`/inventory/clubs/${clubId}/inventory`, { params });
}

/** I1: the clubs of the actor's territory with their inventory figures. */
export async function getInventorySummary(
  query: { localFieldId?: number } = {},
): Promise<InventorySummary> {
  const params: Record<string, number> = {};
  if (query.localFieldId !== undefined) params.local_field_id = query.localFieldId;
  return unwrap(await apiRequest<Envelope<InventorySummary>>("/inventory/summary", { params }));
}

/** I2: one club's inventory grouped by section, with what the actor may do. */
export async function getInventoryClubOverview(clubId: number): Promise<InventoryClubOverview> {
  return unwrap(
    await apiRequest<Envelope<InventoryClubOverview>>(`/inventory/clubs/${clubId}/overview`),
  );
}

// ─── Client-side API functions ────────────────────────────────────────────────

export async function createInventoryItem(
  clubId: number,
  data: CreateInventoryPayload,
): Promise<unknown> {
  return apiRequestFromClient(`/inventory/clubs/${clubId}/inventory`, {
    method: "POST",
    body: data,
  });
}

export async function updateInventoryItem(
  inventoryId: number,
  data: UpdateInventoryPayload,
): Promise<unknown> {
  return apiRequestFromClient(`/inventory/inventory/${inventoryId}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deleteInventoryItem(inventoryId: number): Promise<unknown> {
  return apiRequestFromClient(`/inventory/inventory/${inventoryId}`, {
    method: "DELETE",
  });
}

/** History of one item, newest first (`GET /inventory/inventory/:id/history`). */
export async function getInventoryHistory(
  inventoryId: number,
): Promise<InventoryHistoryEntry[]> {
  const payload = await apiRequestFromClient<Envelope<InventoryHistoryEntry[]> | InventoryHistoryEntry[]>(
    `/inventory/inventory/${inventoryId}/history`,
  );
  const data = unwrap(payload);
  return Array.isArray(data) ? data : [];
}
