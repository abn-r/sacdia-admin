import { hasCapability } from "@/lib/auth/permission-utils";
import { readAuthorizationTerritory } from "@/lib/auth/territory-scope";
import type { AuthUser } from "@/lib/auth/types";
import type { CamporeeKind } from "@/lib/camporees/normalize";

type UserLike = Pick<AuthUser, "authorization"> | null | undefined;

export type CamporeeOwner = {
  kind: CamporeeKind;
  local_field_id?: number | null;
  union_id?: number | null;
};

/**
 * Who may change the organizer-side configuration of a camporee (edit, delete,
 * close/reopen registration, events, venues, staff, judges, scoring config).
 * Combine with the capability: `canCapability(...) && canWriteCamporee(...)`.
 *
 * - `camporees.manage_territory` (admin, assistant-admin, super-admin): true for
 *   every camporee they can see; the backend already narrows the list to their
 *   territory.
 * - `all` / `open` (no territory narrowing): true.
 * - local camporee: only the organizing local field.
 * - union camporee: only the organizing union.
 * - `division` and `unconfigured`: false. territory-scope models the division
 *   only as a filter; there is no division-over-union write rule to follow.
 *
 * Do NOT use it for register/payments/orders/supplies: local fields keep those
 * on union camporees they take part in.
 */
function managesTerritory(user: UserLike): boolean {
  return hasCapability(user as AuthUser | null | undefined, "camporees.manage_territory");
}

export function canWriteCamporee(user: UserLike, camporee: CamporeeOwner): boolean {
  if (managesTerritory(user)) return true;
  const territory = readAuthorizationTerritory(user);
  switch (territory.level) {
    case "all":
    case "open":
      return true;
    case "local_field":
      return (
        camporee.kind === "local" &&
        territory.local_field_id != null &&
        territory.local_field_id === camporee.local_field_id
      );
    case "union":
      return (
        camporee.kind === "union" &&
        territory.union_id != null &&
        territory.union_id === camporee.union_id
      );
    default:
      return false;
  }
}

/** Which kinds the user may create, by territory (combine with the capability). */
export function creatableCamporeeKinds(user: UserLike): CamporeeKind[] {
  if (managesTerritory(user)) return ["local", "union"];
  switch (readAuthorizationTerritory(user).level) {
    case "all":
    case "open":
      return ["local", "union"];
    case "local_field":
      return ["local"];
    case "union":
      return ["union"];
    default:
      return [];
  }
}

/**
 * Division leadership only reads camporees (`CamporeeDivisionReadOnlyGuard`):
 * no create, edit, approval or catalog change, whatever its permissions say.
 */
export function isCamporeeReadOnly(user: UserLike): boolean {
  if (managesTerritory(user)) return false;
  const { level } = readAuthorizationTerritory(user);
  return level === "division" || level === "unconfigured";
}
