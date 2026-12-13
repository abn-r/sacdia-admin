import { ApiError } from "@/lib/api/client";
import { materialsErrorCode } from "@/lib/materials/errors";

/** What a failed inventory request means for the person who made it. */
export type InventoryErrorKey =
  | "territoryReadOnly"
  | "scopeMissing"
  | "notFound"
  | "forbidden"
  | "invalid"
  | "offline"
  | "generic";

/** Machine code of an inventory error (`code`, `details.code` or `error.code`). */
export const inventoryErrorCode = materialsErrorCode;

/** 403 `ADMIN_USER_SCOPE_MISSING`: an account without a territory. */
export function isInventoryScopeMissing(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403 && inventoryErrorCode(error) === "ADMIN_USER_SCOPE_MISSING";
}

/** 404 of a club page (`CLUB_NOT_FOUND`, or any 404 when production drops the code). */
export function isInventoryClubNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function describeInventoryError(error: unknown): InventoryErrorKey {
  if (error instanceof TypeError || (error instanceof ApiError && error.status === 0)) return "offline";
  if (!(error instanceof ApiError)) return "generic";
  const code = inventoryErrorCode(error);
  if (code === "INVENTORY_TERRITORY_READ_ONLY") return "territoryReadOnly";
  if (code === "ADMIN_USER_SCOPE_MISSING") return "scopeMissing";
  if (error.status === 404) return "notFound";
  if (error.status === 401 || error.status === 403) return "forbidden";
  if (error.status === 400 || error.status === 422) return "invalid";
  return "generic";
}
