import type { NotificationCategoryRow } from "@/lib/api/notifications";

/** The 9 backend category keys; the first 5 reach the app today. */
export const NOTIFICATION_CATEGORIES = [
  "activities",
  "achievements",
  "approvals",
  "invitations",
  "reminders",
  "investiture",
  "validation",
  "requests",
  "camporees",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export function isNotificationCategory(value: unknown): value is NotificationCategory {
  return typeof value === "string" && (NOTIFICATION_CATEGORIES as readonly string[]).includes(value);
}

const ORDER = new Map<string, number>(NOTIFICATION_CATEGORIES.map((id, index) => [id, index]));

function byCatalogOrder(a: NotificationCategoryRow, b: NotificationCategoryRow): number {
  return (ORDER.get(a.id) ?? 99) - (ORDER.get(b.id) ?? 99) || a.id.localeCompare(b.id);
}

/** Live categories first (they carry a switch), then the legacy group. */
export function splitCategories(rows: readonly NotificationCategoryRow[]): {
  live: NotificationCategoryRow[];
  legacy: NotificationCategoryRow[];
} {
  const sorted = [...rows].sort(byCatalogOrder);
  return {
    live: sorted.filter((row) => !row.legacy),
    legacy: sorted.filter((row) => row.legacy),
  };
}

/** «{on} de {live} categorías llegan a la app · {legacy} son de versiones anteriores». */
export function categoriesFinding(rows: readonly NotificationCategoryRow[]): {
  on: number;
  live: number;
  legacy: number;
} {
  const { live, legacy } = splitCategories(rows);
  return { on: live.filter((row) => row.mobileEnabled).length, live: live.length, legacy: legacy.length };
}

/** Same order the list shows: what the sheet walks with j / k. */
export function categoryNavigationOrder(rows: readonly NotificationCategoryRow[]): string[] {
  const { live, legacy } = splitCategories(rows);
  return [...live, ...legacy].map((row) => row.id);
}

export type CategoryChangeKind =
  | "appOn"
  | "appOff"
  | "defaultOn"
  | "defaultOff";

/** What one audit row changed, one entry per switch that moved. */
export function categoryChangeKinds(change: {
  before: { mobileEnabled?: boolean; defaultEnabled?: boolean };
  after: { mobileEnabled?: boolean; defaultEnabled?: boolean };
}): CategoryChangeKind[] {
  const out: CategoryChangeKind[] = [];
  const { before, after } = change;
  if (after.mobileEnabled !== undefined && after.mobileEnabled !== before.mobileEnabled) {
    out.push(after.mobileEnabled ? "appOn" : "appOff");
  }
  if (after.defaultEnabled !== undefined && after.defaultEnabled !== before.defaultEnabled) {
    out.push(after.defaultEnabled ? "defaultOn" : "defaultOff");
  }
  return out;
}
