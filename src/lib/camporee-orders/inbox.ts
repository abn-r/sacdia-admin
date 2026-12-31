import type {
  CamporeeOrder,
  CamporeeOrderStatus,
} from "@/lib/types/camporee-orders";

export type OrderInboxView =
  | "review"
  | "deliver"
  | "rejected"
  | "waiting"
  | "closed";

/** Order of the filter chips; the first one is the default view. */
export const ORDER_INBOX_VIEWS: ReadonlyArray<{
  id: OrderInboxView;
  statuses: readonly CamporeeOrderStatus[];
}> = [
  { id: "review", statuses: ["PROOF_SUBMITTED"] },
  { id: "deliver", statuses: ["PAID"] },
  { id: "rejected", statuses: ["PROOF_REJECTED"] },
  { id: "waiting", statuses: ["ISSUED"] },
  { id: "closed", statuses: ["DELIVERED", "CANCELLED", "EXPIRED"] },
];

export const DEFAULT_ORDER_INBOX_VIEW: OrderInboxView = "review";

export function parseOrderInboxView(value: unknown): OrderInboxView {
  return ORDER_INBOX_VIEWS.some((view) => view.id === value)
    ? (value as OrderInboxView)
    : DEFAULT_ORDER_INBOX_VIEW;
}

export function viewForStatus(status: CamporeeOrderStatus): OrderInboxView {
  return (
    ORDER_INBOX_VIEWS.find((view) => view.statuses.includes(status))?.id ??
    DEFAULT_ORDER_INBOX_VIEW
  );
}

export function orderInView(
  order: Pick<CamporeeOrder, "status">,
  view: OrderInboxView,
): boolean {
  return (
    ORDER_INBOX_VIEWS.find((item) => item.id === view)?.statuses.includes(
      order.status,
    ) ?? false
  );
}

export function countByView(
  orders: ReadonlyArray<Pick<CamporeeOrder, "status">>,
): Record<OrderInboxView, number> {
  const counts: Record<OrderInboxView, number> = {
    review: 0,
    deliver: 0,
    rejected: 0,
    waiting: 0,
    closed: 0,
  };
  for (const order of orders) counts[viewForStatus(order.status)] += 1;
  return counts;
}

/** `l:<id>` / `u:<id>`; null when the order carries no camporee. */
export function camporeeKeyOf(
  order: Pick<CamporeeOrder, "local_camporee_id" | "union_camporee_id">,
): string | null {
  if (order.local_camporee_id != null) return `l:${order.local_camporee_id}`;
  if (order.union_camporee_id != null) return `u:${order.union_camporee_id}`;
  return null;
}

/** Moment the order reached its current wait: proof upload for the review queue. */
export function receivedAt(order: CamporeeOrder): string {
  return order.status === "PROOF_SUBMITTED" ? order.modified_at : order.created_at;
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export interface InboxFilters {
  view: OrderInboxView;
  query: string;
  camporee: string | null;
}

/** `haystack` maps an order to the extra text searched (club, person). */
export function filterInboxOrders(
  orders: readonly CamporeeOrder[],
  filters: InboxFilters,
  haystack: (order: CamporeeOrder) => string,
): CamporeeOrder[] {
  const needle = fold(filters.query.trim());
  const rows = orders.filter((order) => {
    if (!orderInView(order, filters.view)) return false;
    if (filters.camporee && camporeeKeyOf(order) !== filters.camporee) {
      return false;
    }
    if (!needle) return true;
    return fold(`${order.folio_reference} ${haystack(order)}`).includes(needle);
  });
  // Review: oldest proof first. Everything else: most recent first.
  const dir = filters.view === "review" ? 1 : -1;
  return rows.sort(
    (a, b) => dir * (Date.parse(receivedAt(a)) - Date.parse(receivedAt(b))),
  );
}

/** Order to open once `id` leaves the list: the following one, else the previous. */
export function pickNextOrderId(
  rows: ReadonlyArray<Pick<CamporeeOrder, "camporee_order_id">>,
  id: string,
): string | null {
  const index = rows.findIndex((row) => row.camporee_order_id === id);
  if (index < 0) return rows[0]?.camporee_order_id ?? null;
  return (
    rows[index + 1]?.camporee_order_id ??
    rows[index - 1]?.camporee_order_id ??
    null
  );
}
