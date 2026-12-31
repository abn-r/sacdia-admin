import { SUPER_ADMIN_ROLE } from "@/lib/auth/roles";
import type { Role } from "@/lib/rbac/types";

export function isProtectedRole(role: Pick<Role, "role_name"> | null | undefined): boolean {
  return role?.role_name === SUPER_ADMIN_ROLE;
}

export function activePermissionIds(role: Role | null | undefined): string[] {
  if (!role?.role_permissions) {
    return [];
  }

  return role.role_permissions
    .filter((assignment) => assignment.active !== false)
    .map((assignment) => assignment.permission_id)
    .filter(Boolean);
}
