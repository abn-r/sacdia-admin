import type { AdminUser } from "@/lib/api/admin-users";
import { isPlainMemberRole } from "@/lib/clubs/detail-members";

/**
 * System (global) roles worth showing. The base role every account holds says
 * nothing, so the column leaves it out (`isPlainMemberRole` covers it).
 */
export function systemRolesOf(user: Pick<AdminUser, "global_roles">): string[] {
  return (user.global_roles ?? []).filter((role) => !isPlainMemberRole(role));
}

export type UserPosition =
  | { kind: "office"; role: string }
  | { kind: "class"; name: string; assetCode: string | null }
  | null;

/**
 * "Cargo o clase": the office of the main active club assignment (the list
 * already orders assignments by rank), else the current class, else nothing.
 * A pending assignment is not an office yet.
 */
export function positionOf(
  user: Pick<AdminUser, "club_assignments" | "current_class">,
): UserPosition {
  const office = (user.club_assignments ?? []).find(
    (assignment) =>
      assignment?.status !== "pending" &&
      Boolean(assignment?.role_name?.trim()) &&
      !isPlainMemberRole(assignment.role_name),
  );
  if (office?.role_name) {
    return { kind: "office", role: office.role_name.trim() };
  }
  const className = user.current_class?.name?.trim();
  if (className) {
    return { kind: "class", name: className, assetCode: user.current_class?.asset_code ?? null };
  }
  return null;
}
