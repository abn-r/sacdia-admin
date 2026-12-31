// Pure rules of the «Pedidos» list (server page and client view).

import type {
  MaterialOrderCounts,
  MaterialTodoStep,
  OrdenSummaryV2,
} from "@/lib/types/materials";
import { daysSince, isLate } from "@/lib/materials/order-state";

export type ViewerMode = "operate" | "supervise";

/** Second line of «Qué toca»: the fact that decides how long the order will take. */
export type TodoRowDetail =
  | { key: "unresolved"; count: number; total: number }
  | { key: "soldOut" }
  | { key: "ready" }
  | { key: "shortage" }
  | { key: "receiptNth"; count: number; mismatch?: true }
  | { key: "receiptNew"; mismatch?: true }
  | { key: "envio" }
  | { key: "recoger" };

export function todoRowDetail(row: OrdenSummaryV2): TodoRowDetail {
  if (row.stage === "review") {
    if (row.unresolved_lines > 0) {
      return { key: "unresolved", count: row.unresolved_lines, total: row.lines_count };
    }
    if (row.pieces === 0) return { key: "soldOut" };
    return row.shortage ? { key: "shortage" } : { key: "ready" };
  }
  if (row.stage === "receipt") {
    const sent = row.receipts.pending + row.receipts.rejected;
    const mismatch = row.receipts.mismatch ? ({ mismatch: true } as const) : {};
    return sent > 1 ? { key: "receiptNth", count: sent, ...mismatch } : { key: "receiptNew", ...mismatch };
  }
  return row.entrega === "envio" ? { key: "envio" } : { key: "recoger" };
}

/** Step of a «Te toca» row (only review / receipt / deliver reach that list). */
export function todoStepOf(row: Pick<OrdenSummaryV2, "stage">): MaterialTodoStep {
  return row.stage === "receipt" ? "receipt" : row.stage === "deliver" ? "deliver" : "review";
}

export type RowWait = { days: number; late: boolean };

export function rowWait(row: Pick<OrdenSummaryV2, "stage" | "step_since">, now: number = Date.now()): RowWait {
  const days = daysSince(row.step_since, now);
  return { days, late: isLate(row.stage, days) };
}

/** Clubs offered by the club select: the ones present in the tab, by name, plus the chosen one. */
export function clubOptions(
  rows: readonly Pick<OrdenSummaryV2, "club">[],
  selected: { club_id: number; name: string } | null = null,
): Array<{ club_id: number; name: string }> {
  const byId = new Map<number, string>();
  for (const row of rows) {
    if (row.club && row.club.club_id > 0) byId.set(row.club.club_id, row.club.name);
  }
  if (selected && !byId.has(selected.club_id)) byId.set(selected.club_id, selected.name);
  return [...byId.entries()]
    .map(([club_id, name]) => ({ club_id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** What the page header says about the queue. */
export type QueueFinding =
  | { kind: "operate"; total: number; late: number; oldestDays: number | null; oldestStep: MaterialTodoStep | null }
  | {
      kind: "supervise";
      total: number;
      late: number;
      fields: number;
      fieldName: string | null;
      oldest: { days: number; folio: string; step: MaterialTodoStep; fieldName: string } | null;
    }
  | { kind: "noneOperate"; waiting: number }
  | { kind: "noneSupervise"; waiting: number };

/**
 * Operators read O2 (total, late, oldest). Supervisors also need the fields
 * that have work and the field furthest behind: `todoRows` is the «Te toca»
 * queue sorted by `step_since` ascending (O1 default), so its first row is the
 * oldest wait.
 */
export function queueFinding(
  counts: MaterialOrderCounts,
  todoRows: readonly OrdenSummaryV2[],
  now: number = Date.now(),
): QueueFinding {
  const mode: ViewerMode = counts.viewer.mode;
  if (counts.todo.total === 0) {
    return mode === "operate"
      ? { kind: "noneOperate", waiting: counts.waiting }
      : { kind: "noneSupervise", waiting: counts.waiting };
  }
  if (mode === "operate") {
    const oldest = counts.todo.oldest;
    return {
      kind: "operate",
      total: counts.todo.total,
      late: counts.todo.late,
      oldestDays: oldest ? daysSince(oldest.step_since, now) : null,
      oldestStep: oldest ? oldest.stage : null,
    };
  }
  const fieldIds = new Set(todoRows.map((r) => r.local_field.local_field_id));
  const first = todoRows[0];
  return {
    kind: "supervise",
    total: counts.todo.total,
    late: counts.todo.late,
    fields: Math.max(fieldIds.size, 1),
    fieldName: first?.local_field.name ?? null,
    oldest: first
      ? {
          days: daysSince(first.step_since, now),
          folio: first.folio_referencia ?? first.id.slice(0, 8),
          step: todoStepOf(first),
          fieldName: first.local_field.name,
        }
      : null,
  };
}

/** Fields of the reach without a usable collection account, narrowed by the field filter (D9 notice). */
export function fieldsWithoutAccount(
  counts: MaterialOrderCounts,
  fieldFilter: number | null,
): Array<{ local_field_id: number; name: string }> {
  return counts.viewer.fields
    .filter((f) => !f.has_account && (fieldFilter === null || f.local_field_id === fieldFilter))
    .map(({ local_field_id, name }) => ({ local_field_id, name }));
}

/** Time of the server render; passed down so waits read the same on server and client. */
export function renderNow(): number {
  return Date.now();
}
