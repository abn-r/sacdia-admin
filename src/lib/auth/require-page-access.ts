import { isPastorOnlyUser } from "@/lib/auth/permission-utils";
import { isPastorClubPath, PASTOR_SURFACE_PATHS } from "@/lib/auth/roles";
import {
  evaluateAccess,
  resolveAccessForPath,
  subjectFromUser,
  type CapabilityGate,
} from "@/lib/auth/screen-catalog";
import type { AuthUser } from "@/lib/auth/types";

/**
 * Page gate for a dashboard URL, read from the screen catalog:
 * exact route capability → exact screen path → longest prefix. Unmapped URLs
 * return `undefined` and callers fail closed.
 */
export function resolveNavAccessForPath(pathname: string): CapabilityGate | undefined {
  return resolveAccessForPath(pathname);
}

export function canAccessDashboardPath(
  user: AuthUser | null | undefined,
  pathname: string,
): boolean {
  const subject = subjectFromUser(user);
  if (subject.isSuperAdmin) {
    return true;
  }

  const path = (pathname.split("?")[0] ?? pathname).trim();
  if (!path) {
    return false;
  }

  // A pastor-only user opens just their queues (PASTOR_SURFACE_PATHS) and the
  // clubs of their districts (isPastorClubPath), and each of those still
  // passes its own gate below. `/dashboard` stays reachable
  // so the home page can redirect them to the landing queue.
  if (isPastorOnlyUser(user)) {
    if (path === "/dashboard") {
      return true;
    }
    const onSurface = PASTOR_SURFACE_PATHS.some(
      (surface) => path === surface || path.startsWith(`${surface}/`),
    );
    if (!onSurface && !isPastorClubPath(path)) {
      return false;
    }
  }

  const access = resolveNavAccessForPath(path);
  if (!access) {
    return false;
  }

  return evaluateAccess(subject, access);
}
