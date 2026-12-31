import type { ListOrdersQuery } from "@/lib/api/materials";
import type {
  MaterialEntrega,
  MaterialEstado,
  MaterialOrderStage,
  MaterialTodoStep,
  OrdenV2,
} from "@/lib/types/materials";

// ─── Constants (backend `order-stage.ts`, mockup data.mjs) ───────────────────

/** Days after which a step the Local Field owns counts as «Atrasado». */
export const MATERIALS_LATE_DAYS = 7;
/** «Esperan al club»: past this many days without payment the wait reads as a warning. */
export const MATERIALS_WAIT_CLUB_WARN_DAYS = 15;
/** «Pocas» existencias: 1..5 pieces (app rule). */
export const MATERIALS_LOW_STOCK_MAX = 5;

export const ORDERS_PAGE_SIZES = [20, 50, 100] as const;

// ─── List URL (tab, filters, page) ───────────────────────────────────────────

export type OrdersTab = "todo" | "waiting" | "refunds" | "closed";
export const ORDERS_TABS: readonly OrdersTab[] = ["todo", "waiting", "refunds", "closed"];
export const TODO_STEPS: readonly MaterialTodoStep[] = ["review", "receipt", "deliver"];

export type ClosedFilter = "entregada" | "cancelada";

export type OrdersListState = {
  tab: OrdersTab;
  /** Only with `tab = todo`. */
  step: MaterialTodoStep | null;
  /** Only with `tab = closed`. */
  closed: ClosedFilter | null;
  field: number | null;
  club: number | null;
  /** Only with `tab = todo`. */
  entrega: MaterialEntrega | null;
  q: string;
  page: number;
  pageSize: number;
};

type RawParams = Record<string, string | string[] | undefined>;

function first(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

function positiveInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number.parseInt(raw, 10);
  return n >= 1 ? n : null;
}

function oneOf<T extends string>(raw: string | undefined, values: readonly T[]): T | null {
  return raw && (values as readonly string[]).includes(raw) ? (raw as T) : null;
}

/** Reads `?tab=&step=&closed=&field=&club=&entrega=&q=&page=&pageSize=`; unknown values fall back. */
export function parseOrdersListParams(raw: RawParams): OrdersListState {
  const tab = oneOf(first(raw.tab), ORDERS_TABS) ?? "todo";
  const pageSize = positiveInt(first(raw.pageSize));
  return {
    tab,
    step: tab === "todo" ? oneOf(first(raw.step), TODO_STEPS) : null,
    closed: tab === "closed" ? oneOf(first(raw.closed), ["entregada", "cancelada"] as const) : null,
    field: positiveInt(first(raw.field)),
    club: positiveInt(first(raw.club)),
    entrega: tab === "todo" ? oneOf(first(raw.entrega), ["recoger", "envio"] as const) : null,
    q: (first(raw.q) ?? "").trim(),
    page: positiveInt(first(raw.page)) ?? 1,
    pageSize:
      pageSize !== null && (ORDERS_PAGE_SIZES as readonly number[]).includes(pageSize)
        ? pageSize
        : ORDERS_PAGE_SIZES[0],
  };
}

/** O1 query of the visible list. */
export function ordersListQuery(state: OrdersListState): ListOrdersQuery {
  return {
    queue: state.tab,
    ...(state.step ? { step: state.step } : {}),
    ...(state.closed ? { closed: state.closed } : {}),
    ...(state.field !== null ? { local_field_id: state.field } : {}),
    ...(state.club !== null ? { club_id: state.club } : {}),
    ...(state.entrega ? { entrega: state.entrega } : {}),
    ...(state.q ? { q: state.q } : {}),
    page: state.page,
    pageSize: state.pageSize,
  };
}

/** Filters the user set inside the tab (the field select is a scope, not a filter). */
export function hasListFilters(state: OrdersListState): boolean {
  return Boolean(state.step || state.closed || state.club !== null || state.entrega || state.q);
}

/** Search params of the list after changing some values. Defaults are dropped; filters reset the page. */
export function nextOrdersSearch(
  current: URLSearchParams,
  changes: Record<string, string | null>,
): string {
  const next = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "" || value === "all") next.delete(key);
    else next.set(key, value);
  }
  if (!("page" in changes)) next.delete("page");
  if (next.get("tab") === "todo") next.delete("tab");
  return next.toString();
}

// ─── Legacy queue (/materials/inbox?tab=) ────────────────────────────────────

const LEGACY_INBOX_TAB: Record<string, { tab?: OrdersTab; step?: MaterialTodoStep }> = {
  review: { tab: "todo", step: "review" },
  receipts: { tab: "todo", step: "receipt" },
  deliver: { tab: "todo", step: "deliver" },
  closed: { tab: "closed" },
};

/** `?tab=` of the old queue mapped to the new list params. */
export function legacyInboxParams(tab: string | undefined): { tab?: OrdersTab; step?: MaterialTodoStep } {
  return (tab && LEGACY_INBOX_TAB[tab]) || {};
}

// ─── Identifiers ─────────────────────────────────────────────────────────────

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

// ─── Waiting time ────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;

/** Whole days elapsed since `iso` (never negative; invalid dates count as 0). */
export function daysSince(iso: string | null | undefined, now: number = Date.now()): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((now - t) / DAY_MS));
}

/** A step the Local Field owns, waiting more than `MATERIALS_LATE_DAYS`. The club's own wait is never late. */
export function isLate(stage: MaterialOrderStage, days: number): boolean {
  return (stage === "review" || stage === "receipt" || stage === "deliver") && days > MATERIALS_LATE_DAYS;
}

// ─── Lines ───────────────────────────────────────────────────────────────────

type LineLike = {
  qty: number;
  disponibilidad: string;
  qty_disponible: number | null;
};

/** Pieces a line will deliver: pendiente / disponible → qty, parcial → qty_disponible, agotado → 0. */
export function linePieces(line: LineLike): number {
  if (line.disponibilidad === "agotado") return 0;
  if (line.disponibilidad === "parcial") return line.qty_disponible ?? 0;
  return line.qty;
}

export function lineIsResolved(disponibilidad: string): boolean {
  return disponibilidad !== "pendiente";
}

type StockLine = LineLike & { id: string; stock_today?: number | null };

/** Pending lines whose quantity fits in today's stock («Marcar N disponibles»). */
export function linesThatFit<T extends StockLine>(lines: readonly T[]): T[] {
  return lines.filter(
    (l) => l.disponibilidad === "pendiente" && typeof l.stock_today === "number" && l.qty <= l.stock_today,
  );
}

/** Resolved lines that ask for more pieces than today's stock (approval would answer 409). */
export function shortLines<T extends StockLine>(lines: readonly T[]): T[] {
  return lines.filter(
    (l) =>
      (l.disponibilidad === "disponible" || l.disponibilidad === "parcial") &&
      typeof l.stock_today === "number" &&
      linePieces(l) > l.stock_today,
  );
}

// ─── What the order needs next (one sentence, never a timeline) ──────────────

export type ApproveBlock =
  | { key: "unresolved"; count: number }
  | { key: "soldOut" }
  | { key: "short" }
  | { key: "noAccount" };

/** Why «Aprobar pedido» is unavailable, or null when it can be approved. */
export function approveBlock(order: Pick<OrdenV2, "estado" | "lines" | "collection_preview">): ApproveBlock | null {
  if (order.estado !== "en_revision") return null;
  const unresolved = order.lines.filter((l) => !lineIsResolved(l.disponibilidad)).length;
  if (unresolved > 0) return { key: "unresolved", count: unresolved };
  if (order.lines.reduce((sum, l) => sum + linePieces(l), 0) === 0) return { key: "soldOut" };
  if (shortLines(order.lines).length > 0) return { key: "short" };
  if (order.collection_preview?.account == null) return { key: "noAccount" };
  return null;
}

export type OrderNextStep =
  | { key: "resolveLines"; count: number }
  | { key: "soldOut" }
  | { key: "short" }
  | { key: "noAccount" }
  | { key: "readyToApprove" }
  | { key: "receiptToConfirm" }
  | { key: "awaitingReceipt" }
  | { key: "readyToDeliver"; entrega: MaterialEntrega }
  | { key: "refundDone" }
  | { key: "refundPending" }
  | { key: "closed" };

export function orderNextStep(
  order: Pick<OrdenV2, "estado" | "stage" | "lines" | "collection_preview" | "entrega" | "refund_pending" | "refund_done_at">,
): OrderNextStep {
  switch (order.stage) {
    case "review": {
      const block = approveBlock(order);
      if (!block) return { key: "readyToApprove" };
      if (block.key === "unresolved") return { key: "resolveLines", count: block.count };
      return { key: block.key };
    }
    case "receipt":
      return { key: "receiptToConfirm" };
    case "waiting_club":
      return { key: "awaitingReceipt" };
    case "deliver":
      return { key: "readyToDeliver", entrega: order.entrega };
    default:
      if (order.refund_done_at) return { key: "refundDone" };
      return order.refund_pending ? { key: "refundPending" } : { key: "closed" };
  }
}

// ─── Cancel consequence ──────────────────────────────────────────────────────

export type CancelConsequence = "close" | "restoreStock" | "refund";

/** What cancelling does, by current state; `null` when it cannot be cancelled. */
export function cancelConsequence(estado: MaterialEstado): CancelConsequence | null {
  switch (estado) {
    case "en_revision":
      return "close";
    case "aprobada":
      return "restoreStock";
    case "pagada":
      return "refund";
    default:
      return null;
  }
}

export const CANCEL_REASON_MIN = 10;
export const REJECT_REASON_MIN = 5;
export const REASON_MAX = 500;
