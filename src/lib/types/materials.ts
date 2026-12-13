// ─── Enums ────────────────────────────────────────────────────────────────────

export type MaterialEstado =
  | "en_revision"
  | "aprobada"
  | "pagada"
  | "entregada"
  | "cancelada";

export type MaterialDisponibilidad =
  | "pendiente"
  | "disponible"
  | "parcial"
  | "agotado";

export type MaterialComprobanteStatus = "pendiente" | "aprobado" | "rechazado";

export type MaterialEntrega = "recoger" | "envio";

// ─── Catalog ──────────────────────────────────────────────────────────────────

export type MaterialCategory = {
  id: string;
  slug: string;
  label: string;
  icon: string | null;
  sort_order: number;
  /** Count of active products in this category */
  count?: number;
};

export type MaterialPrograma = {
  id: number;
  label: string;
};

// ─── Products & Variants ──────────────────────────────────────────────────────

export type MaterialVariantOption = {
  id: string;
  label: string;
  stock: number;
};

export type MaterialVariant = {
  type: string;
  options: MaterialVariantOption[];
};

export type MaterialProduct = {
  id: string;
  local_field_id: number;
  sku: string;
  title: string;
  description: string | null;
  price_centavos: number;
  stock: number;
  active: boolean;
  cat: MaterialCategory;
  programa: MaterialPrograma;
  variants: MaterialVariant | null;
  /** Variant count — present in inventario list responses */
  _count?: { variants: number };
};

// ─── Orders ───────────────────────────────────────────────────────────────────

export type OrdenSummary = {
  id: string;
  folio_referencia: string | null;
  estado: MaterialEstado;
  created_at: string;
  director: {
    nombre: string;
    club: string;
  };
  subtotal_centavos: number;
  total_centavos: number;
};

export type OrdenLine = {
  id: string;
  product_id: string;
  variant_option_id: string | null;
  qty: number;
  price_centavos: number;
  disponibilidad: MaterialDisponibilidad;
  qty_disponible: number | null;
  line_total_centavos: number;
  product: Pick<MaterialProduct, "id" | "sku" | "title"> | null;
  variant_option: { id: string; label: string } | null;
};

export type Orden = {
  id: string;
  /** Not sent by the order detail; the V2 order carries `local_field`. */
  local_field_id?: number;
  folio_referencia: string | null;
  estado: MaterialEstado;
  club_section_id: number;
  created_by: string;
  approved_by: string | null;
  validated_by: string | null;
  delivered_by: string | null;
  cancelled_by: string | null;
  subtotal_centavos: number;
  envio_centavos: number;
  total_centavos: number;
  entrega: MaterialEntrega;
  notas: string | null;
  cancel_reason: string | null;
  refund_pending: boolean;
  // Snapshotted bank fields (set at approval)
  bank_name: string | null;
  bank_account_clabe: string | null;
  account_holder: string | null;
  pickup_address: string | null;
  created_at: string;
  approved_at: string | null;
  paid_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  director?: {
    nombre: string | null;
    club: string | null;
    user_id: string;
  } | null;
  local_field?: {
    local_field_id: number;
    name: string | null;
    abbreviation: string | null;
  };
  lines: OrdenLine[];
  comprobantes?: Comprobante[];
};

// ─── Comprobantes ─────────────────────────────────────────────────────────────

export type Comprobante = {
  id: string;
  status: MaterialComprobanteStatus;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  monto_centavos: number;
  ref_bancaria_declarada: string | null;
  fecha_pago: string | null;
  /** R2 signed URL (TTL 15 min). May be null on URL-generation failure. */
  signed_url: string | null;
  uploaded_by: string;
  validated_by: string | null;
  reject_reason: string | null;
  created_at: string;
  validated_at: string | null;
};

// ─── Config ───────────────────────────────────────────────────────────────────

export type MaterialConfig = {
  local_field_id: number;
  bank_name: string | null;
  bank_account_clabe: string | null;
  account_holder: string | null;
  envio_centavos_default: number;
  pickup_address: string | null;
  delivery_options: unknown[];
  updated_at: string | null;
};

/** Convenience for displaying a config row alongside its LF metadata. */
export type MaterialConfigWithLocalField = MaterialConfig & {
  local_field: {
    local_field_id: number;
    name: string;
    abbreviation: string;
  };
};

/** Shape of GET /catalogs/local-fields used by selectors in the admin. */
export type LocalFieldOption = {
  local_field_id: number;
  name: string;
  abbreviation: string;
};

// ─── Admin categories (CRUD) ──────────────────────────────────────────────────

export type MaterialCategoryAdmin = {
  id: string;
  slug: string;
  label: string;
  icon: string | null;
  sort_order: number;
  active: boolean;
  product_count: number;
  created_at: string;
  updated_at: string;
};

// ─── Pagination ───────────────────────────────────────────────────────────────

export type Paginated<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
};

// ─── Materiales V2: orders queue and order page ──────────────────────────────

/**
 * Step of an order in the panel queues (backend `order-stage.ts`):
 * review = en_revision; receipt = aprobada with a pending receipt;
 * waiting_club = aprobada without one; deliver = pagada; closed = entregada | cancelada.
 */
export type MaterialOrderStage = "review" | "receipt" | "waiting_club" | "deliver" | "closed";

/** Steps the Local Field owns (the «Te toca» queue). */
export type MaterialTodoStep = "review" | "receipt" | "deliver";

export type MaterialOrderClub = { club_id: number; name: string };

export type MaterialOrderSection = {
  club_section_id: number;
  club_type_id: number;
  club_type_name: string;
};

export type MaterialOrderLocalField = {
  local_field_id: number;
  name: string;
  abbreviation: string | null;
};

/** Row of `GET /materials/orders` (O1) with the V2 fields. */
export type OrdenSummaryV2 = OrdenSummary & {
  stage: MaterialOrderStage;
  step_since: string;
  local_field: MaterialOrderLocalField;
  club: MaterialOrderClub;
  section: MaterialOrderSection;
  entrega: MaterialEntrega;
  lines_count: number;
  unresolved_lines: number;
  pieces: number;
  /** `mismatch`: the pending receipt's amount differs from the order total. */
  receipts: { pending: number; rejected: number; mismatch?: boolean };
  /** In review: approving now would exceed the stock of some line. */
  shortage?: boolean;
  /** Waiting for the club: the order already copied the collection account. */
  has_payment_data?: boolean;
  approved_at: string | null;
  paid_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  refund_pending: boolean;
  refund_done_at: string | null;
  /** Amount of the approved receipt (refund list). */
  paid_centavos: number | null;
};

/** `GET /materials/orders/counts` (O2). */
export type MaterialOrderCounts = {
  viewer: {
    mode: "operate" | "supervise";
    scope: { level: "all" | "division" | "union" | "local_field"; id: number | null };
    can_operate: boolean;
    multi_field: boolean;
    fields: Array<{ local_field_id: number; name: string; has_account: boolean }>;
  };
  todo: {
    total: number;
    review: number;
    receipt: number;
    deliver: number;
    late: number;
    oldest: { order_id: string; stage: MaterialTodoStep; step_since: string } | null;
  };
  waiting: number;
  refunds: number;
  closed: number;
};

export type MaterialActorName = { user_id: string; name: string };

export type OrdenLineV2 = Omit<OrdenLine, "product"> & {
  product: (Pick<MaterialProduct, "id" | "sku" | "title"> & { category_label?: string }) | null;
  /** Product (or variant option) stock today; only while en_revision and only on the detail. */
  stock_today?: number | null;
};

/**
 * `GET /materials/orders/:id` (O3). Mutations answer a reduced order without
 * `actors`, `viewer`, `collection_preview` and `stock_today`: refetch after them.
 */
export type OrdenV2 = Omit<Orden, "lines" | "local_field"> & {
  stage: MaterialOrderStage;
  step_since: string;
  refund_done_at: string | null;
  club: MaterialOrderClub | null;
  section: MaterialOrderSection | null;
  local_field: { local_field_id: number; name: string | null; abbreviation: string | null };
  lines: OrdenLineV2[];
  actors?: {
    created: MaterialActorName | null;
    approved: MaterialActorName | null;
    validated: MaterialActorName | null;
    delivered: MaterialActorName | null;
    cancelled: MaterialActorName | null;
    refund_done: MaterialActorName | null;
  };
  collection_preview?: {
    account: {
      bank_name: string;
      account_holder: string;
      clabe: string;
      source: "field" | "materials";
    } | null;
    pickup_address: string | null;
  } | null;
  viewer?: { can_operate: boolean; operator_field_name: string };
};

/** Receipt of O10 with the names the backend resolves. */
export type ComprobanteV2 = Comprobante & {
  uploaded_by_name?: string | null;
  validated_by_name?: string | null;
};

// ─── Materiales V2: catalog (C1, C2, C6, C8) ─────────────────────────────────

/** Stock bucket of a product (C1): agotado = 0, pocas = 1..5, disponible > 5. */
export type MaterialStockState = "agotado" | "pocas" | "disponible";

/** Product row of C1 / C2 / C6. `variants` is present when the product has options. */
export type MaterialInventoryProduct = {
  id: string;
  local_field_id: number;
  sku: string;
  title: string;
  description: string | null;
  cat: { id: string; slug: string; label: string };
  programa: { id: number; label: string };
  price_centavos: number;
  /** Sum of the options when the product has variants. */
  stock: number;
  active: boolean;
  stock_state: MaterialStockState;
  local_field: { local_field_id: number; name: string };
  variant_count: number;
  variants?: MaterialVariant | null;
};

export type MaterialCatalogCategoryCount = {
  id: string;
  label: string;
  slug: string;
  sort_order: number;
  products: number;
  agotados: number;
  pocas: number;
};

/** C1 response: the counts ignore the `stock` filter; `viewer` says who may act. */
export type MaterialInventoryList = Paginated<MaterialInventoryProduct> & {
  counts: {
    total: number;
    agotados: number;
    pocas: number;
    by_category: MaterialCatalogCategoryCount[];
  };
  viewer: { can_operate: boolean; multi_field: boolean };
};

export type MaterialStockMode = "add" | "subtract" | "set";

/** C8 row: who uses a shared category and whether this actor may change it. */
export type MaterialCategoryAdminV2 = MaterialCategoryAdmin & {
  products_in_my_field?: number;
  used_by?: Array<{ local_field_id: number; name: string }>;
  can_edit?: boolean;
};

// ─── Materiales V2: «Cobro y entrega» (K1) ───────────────────────────────────

export type MaterialCollectionItem = {
  local_field: { local_field_id: number; name: string; abbreviation?: string | null };
  account_status: "ready" | "missing";
  /** The account orders copy. Full CLABE only when `viewer.can_configure`, else «•••• 1234». */
  account: {
    source: "field" | "materials";
    bank_name: string;
    account_holder: string;
    clabe: string;
    updated_at?: string | null;
  } | null;
  /** The Campo's account of Órdenes de pago; always masked. */
  field_account: {
    bank_name?: string | null;
    account_holder?: string | null;
    clabe_masked?: string | null;
    /** Full CLABE, only for actors who can configure. */
    clabe?: string | null;
    usable: boolean;
    updated_at: string;
  } | null;
  /** «Otra cuenta para materiales»; only for actors who can configure. */
  materials_account?: {
    bank_name?: string | null;
    account_holder?: string | null;
    clabe?: string | null;
  } | null;
  use_own_account: boolean;
  envio_centavos_default: number;
  pickup_address?: string | null;
  updated_at?: string | null;
  /** Orders in review that will copy this account when approved. */
  orders_in_review?: number;
  viewer: { can_configure: boolean };
};
