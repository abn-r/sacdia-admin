import type { OrderEntry } from "./agenda-model";

// The list writes the order it shows; the detail reads it so previous / next
// and «Siguiente por decidir» walk the same sequence the person was looking at.

export const ORDER_STORAGE_KEY = "sacdia-investiture-requests-order";

type Stored = { year: number | null; entries: OrderEntry[] };

export function saveOrder(year: number | null, entries: readonly OrderEntry[]): void {
  try {
    const value: Stored = { year, entries: [...entries] };
    window.sessionStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be blocked; the detail then rebuilds the order from the API.
  }
}

export function readOrder(year: number | null): OrderEntry[] | null {
  try {
    const raw = window.sessionStorage.getItem(ORDER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    if (!parsed || parsed.year !== year || !Array.isArray(parsed.entries)) return null;
    const entries = parsed.entries.filter(
      (entry): entry is OrderEntry =>
        !!entry && typeof entry.id === "string" && typeof entry.where === "string",
    );
    return entries.length > 0 ? entries : null;
  } catch {
    return null;
  }
}
