import { apiRequest, apiRequestFromClient } from "@/lib/api/client";
import type {
  Paginated,
  OrdenSummary,
  Orden,
  Comprobante,
  MaterialProduct,
  MaterialConfig,
  MaterialCategoryAdmin,
  MaterialOrderCounts,
  MaterialTodoStep,
  OrdenSummaryV2,
  OrdenV2,
  ComprobanteV2,
} from "@/lib/types/materials";
import { extractComprobantes } from "@/lib/materials/comprobantes";
import type {
  MaterialCategoryAdminV2,
  MaterialCollectionItem,
  MaterialInventoryList,
  MaterialInventoryProduct,
  MaterialStockMode,
} from "@/lib/types/materials";
import type { MaterialEstado } from "@/lib/types/materials";

// ─── Categories (admin CRUD) ─────────────────────────────────────────────────

export type CreateCategoryDto = {
  slug: string;
  label: string;
  icon?: string | null;
  sort_order?: number;
  active?: boolean;
};

export type UpdateCategoryDto = Partial<{
  label: string;
  icon: string | null;
  sort_order: number;
  active: boolean;
}>;

export async function listCategoriesAdmin(): Promise<MaterialCategoryAdmin[]> {
  return apiRequest<MaterialCategoryAdmin[]>("/materials/categories");
}

export async function createCategory(
  dto: CreateCategoryDto,
): Promise<MaterialCategoryAdmin> {
  return apiRequestFromClient<MaterialCategoryAdmin>("/materials/categories", {
    method: "POST",
    body: dto,
  });
}

export async function updateCategory(
  id: string,
  dto: UpdateCategoryDto,
): Promise<MaterialCategoryAdmin> {
  return apiRequestFromClient<MaterialCategoryAdmin>(
    `/materials/categories/${id}`,
    { method: "PATCH", body: dto },
  );
}

export async function deleteCategory(
  id: string,
): Promise<{ id: string; active: false }> {
  return apiRequestFromClient<{ id: string; active: false }>(
    `/materials/categories/${id}`,
    { method: "DELETE" },
  );
}

// ─── Query shapes ─────────────────────────────────────────────────────────────

// All list queries accept an optional local_field_id override. LF-scoped
// callers can omit it (server forces their scope); unscoped admins may pass
// one to filter, or omit it for a merged-across-LF view.

export type ListOrdersQuery = {
  estado?: MaterialEstado | "all";
  club_section_id?: number;
  q?: string;
  page?: number;
  pageSize?: number;
  local_field_id?: number;
  // Materiales V2 (O1): work queues of the panel.
  queue?: "todo" | "waiting" | "refunds" | "closed";
  step?: MaterialTodoStep;
  closed?: "entregada" | "cancelada";
  club_id?: number;
  entrega?: "recoger" | "envio";
  sort?: "step_since" | "-step_since" | "-created_at";
};

export type ListInventoryQuery = {
  cat?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  local_field_id?: number;
};

export type ListCatalogQuery = {
  cat?: string;
  programa?: number;
  q?: string;
  page?: number;
  pageSize?: number;
  local_field_id?: number;
};

// ─── DTO shapes for mutations ─────────────────────────────────────────────────

export type CreateProductDto = {
  sku: string;
  title: string;
  material_category_id: string;
  club_type_id: number;
  price_centavos: number;
  description?: string;
  stock?: number;
  active?: boolean;
};

export type UpdateProductDto = Partial<{
  title: string;
  description: string;
  price_centavos: number;
  stock: number;
  active: boolean;
}>;

export type PatchOrderLinePayload = {
  disponibilidad: "disponible" | "parcial" | "agotado";
  qty_disponible?: number;
};

// ─── Orders — server-side reads ──────────────────────────────────────────────

export async function listOrders(
  query: ListOrdersQuery = {},
): Promise<Paginated<OrdenSummary>> {
  const params: Record<string, string | number | boolean | undefined> = {};
  if (query.estado && query.estado !== "all") params.estado = query.estado;
  if (query.club_section_id != null) params.club_section_id = query.club_section_id;
  if (query.q) params.q = query.q;
  if (query.page) params.page = query.page;
  if (query.pageSize) params.pageSize = query.pageSize;
  if (query.local_field_id != null) params.local_field_id = query.local_field_id;
  if (query.queue) params.queue = query.queue;
  if (query.step) params.step = query.step;
  if (query.closed) params.closed = query.closed;
  if (query.club_id != null) params.club_id = query.club_id;
  if (query.entrega) params.entrega = query.entrega;
  if (query.sort) params.sort = query.sort;

  return apiRequest<Paginated<OrdenSummary>>("/materials/orders", { params });
}

// ─── Orders V2 (queues, counts, full order page) ─────────────────────────────

/** O1 with the V2 row shape. Works on the server and in the browser. */
export async function listOrdersV2(
  query: ListOrdersQuery = {},
): Promise<Paginated<OrdenSummaryV2>> {
  return listOrders(query) as Promise<Paginated<OrdenSummaryV2>>;
}

/** O2: who the viewer is (operate / supervise) and the queue counters. */
export async function getOrderCounts(
  options: { localFieldId?: number } = {},
): Promise<MaterialOrderCounts> {
  const params: Record<string, string | number | undefined> = {};
  if (options.localFieldId != null) params.local_field_id = options.localFieldId;
  return apiRequest<MaterialOrderCounts>("/materials/orders/counts", { params });
}

/** O3 by UUID. Works on the server and in the browser (refetch after a mutation). */
export async function getOrderV2(orderId: string): Promise<OrdenV2> {
  return apiRequest<OrdenV2>(`/materials/orders/${encodeURIComponent(orderId)}`);
}

/** O10 with the uploader / validator names. */
export async function listReceiptsV2(orderId: string): Promise<ComprobanteV2[]> {
  const payload = await apiRequest<ComprobanteV2[] | { data?: ComprobanteV2[] }>(
    `/materials/receipts/${encodeURIComponent(orderId)}`,
  );
  return extractComprobantes(payload) as ComprobanteV2[];
}

export type BulkOrderLinePayload = PatchOrderLinePayload & { line_id: string };

/** O5: «Marcar N disponibles» in one call. Answers a reduced order. */
export async function patchOrderLines(
  orderId: string,
  lines: BulkOrderLinePayload[],
): Promise<Orden> {
  return apiRequestFromClient<Orden>(`/materials/orders/${orderId}/lines`, {
    method: "PATCH",
    body: { lines },
  });
}

/** O9: the refund was done outside the system (records date and who). */
export async function markRefundDone(orderId: string): Promise<Orden> {
  return apiRequestFromClient<Orden>(`/materials/orders/${orderId}/refund-done`, {
    method: "POST",
    body: {},
  });
}

export async function getOrder(folioOrId: string): Promise<Orden> {
  return apiRequest<Orden>(`/materials/orders/${folioOrId}`);
}

// ─── Orders — client-side mutations ─────────────────────────────────────────

export async function patchOrderLine(
  folioOrId: string,
  lineId: string,
  payload: PatchOrderLinePayload,
): Promise<Orden> {
  return apiRequestFromClient<Orden>(
    `/materials/orders/${folioOrId}/lines/${lineId}`,
    { method: "PATCH", body: payload },
  );
}

export async function approveOrder(folioOrId: string): Promise<Orden> {
  return apiRequestFromClient<Orden>(
    `/materials/orders/${folioOrId}/approve`,
    { method: "POST", body: {} },
  );
}

export async function cancelOrder(
  folioOrId: string,
  cancel_reason: string,
): Promise<Orden> {
  return apiRequestFromClient<Orden>(
    `/materials/orders/${folioOrId}/cancel`,
    { method: "POST", body: { cancel_reason } },
  );
}

export async function deliverOrder(folioOrId: string): Promise<Orden> {
  return apiRequestFromClient<Orden>(
    `/materials/orders/${folioOrId}/deliver`,
    { method: "POST", body: {} },
  );
}

// ─── Receipts ─────────────────────────────────────────────────────────────────

export async function listReceipts(folioOrId: string): Promise<Comprobante[]> {
  const payload = await apiRequest<Comprobante[] | { data?: Comprobante[] }>(
    `/materials/receipts/${folioOrId}`,
  );
  return extractComprobantes(payload);
}

export async function approveReceipt(
  folioOrId: string,
  comprobante_id: string,
): Promise<{ comprobante: Comprobante; order: Orden }> {
  return apiRequestFromClient<{ comprobante: Comprobante; order: Orden }>(
    `/materials/receipts/${folioOrId}/approve`,
    { method: "POST", body: { comprobante_id } },
  );
}

export async function rejectReceipt(
  folioOrId: string,
  comprobante_id: string,
  reject_reason: string,
): Promise<Comprobante> {
  return apiRequestFromClient<Comprobante>(
    `/materials/receipts/${folioOrId}/reject`,
    { method: "POST", body: { comprobante_id, reject_reason } },
  );
}

// ─── Inventory — server-side reads ──────────────────────────────────────────

export async function listInventory(
  query: ListInventoryQuery = {},
): Promise<Paginated<MaterialProduct>> {
  const params: Record<string, string | number | boolean | undefined> = {};
  if (query.cat) params.cat = query.cat;
  if (query.q) params.q = query.q;
  if (query.page) params.page = query.page;
  if (query.pageSize) params.pageSize = query.pageSize;
  if (query.local_field_id != null) params.local_field_id = query.local_field_id;

  return apiRequest<Paginated<MaterialProduct>>("/materials/inventory", { params });
}

// ─── Inventory — client-side mutations ──────────────────────────────────────

export async function createProduct(
  dto: CreateProductDto,
  options: { localFieldId?: number } = {},
): Promise<MaterialProduct> {
  const search =
    options.localFieldId != null
      ? `?local_field_id=${options.localFieldId}`
      : "";
  return apiRequestFromClient<MaterialProduct>(
    `/materials/inventory${search}`,
    { method: "POST", body: dto },
  );
}

export async function updateProduct(
  id: string,
  dto: UpdateProductDto,
): Promise<MaterialProduct> {
  return apiRequestFromClient<MaterialProduct>(`/materials/inventory/${id}`, {
    method: "PATCH",
    body: dto,
  });
}

export async function deleteProduct(id: string): Promise<{ id: string; active: false }> {
  return apiRequestFromClient<{ id: string; active: false }>(
    `/materials/inventory/${id}`,
    { method: "DELETE" },
  );
}

export async function updateVariantStock(
  productId: string,
  variantId: string,
  stock: number,
): Promise<{ option: unknown; product: MaterialProduct }> {
  return apiRequestFromClient<{ option: unknown; product: MaterialProduct }>(
    `/materials/inventory/${productId}/variants/${variantId}`,
    { method: "PATCH", body: { stock } },
  );
}

// ─── Catalog (public-ish, directors) ────────────────────────────────────────

export async function listCatalog(
  query: ListCatalogQuery = {},
): Promise<Paginated<MaterialProduct>> {
  const params: Record<string, string | number | boolean | undefined> = {};
  if (query.cat) params.cat = query.cat;
  if (query.programa != null) params.programa = query.programa;
  if (query.q) params.q = query.q;
  if (query.page) params.page = query.page;
  if (query.pageSize) params.pageSize = query.pageSize;
  if (query.local_field_id != null) params.local_field_id = query.local_field_id;

  return apiRequest<Paginated<MaterialProduct>>("/materials/catalog", { params });
}

// ─── Config ────────────────────────────────────────────────────────────────

export type UpdateConfigDto = Partial<{
  bank_name: string | null;
  account_holder: string | null;
  bank_account_clabe: string | null;
  envio_centavos_default: number;
  pickup_address: string | null;
  delivery_options: unknown[];
}>;

export async function getConfig(
  options: { localFieldId?: number } = {},
): Promise<MaterialConfig> {
  const params: Record<string, string | number | undefined> = {};
  if (options.localFieldId != null) params.local_field_id = options.localFieldId;
  return apiRequest<MaterialConfig>("/materials/config", { params });
}

/** Lists configs in the caller territory. Unscoped admins see every field. */
export async function listConfigAll(): Promise<MaterialConfig[]> {
  return apiRequest<MaterialConfig[]>("/materials/config/all");
}

export async function updateConfig(
  dto: UpdateConfigDto,
  options: { localFieldId?: number } = {},
): Promise<MaterialConfig> {
  const search =
    options.localFieldId != null
      ? `?local_field_id=${options.localFieldId}`
      : "";
  return apiRequestFromClient<MaterialConfig>(
    `/materials/config${search}`,
    { method: "PATCH", body: dto },
  );
}

export async function clearPaymentMethod(
  localFieldId: number,
): Promise<MaterialConfig> {
  return updateConfig(
    {
      bank_name: null,
      account_holder: null,
      bank_account_clabe: null,
    },
    { localFieldId },
  );
}

// ─── Materiales V2: catalog ──────────────────────────────────────────────────

export type ListInventoryV2Query = {
  local_field_id?: number;
  cat?: string;
  stock?: "agotado" | "pocas" | "disponible";
  club_type_id?: number;
  active?: "true" | "false" | "all";
  sort?: "title" | "catalog";
  q?: string;
  page?: number;
  pageSize?: number;
};

/** C1: products of the reach, their counts and what the viewer may do. */
export async function listInventoryV2(query: ListInventoryV2Query = {}): Promise<MaterialInventoryList> {
  const params: Record<string, string | number | undefined> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params[key] = value;
  }
  return apiRequest<MaterialInventoryList>("/materials/inventory", { params });
}

/** C2: one product of the reach (404 outside it). */
export async function getInventoryProduct(id: string): Promise<MaterialInventoryProduct> {
  return apiRequest<MaterialInventoryProduct>(`/materials/inventory/${encodeURIComponent(id)}`);
}

export type AdjustStockPayload = {
  mode: MaterialStockMode;
  qty: number;
  /** Required when the product has variants (422 `MATERIALS_VARIANT_REQUIRED`). */
  variant_option_id?: string;
};

/** C6: add, subtract or set the stock of a product or of one of its options. */
export async function adjustStock(productId: string, payload: AdjustStockPayload): Promise<MaterialInventoryProduct> {
  return apiRequestFromClient<MaterialInventoryProduct>(
    `/materials/inventory/${encodeURIComponent(productId)}/stock`,
    { method: "POST", body: payload },
  );
}

/** C8: shared categories with `used_by` and `can_edit` for this actor. */
export async function listCategoriesAdminV2(): Promise<MaterialCategoryAdminV2[]> {
  return apiRequest<MaterialCategoryAdminV2[]>("/materials/categories");
}

// ─── Materiales V2: «Cobro y entrega» ────────────────────────────────────────

/** K1: collection account and delivery of every field in the reach (fields without account first). */
export async function listCollection(
  options: { localFieldId?: number } = {},
): Promise<MaterialCollectionItem[]> {
  const params: Record<string, number | undefined> = {};
  if (options.localFieldId != null) params.local_field_id = options.localFieldId;
  return apiRequest<MaterialCollectionItem[]>("/materials/collection", { params });
}

export type PatchCollectionConfigDto = Partial<{
  use_own_account: boolean;
  bank_name: string | null;
  account_holder: string | null;
  bank_account_clabe: string | null;
  envio_centavos_default: number;
  pickup_address: string;
}>;

/** K2: changes the materials account or the delivery of one field. */
export async function patchCollectionConfig(
  localFieldId: number,
  dto: PatchCollectionConfigDto,
): Promise<unknown> {
  return apiRequestFromClient<unknown>(`/materials/config/${localFieldId}`, { method: "PATCH", body: dto });
}
