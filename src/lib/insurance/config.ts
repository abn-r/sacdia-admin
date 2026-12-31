/** Pure helpers of Seguros › Configuración (price input, dates). */

export type PriceInput =
  | { kind: "empty" }
  | { kind: "error"; code: "invalid" | "min" | "max" }
  | { kind: "ok"; amount: number };

const MAX_CENTS = 9_999_999;

/** Parses what the user typed in a price field («350», «$1,350.5»). Two decimals at most. */
export function parsePriceInput(raw: string): PriceInput {
  const text = raw.replace(/[$,\s]/g, "");
  if (!text) return { kind: "empty" };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { kind: "error", code: "invalid" };
  const cents = Math.round(parseFloat(text) * 100);
  if (cents < 1) return { kind: "error", code: "min" };
  if (cents > MAX_CENTS) return { kind: "error", code: "max" };
  return { kind: "ok", amount: cents / 100 };
}

/** `unit_cost` of the API («350.00») as a number; null when there is no price. */
export function unitCostNumber(value: string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** `350` → «350.00» for the field's initial value. */
export function priceFieldValue(value: string | null | undefined): string {
  const parsed = unitCostNumber(value);
  return parsed === null ? "" : parsed.toFixed(2);
}

/** `YYYY-MM-DD` (or an ISO timestamp) as a UTC midnight date, so the day never shifts with the zone. */
export function isoDay(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00Z`);
}

/** Whole days from `now` (UTC day) to the date; negative once it passed. */
export function daysUntil(value: string, now: Date = new Date()): number {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((isoDay(value).getTime() - today) / 86_400_000);
}

export type ConfigMode =
  /** Prices and deadline of the actor's own field, editable. */
  | { kind: "own"; localFieldId: null }
  /** Super-admin editing the field they picked. */
  | { kind: "picked"; localFieldId: number }
  /** Super-admin choosing which field to edit. */
  | { kind: "pick" }
  /** Everyone else: «Precio por campo», read only. */
  | { kind: "read" };

/**
 * What Seguros › Configuración shows. `can_configure` of the coverage viewer
 * decides, never the bare permission: an admin anchored to a union holds the
 * permission and still cannot configure.
 */
export function resolveConfigMode(
  viewer: {
    can_configure: boolean;
    config_local_field_id: number | null;
    can_choose_config_field: boolean;
  },
  requestedFieldId: number | null,
  fieldIds: readonly number[],
): ConfigMode {
  if (!viewer.can_configure) return { kind: "read" };
  if (viewer.config_local_field_id !== null) return { kind: "own", localFieldId: null };
  if (viewer.can_choose_config_field) {
    return requestedFieldId !== null && fieldIds.includes(requestedFieldId)
      ? { kind: "picked", localFieldId: requestedFieldId }
      : { kind: "pick" };
  }
  return { kind: "read" };
}

/** `?local_field_id=` as a positive integer, or null. */
export function parseLocalFieldParam(
  value: string | string[] | undefined,
): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed > 0 ? parsed : null;
}

/** Pesos as the payment orders show them (`$350.00`), whatever the interface language. */
export function formatMxn(value: number): string {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(value);
}
