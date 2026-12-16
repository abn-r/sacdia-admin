import { isPastorOnlyUser } from "@/lib/auth/permission-utils";
import { extractRoles } from "@/lib/auth/roles";
import type { AuthUser } from "@/lib/auth/types";
import type { ViewerKind } from "./agenda-model";

const FIELD_ROLES = new Set(["director-lf", "assistant-lf"]);

/** Who is looking: drives the «quién autoriza» wording and the access states. */
export function viewerKindOf(user: AuthUser): ViewerKind {
  if (isPastorOnlyUser(user)) return "pastor";
  return extractRoles(user).some((role) => FIELD_ROLES.has(role)) ? "field" : "other";
}

export function viewerIdOf(user: AuthUser): string | null {
  return user.user_id ?? user.id ?? null;
}
