import { hasCapability, isPastorOnlyUser } from "@/lib/auth/permission-utils";
import { readAuthorizationTerritory } from "@/lib/auth/territory-scope";
import type { AuthUser } from "@/lib/auth/types";
import type { ViewerKind } from "./agenda-model";

/**
 * Who is looking: drives the «quién autoriza» wording and the access states.
 * Local field authorities are the actors who may assign district pastors
 * without the platform-wide territory of super-admin (backend
 * `investiture.assign_district_pastors` = super-admin + local field roles).
 */
export function viewerKindOf(user: AuthUser): ViewerKind {
  if (isPastorOnlyUser(user)) return "pastor";
  const fieldAuthority =
    hasCapability(user, "investiture.assign_district_pastors") &&
    readAuthorizationTerritory(user).level !== "all";
  return fieldAuthority ? "field" : "other";
}

export function viewerIdOf(user: AuthUser): string | null {
  return user.user_id ?? user.id ?? null;
}
