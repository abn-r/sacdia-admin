import { ApiError } from "@/lib/api/client";
import { getApiErrorCode } from "@/lib/api/action-error";

/**
 * A 409 from a catalog status change: a guard that says why the row cannot
 * be deactivated (something still uses it) or reactivated (its parent is
 * inactive), with the numbers the dialog needs. Plain data so a server action
 * can hand it to the client.
 */
export type CatalogConflict = {
  code: string;
  /** Dependants that block a deactivation. */
  count?: number;
  /** For ADMIN_CATALOG_PARENT_INACTIVE: which level the inactive parent is. */
  parent?: string;
  parentId?: number;
};

/** The parent-inactive guard of a territory reactivation. */
export const PARENT_INACTIVE_CODE = "ADMIN_CATALOG_PARENT_INACTIVE";

/**
 * Guard codes that refuse a deactivation because something still uses the
 * row: `ADMIN_<X>_IN_USE` and `ADMIN_<X>_HAS_ACTIVE_<Y>`.
 */
export function isInUseCode(code: string | undefined): boolean {
  return Boolean(code && (/^ADMIN_[A-Z_]+_IN_USE$/.test(code) || /^ADMIN_[A-Z_]+_HAS_ACTIVE_[A-Z_]+$/.test(code)));
}

function isConflictCode(code: string): boolean {
  return code === PARENT_INACTIVE_CODE || isInUseCode(code);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function readNumber(...candidates: unknown[]): number | undefined {
  for (const candidate of candidates) {
    const value = Number(candidate);
    if (candidate !== null && candidate !== "" && Number.isFinite(value)) return value;
  }
  return undefined;
}

/** Reads the guard code and its numbers from a failed API call; undefined when it is not one of ours. */
export function extractCatalogConflict(error: unknown): CatalogConflict | undefined {
  if (!(error instanceof ApiError) || error.status !== 409) return undefined;
  const code = getApiErrorCode(error);
  if (!code || !isConflictCode(code)) return undefined;

  const root = asRecord(error.payload);
  const nested = asRecord(root?.error);
  const sources = [root, nested].filter((source): source is Record<string, unknown> => source !== null);
  const bags: Array<Record<string, unknown>> = [];
  for (const source of sources) {
    for (const key of ["details", "data", "namedArgs"]) {
      const bag = asRecord(source[key]);
      if (bag) bags.push(bag);
    }
  }

  const count = readNumber(...bags.map((bag) => bag.count));
  const parentId = readNumber(...bags.map((bag) => bag.parentId));
  const parent = bags.map((bag) => bag.parent).find((value): value is string => typeof value === "string");
  return {
    code,
    ...(count !== undefined ? { count } : {}),
    ...(parent ? { parent } : {}),
    ...(parentId !== undefined ? { parentId } : {}),
  };
}
