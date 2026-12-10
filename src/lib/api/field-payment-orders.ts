/**
 * Admin API client for field payment orders (insurance + camporee) and
 * insurance reassignment requests.
 * Backend: /payment-orders/..., /insurance/reassignments/...
 * Contract: docs/api/ENDPOINTS-LIVE-REFERENCE.md (field-payment-orders) in the sacdia workspace
 */
import { API_BASE_URL, apiRequest, getClientAuthToken } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";
import { listNormalizedClubSectionMembers } from "@/lib/api/clubs";
import { attachPaymentOrderBeneficiaries } from "@/lib/payment-orders/display";

export type PaymentOrderPurpose = "INSURANCE" | "CAMPOREE";

export type PaymentOrderStatus =
  | "ISSUED"
  | "PROOF_SUBMITTED"
  | "APPROVED"
  | "PROOF_REJECTED"
  | "CANCELLED"
  | "EXPIRED";

export type PaymentOrderProofStatus = "SUBMITTED" | "APPROVED" | "REJECTED";

export type PaymentOrderUserLike = {
  user_id?: string;
  id?: string;
  name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  paternal_last_name?: string | null;
  maternal_last_name?: string | null;
  full_name?: string | null;
  email?: string | null;
  picture_url?: string | null;
  user_image?: string | null;
  avatar_url?: string | null;
};

export type PaymentOrderLineBeneficiary = {
  user_id: string;
  full_name: string | null;
  picture_url: string | null;
  email: string | null;
};

export type PaymentOrderLine = {
  field_payment_order_line_id: string;
  sequence: number;
  beneficiary_user_id: string;
  unit_cost_centavos: number;
  purpose: PaymentOrderPurpose;
  purpose_ref_id: number;
  insurance_assignment_id: number | null;
  camporee_member_id: number | null;
  /** Resolved by the backend on list/detail/review-queue lines. */
  beneficiary_name?: string | null;
  /** True when the beneficiary holds a non-member (leadership) role in the order's section. */
  is_staff?: boolean;
  /** Present after GET detail normalization, or nested Prisma `users.*`. */
  full_name?: string | null;
  beneficiary_full_name?: string | null;
  users?: PaymentOrderUserLike | null;
  user?: PaymentOrderUserLike | null;
  member?: PaymentOrderUserLike | null;
  beneficiary?: PaymentOrderUserLike | PaymentOrderLineBeneficiary | null;
  beneficiary_user?: PaymentOrderUserLike | null;
};

export type PaymentOrderProof = {
  field_payment_order_proof_id: string;
  file_name: string;
  mime_type: string;
  status: PaymentOrderProofStatus;
  reject_reason: string | null;
  uploaded_by_id: string;
  /** Who uploaded it, as the detail names them; null when unknown. */
  uploaded_by_name?: string | null;
  reviewed_by_id: string | null;
  created_at: string;
  /** When the proof was approved or rejected (detail endpoint only). */
  reviewed_at?: string | null;
  original_file_name?: string | null;
  original_filename?: string | null;
  display_name?: string | null;
};

export type PaymentOrder = {
  field_payment_order_id: string;
  purpose: PaymentOrderPurpose;
  local_field_id: number;
  club_id: number;
  club_section_id: number;
  folio: number;
  folio_reference: string;
  insurance_cycle_config_id: number | null;
  local_camporee_id: number | null;
  union_camporee_id: number | null;
  currency: string;
  unit_cost_centavos: number;
  total_centavos: number;
  status: PaymentOrderStatus;
  expires_at: string;
  issued_by_id: string;
  approved_by_id: string | null;
  cancelled_by_id: string | null;
  created_at: string;
  /**
   * Context names returned by `GET /payment-orders/:orderId`. Optional: older
   * backends omit them, and `camporee_name` is null for insurance orders.
   */
  club_name?: string | null;
  section_name?: string | null;
  camporee_name?: string | null;
  local_field_name?: string | null;
  /** When the current proof was uploaded (detail endpoint). */
  proof_submitted_at?: string | null;
  /** When the proof was last rejected (detail endpoint). */
  rejected_at?: string | null;
  /**
   * What the caller may do with this order, resolved by the backend
   * (`GET /payment-orders/:orderId`). Absent on older backends: treat as read-only.
   */
  viewer?: PaymentOrderViewer;
  lines?: PaymentOrderLine[];
  proofs?: PaymentOrderProof[];
};

/** `viewer` of the order detail. `can_approve` already folds in maker-checker, status and scope. */
export type PaymentOrderViewer = {
  can_review: boolean;
  can_approve: boolean;
};

export type PaymentOrderListFilters = {
  purpose?: PaymentOrderPurpose;
  status?: PaymentOrderStatus;
  camporee_id?: number;
  union_camporee_id?: number;
};

export type ProofDownload = {
  url: string;
  expires_in: number;
  file_name: string;
  mime_type: string;
  status: PaymentOrderProofStatus;
  uploaded_by_id: string;
  created_at: string;
};

export type PaymentOrderConfig = {
  field_payment_order_config_id: number;
  local_field_id: number;
  bank_name: string | null;
  bank_account: string | null;
  bank_clabe: string | null;
  bank_holder: string | null;
  cash_instructions: string | null;
  extra_notes: string | null;
  active: boolean;
};

export type UpsertPaymentOrderConfigInput = {
  /** Optional for LF leadership (backend resolves it); required for global admins. */
  local_field_id?: number;
  bank_name?: string;
  bank_account?: string;
  bank_clabe?: string;
  bank_holder?: string;
  cash_instructions?: string;
  extra_notes?: string;
  active?: boolean;
};

export type ReassignmentStatus = "PENDING" | "APPROVED" | "REJECTED";

export type ReassignmentRequest = {
  insurance_reassignment_request_id: number;
  insurance_assignment_id: number;
  from_user_id: string;
  to_user_id: string;
  reason: string | null;
  status: ReassignmentStatus;
  reject_reason: string | null;
  requested_by_id: string;
  reviewed_by_id: string | null;
  from_user_name: string | null;
  to_user_name: string | null;
  requested_by_name: string | null;
  reviewed_by_name: string | null;
  created_at: string;
};

function buildFilters(filters: PaymentOrderListFilters) {
  const params: Record<string, string> = {};
  if (filters.purpose) params.purpose = filters.purpose;
  if (filters.status) params.status = filters.status;
  if (filters.camporee_id) params.camporee_id = String(filters.camporee_id);
  if (filters.union_camporee_id)
    params.union_camporee_id = String(filters.union_camporee_id);
  return Object.keys(params).length > 0 ? params : undefined;
}

export async function listPaymentOrders(
  filters: PaymentOrderListFilters = {},
): Promise<PaymentOrder[]> {
  const payload = await apiRequest<unknown>("/payment-orders", {
    params: buildFilters(filters),
  });
  return unwrapApiData<PaymentOrder[]>(payload);
}

export async function getPaymentOrdersReviewQueue(
  filters: Omit<PaymentOrderListFilters, "status"> = {},
): Promise<PaymentOrder[]> {
  const payload = await apiRequest<unknown>("/payment-orders/review-queue", {
    params: buildFilters(filters),
  });
  return unwrapApiData<PaymentOrder[]>(payload);
}

export async function getPaymentOrder(orderId: string): Promise<PaymentOrder> {
  const payload = await apiRequest<unknown>(`/payment-orders/${orderId}`);
  const raw = unwrapApiData<PaymentOrder>(payload);
  const rawViewer = (raw.viewer ?? {}) as Partial<PaymentOrderViewer>;
  // Safe default: a detail without `viewer` (older backend) is read-only.
  const order: PaymentOrder = {
    ...raw,
    viewer: {
      can_review: rawViewer.can_review === true,
      can_approve: rawViewer.can_approve === true,
    },
  };
  return attachPaymentOrderBeneficiaries(order, async () => {
    try {
      return await listNormalizedClubSectionMembers(
        order.club_id,
        order.club_section_id,
      );
    } catch {
      return [];
    }
  });
}

export async function getPaymentOrderProofDownload(
  orderId: string,
): Promise<ProofDownload> {
  const payload = await apiRequest<unknown>(`/payment-orders/${orderId}/proof`);
  return unwrapApiData<ProofDownload>(payload);
}

export async function downloadPaymentOrderPdf(orderId: string): Promise<Blob> {
  const token = await getClientAuthToken();
  const headers: Record<string, string> = { Accept: "application/pdf" };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_BASE_URL}/payment-orders/${encodeURIComponent(orderId)}/document`,
    { headers },
  );
  if (!response.ok) {
    throw new Error(`No se pudo descargar el PDF (${response.status})`);
  }

  return response.blob();
}

export async function triggerPaymentOrderPdfDownload(
  orderId: string,
  filename = `orden-${orderId}.pdf`,
): Promise<void> {
  const blob = await downloadPaymentOrderPdf(orderId);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export async function approvePaymentOrder(
  orderId: string,
): Promise<PaymentOrder> {
  const payload = await apiRequest<unknown>(
    `/payment-orders/${orderId}/approve`,
    { method: "POST" },
  );
  return unwrapApiData<PaymentOrder>(payload);
}

export async function rejectPaymentOrder(
  orderId: string,
  reason: string,
): Promise<PaymentOrder> {
  const payload = await apiRequest<unknown>(
    `/payment-orders/${orderId}/reject`,
    { method: "POST", body: { reason } },
  );
  return unwrapApiData<PaymentOrder>(payload);
}

export async function getPaymentOrderConfig(
  localFieldId?: number,
): Promise<PaymentOrderConfig> {
  const payload = await apiRequest<unknown>("/payment-orders/config", {
    params: localFieldId ? { local_field_id: String(localFieldId) } : undefined,
  });
  return unwrapApiData<PaymentOrderConfig>(payload);
}

export async function upsertPaymentOrderConfig(
  input: UpsertPaymentOrderConfigInput,
): Promise<PaymentOrderConfig> {
  const payload = await apiRequest<unknown>("/payment-orders/config", {
    method: "POST",
    body: input,
  });
  return unwrapApiData<PaymentOrderConfig>(payload);
}

export async function listReassignments(
  status?: ReassignmentStatus,
): Promise<ReassignmentRequest[]> {
  const payload = await apiRequest<unknown>("/insurance/reassignments", {
    params: status ? { status } : undefined,
  });
  return unwrapApiData<ReassignmentRequest[]>(payload);
}

export async function approveReassignment(
  requestId: number,
): Promise<ReassignmentRequest> {
  const payload = await apiRequest<unknown>(
    `/insurance/reassignments/${requestId}/approve`,
    { method: "POST" },
  );
  return unwrapApiData<ReassignmentRequest>(payload);
}

export async function rejectReassignment(
  requestId: number,
  reason: string,
): Promise<ReassignmentRequest> {
  const payload = await apiRequest<unknown>(
    `/insurance/reassignments/${requestId}/reject`,
    { method: "POST", body: { reason } },
  );
  return unwrapApiData<ReassignmentRequest>(payload);
}

// ── Panel queue: GET /payment-orders/queue ──────────────────────────────────

/** Tab names of the server queue (`tab` query param). */
export type PaymentOrderQueueServerTab =
  | "to_review"
  | "awaiting_payment"
  | "rejected"
  | "all";

export type PaymentOrderQueueViewerScope = {
  level: "all" | "division" | "union" | "local_field" | "sections";
  id: number | null;
};

/** `access: "review"` can approve or reject; `"read"` is territorial supervision. */
export type PaymentOrderQueueViewer = {
  access: "review" | "read";
  can_review: boolean;
  scope: PaymentOrderQueueViewerScope;
};

export type PaymentOrderQueueCounts = {
  to_review: number;
  awaiting_payment: number;
  rejected: number;
  all: number;
};

export type PaymentOrderQueueOrigin = {
  kind: "local_camporee" | "union_camporee" | "insurance_cycle";
  id: number;
  name: string;
} | null;

export type PaymentOrderQueueItem = {
  field_payment_order_id: string;
  folio_reference: string;
  purpose: PaymentOrderPurpose;
  status: PaymentOrderStatus;
  club: { club_id: number; name: string };
  section: { club_section_id: number; club_type_name: string };
  local_field: { local_field_id: number; name: string };
  origin: PaymentOrderQueueOrigin;
  beneficiary_count: number;
  total_centavos: number;
  currency: string;
  created_at: string;
  expires_at: string;
  proof_submitted_at: string | null;
  last_rejection: { rejected_at: string; reason: string | null } | null;
  /** Set on `PROOF_REJECTED` orders: when they expire if no new proof arrives. */
  rejected_expires_at: string | null;
  /** Start of the current wait (proof upload, rejection or issue date). */
  waiting_since: string;
  waiting_days: number;
  /** Review allowed and the proof is not the caller's own (maker-checker). */
  viewer_can_approve: boolean;
};

export type PaymentOrderQueueMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type PaymentOrderQueueResult = {
  viewer: PaymentOrderQueueViewer;
  counts: PaymentOrderQueueCounts;
  items: PaymentOrderQueueItem[];
  meta: PaymentOrderQueueMeta;
  /** Clubs with orders in the viewer's scope, by name; ignores the filters. */
  clubs: PaymentOrderQueueClub[];
};

export type PaymentOrderQueueClub = { club_id: number; name: string };

export type PaymentOrderQueueParams = {
  tab?: PaymentOrderQueueServerTab;
  purpose?: PaymentOrderPurpose;
  /** Folio or club name; the server matches both. */
  search?: string;
  page?: number;
  limit?: number;
  club_id?: number;
  local_field_id?: number;
};

const QUEUE_SEARCH_MAX = 100;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const QUEUE_ORIGIN_KINDS = ["local_camporee", "union_camporee", "insurance_cycle"];

function normalizeQueueItem(raw: unknown): PaymentOrderQueueItem | null {
  const row = asRecord(raw);
  const id = asString(row.field_payment_order_id);
  if (!id) return null;

  const club = asRecord(row.club);
  const section = asRecord(row.section);
  const field = asRecord(row.local_field);
  const origin = asRecord(row.origin);
  const rejection = asRecord(row.last_rejection);
  const createdAt = asString(row.created_at);

  return {
    field_payment_order_id: id,
    folio_reference: asString(row.folio_reference, id),
    purpose: row.purpose === "CAMPOREE" ? "CAMPOREE" : "INSURANCE",
    status: asString(row.status, "ISSUED") as PaymentOrderStatus,
    club: { club_id: asNumber(club.club_id), name: asString(club.name) },
    section: {
      club_section_id: asNumber(section.club_section_id),
      club_type_name: asString(section.club_type_name),
    },
    local_field: {
      local_field_id: asNumber(field.local_field_id),
      name: asString(field.name),
    },
    origin: QUEUE_ORIGIN_KINDS.includes(asString(origin.kind))
      ? {
          kind: origin.kind as NonNullable<PaymentOrderQueueOrigin>["kind"],
          id: asNumber(origin.id),
          name: asString(origin.name),
        }
      : null,
    beneficiary_count: asNumber(row.beneficiary_count),
    total_centavos: asNumber(row.total_centavos),
    currency: asString(row.currency, "MXN"),
    created_at: createdAt,
    expires_at: asString(row.expires_at),
    proof_submitted_at: asNullableString(row.proof_submitted_at),
    last_rejection: asNullableString(rejection.rejected_at)
      ? {
          rejected_at: asString(rejection.rejected_at),
          reason: asNullableString(rejection.reason),
        }
      : null,
    rejected_expires_at: asNullableString(row.rejected_expires_at),
    waiting_since: asString(row.waiting_since, createdAt),
    waiting_days: Math.max(0, asNumber(row.waiting_days)),
    // Safe default: without the flag nobody approves.
    viewer_can_approve: row.viewer_can_approve === true,
  };
}

/**
 * Turns the queue payload into a fully-populated result. Missing pieces fall
 * back to the most restrictive value: a viewer that only reads, zero counts,
 * no rows.
 */
export function normalizePaymentOrdersQueue(
  payload: unknown,
): PaymentOrderQueueResult {
  const body = asRecord(payload);
  const viewer = asRecord(body.viewer);
  const scope = asRecord(viewer.scope);
  const counts = asRecord(body.counts);
  const meta = asRecord(body.meta);
  const rows = Array.isArray(body.data) ? body.data : [];
  const items = rows
    .map(normalizeQueueItem)
    .filter((item): item is PaymentOrderQueueItem => item !== null);

  const canReview = viewer.can_review === true;
  const level = asString(scope.level, "sections") as PaymentOrderQueueViewerScope["level"];
  const total = asNumber(meta.total, items.length);
  const limit = Math.max(1, asNumber(meta.limit, items.length || 20));

  return {
    viewer: {
      access: canReview && viewer.access === "review" ? "review" : "read",
      can_review: canReview,
      scope: {
        level: ["all", "division", "union", "local_field", "sections"].includes(level)
          ? level
          : "sections",
        id: typeof scope.id === "number" ? scope.id : null,
      },
    },
    counts: {
      to_review: asNumber(counts.to_review),
      awaiting_payment: asNumber(counts.awaiting_payment),
      rejected: asNumber(counts.rejected),
      all: asNumber(counts.all),
    },
    items,
    clubs: (Array.isArray(body.clubs) ? body.clubs : [])
      .map((entry) => {
        const club = asRecord(entry);
        return { club_id: asNumber(club.club_id, 0), name: asString(club.name) };
      })
      .filter((club) => club.club_id > 0 && club.name !== ""),
    meta: {
      page: Math.max(1, asNumber(meta.page, 1)),
      limit,
      total,
      totalPages: Math.max(0, asNumber(meta.totalPages, Math.ceil(total / limit))),
    },
  };
}

function buildQueueParams(params: PaymentOrderQueueParams) {
  const query: Record<string, string> = {};
  if (params.tab) query.tab = params.tab;
  if (params.purpose) query.purpose = params.purpose;
  const search = params.search?.trim().slice(0, QUEUE_SEARCH_MAX);
  if (search) query.search = search;
  if (params.page && params.page > 1) query.page = String(params.page);
  if (params.limit) query.limit = String(params.limit);
  if (params.club_id) query.club_id = String(params.club_id);
  if (params.local_field_id) query.local_field_id = String(params.local_field_id);
  return Object.keys(query).length > 0 ? query : undefined;
}

/**
 * Panel queue of payment orders: scoped by the server to the caller's
 * territory, with tab counts, search, filters and pagination done there.
 * Reviewers and territorial readers use the same endpoint; `viewer` says which.
 */
export async function getPaymentOrdersQueue(
  params: PaymentOrderQueueParams = {},
): Promise<PaymentOrderQueueResult> {
  const payload = await apiRequest<unknown>("/payment-orders/queue", {
    params: buildQueueParams(params),
  });
  return normalizePaymentOrdersQueue(unwrapApiData<unknown>(payload));
}
