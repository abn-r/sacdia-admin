import { ApiError } from "@/lib/api/client";

/**
 * Error codes of the Materiales API (contract §3.1 + legacy lowercase codes, §10).
 *
 * New codes arrive through `AppException` as `{ code, statusCode, message }`.
 * Legacy codes are plain Nest exceptions: outside production the body carries
 * them as `{ details: { code, … } }`, and in production only the status and the
 * message survive. So every mapping falls back to the HTTP status.
 */
export type MaterialsErrorKey =
  | "superviseOnly"
  | "panelScope"
  | "scopeMissing"
  | "accountMissing"
  | "folioAmbiguous"
  | "refundNotPending"
  | "cancelReasonTooShort"
  | "notFound"
  | "linesFrozen"
  | "unresolvedLines"
  | "insufficientStock"
  | "insufficientStockGeneric"
  | "stateChanged"
  | "cancelForbidden"
  | "forbidden"
  | "rejectReasonInvalid"
  | "offline"
  | "generic"
  // Catálogo (C3–C10)
  | "stockNegative"
  | "variantRequired"
  | "stockQtyInvalid"
  | "productNotFound"
  | "skuDuplicate"
  | "hasOpenOrders"
  | "categoryShared"
  | "categoryInUse"
  | "categoryNotFound"
  | "slugDuplicate"
  // Cobro y entrega (K1, K2)
  | "overrideIncomplete"
  | "localFieldRequired"
  | "fieldNotFound";

export type MaterialsAction =
  | "load"
  | "lines"
  | "approve"
  | "receiptApprove"
  | "receiptReject"
  | "deliver"
  | "cancel"
  | "refund"
  | "stock"
  | "product"
  | "category"
  | "collection";

export type MaterialsErrorDescription = {
  key: MaterialsErrorKey;
  values?: Record<string, string | number>;
};

type Payload = {
  code?: unknown;
  details?: unknown;
  error?: { code?: unknown };
};

function payloadOf(error: unknown): Payload | null {
  if (!(error instanceof ApiError)) return null;
  const payload = error.payload;
  return payload && typeof payload === "object" ? (payload as Payload) : null;
}

/** Machine code of a Materiales error: `code`, `details.code` (legacy, non-production) or `error.code`. */
export function materialsErrorCode(error: unknown): string | null {
  const payload = payloadOf(error);
  if (!payload) return null;
  if (typeof payload.code === "string" && payload.code) return payload.code;
  const details = payload.details;
  if (details && typeof details === "object" && !Array.isArray(details)) {
    const code = (details as { code?: unknown }).code;
    if (typeof code === "string" && code) return code;
  }
  if (typeof payload.error?.code === "string" && payload.error.code) return payload.error.code;
  return null;
}

export type StockShortage = {
  product_id: string;
  variant_option_id?: string | null;
  required: number;
  available: number;
};

function isShortage(value: unknown): value is StockShortage {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.product_id === "string" && typeof v.required === "number" && typeof v.available === "number";
}

/** Shortages of a 409 `insufficient_stock`, when the body carries them (never in production). */
export function insufficientStockShortages(error: unknown): StockShortage[] {
  const payload = payloadOf(error);
  if (!payload) return [];
  const candidates: unknown[] = [payload.details];
  if (payload.details && typeof payload.details === "object" && !Array.isArray(payload.details)) {
    candidates.push((payload.details as { details?: unknown }).details);
  }
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate.filter(isShortage);
  }
  return [];
}

const CODE_KEY: Record<string, MaterialsErrorKey> = {
  MATERIALS_SUPERVISE_ONLY: "superviseOnly",
  MATERIALS_PANEL_SCOPE_REQUIRED: "panelScope",
  ADMIN_USER_SCOPE_MISSING: "scopeMissing",
  MATERIALS_COLLECTION_ACCOUNT_MISSING: "accountMissing",
  MATERIALS_ORDER_FOLIO_AMBIGUOUS: "folioAmbiguous",
  MATERIALS_REFUND_NOT_PENDING: "refundNotPending",
  MATERIALS_CANCEL_REASON_TOO_SHORT: "cancelReasonTooShort",
  order_not_found: "notFound",
  lines_frozen: "linesFrozen",
  unresolved_lines: "unresolvedLines",
  insufficient_stock: "insufficientStock",
  state_machine_violation: "stateChanged",
  cancel_forbidden: "cancelForbidden",
  local_field_scope_violation: "forbidden",
  duplicate_line_id: "generic",
  MATERIALS_STOCK_NEGATIVE: "stockNegative",
  MATERIALS_VARIANT_REQUIRED: "variantRequired",
  MATERIALS_CATEGORY_SHARED: "categoryShared",
  stock_qty_invalid: "stockQtyInvalid",
  sku_duplicate: "skuDuplicate",
  has_open_orders: "hasOpenOrders",
  category_in_use: "categoryInUse",
  category_not_found: "categoryNotFound",
  slug_duplicate: "slugDuplicate",
  override_account_incomplete: "overrideIncomplete",
  local_field_id_required: "localFieldRequired",
};

/** What a 404 means for each action when the body carries no code. */
const NOT_FOUND_KEY: Partial<Record<MaterialsAction, MaterialsErrorKey>> = {
  stock: "productNotFound",
  product: "productNotFound",
  category: "categoryNotFound",
  collection: "fieldNotFound",
};

/** Catalog and collection fallbacks by status (production drops the legacy codes). */
function catalogFallback(status: number, action: MaterialsAction): MaterialsErrorKey | null {
  if (action === "stock" && status === 400) return "stockQtyInvalid";
  if (action === "stock" && status === 422) return "stockNegative";
  if (action === "product" && status === 409) return "hasOpenOrders";
  if (action === "category" && status === 409) return "categoryInUse";
  if (action === "collection" && status === 400) return "overrideIncomplete";
  return null;
}

type LineName = { product_id: string; variant_option_id: string | null; name: string };

/**
 * What to tell the user about a failed Materiales request. `lines` names the
 * product of a stock shortage («Ya no alcanzan las existencias de …»).
 */
export function describeMaterialsError(
  error: unknown,
  action: MaterialsAction,
  lines: readonly LineName[] = [],
): MaterialsErrorDescription {
  if (error instanceof TypeError || (error instanceof ApiError && error.status === 0)) {
    return { key: "offline" };
  }
  const code = materialsErrorCode(error);
  let key: MaterialsErrorKey | null = code ? (CODE_KEY[code] ?? null) : null;
  const status = error instanceof ApiError ? error.status : null;

  if (!key && status !== null) key = catalogFallback(status, action);
  if (!key && status !== null) {
    if (status === 404) key = NOT_FOUND_KEY[action] ?? "notFound";
    else if (status === 409 && action === "approve") key = "insufficientStock";
    else if (status === 409) key = "folioAmbiguous";
    else if (status === 401 || status === 403) key = "forbidden";
    else if (status === 422 && action === "refund") key = "refundNotPending";
    else if (status === 422) key = "stateChanged";
    else if (status === 400 && action === "cancel") key = "cancelReasonTooShort";
    else if (status === 400 && action === "receiptReject") key = "rejectReasonInvalid";
  }

  if (key === "insufficientStock") {
    const shortage = insufficientStockShortages(error)[0];
    const line = shortage
      ? (lines.find(
          (l) =>
            l.product_id === shortage.product_id &&
            (shortage.variant_option_id ?? null) === (l.variant_option_id ?? null),
        ) ?? lines.find((l) => l.product_id === shortage.product_id))
      : undefined;
    if (shortage && line) {
      return {
        key: "insufficientStock",
        values: { product: line.name, available: shortage.available, required: shortage.required },
      };
    }
    return { key: "insufficientStockGeneric" };
  }

  return { key: key ?? "generic" };
}

/** 403 `ADMIN_USER_SCOPE_MISSING`: an admin account without a territory. */
export function isScopeMissing(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403 && materialsErrorCode(error) === "ADMIN_USER_SCOPE_MISSING";
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
