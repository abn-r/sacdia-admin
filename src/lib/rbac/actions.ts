"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { ApiError } from "@/lib/api/client";
import { getActionErrorMessage } from "@/lib/api/action-error";
import type {
  DirectGrant,
  Paginated,
  RbacActionState,
  RoleHistoryEntry,
  RoleHolder,
} from "@/lib/rbac/types";
import { isRoleNameValidationError, validateRoleName } from "@/lib/rbac/role-name";
import {
  assignPermissionToUser,
  createRole,
  deactivateRole,
  listDirectGrants,
  listRoleHistory,
  listRoleHolders,
  removePermissionFromUser,
  syncRolePermissions,
} from "@/lib/rbac/service";
import { requireCapability } from "@/lib/auth/require-capability";
import type { AuthUser } from "@/lib/auth/types";

const ROLES_PATH = "/dashboard/configuration/roles";

/**
 * Every write in `/admin/rbac/*` is `rbac.manage` + `permissions:assign`
 * (the `manage` verb of the roles / permissions screens).
 */
async function requireRbacManager(
  screenId: "admin-system-roles" | "admin-system-permissions",
): Promise<AuthUser | RbacActionState> {
  const gate = await requireCapability(screenId, "manage");
  if (gate.ok) {
    return gate.user;
  }
  const t = await getTranslations("rbac");
  return { error: t("errors.forbidden_super_admin") };
}

function isForbidden(
  value: AuthUser | RbacActionState,
): value is RbacActionState {
  return "error" in value && typeof value.error === "string";
}

// ─── Role CRUD Actions ──────────────────────────────────────

export async function createRoleAction(
  _: RbacActionState,
  formData: FormData,
): Promise<RbacActionState> {
  const gate = await requireRbacManager("admin-system-roles");
  if (isForbidden(gate)) {
    return gate;
  }
  const t = await getTranslations("rbac");

  const roleName = String(formData.get("role_name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const roleCategory = String(formData.get("role_category") ?? "").trim();
  const permissionIdsRaw = formData.get("permission_ids");
  const permissionIds: string[] = permissionIdsRaw
    ? String(permissionIdsRaw).split(",").filter(Boolean)
    : [];

  const roleNameError = validateRoleName(roleName);
  if (roleNameError) {
    return {
      error: t(`validation.role_name_${roleNameError}`),
      field: "role_name",
    };
  }

  if (description.length < 10) {
    return { error: t("validation.description_min_length") };
  }

  if (description.length > 500) {
    return { error: t("validation.description_max_length") };
  }

  if (!["GLOBAL", "CLUB"].includes(roleCategory)) {
    return { error: t("validation.role_category_invalid") };
  }

  let createdId: string | undefined;
  try {
    const created = await createRole({
      role_name: roleName,
      description,
      role_category: roleCategory as "GLOBAL" | "CLUB",
      permission_ids: permissionIds.length > 0 ? permissionIds : undefined,
    });
    createdId = created?.role_id;
  } catch (error) {
    // Backend DTO validation about the name: show our localized message on the field.
    if (isRoleNameValidationError(error)) {
      return { error: t("validation.role_name_format"), field: "role_name" };
    }
    return {
      error: getActionErrorMessage(error, t("errors.create_role_failed"), {
        endpointLabel: "/rbac/roles",
      }),
    };
  }

  // No revalidatePath: it refetches the list while the modal is still open over
  // `?role=…`, which makes Next reload the empty form. The modal refreshes on close.
  return { ok: true, ...(createdId ? { roleId: createdId } : {}) };
}

export type DeactivateRoleResult = {
  error?: string;
  /** The role still has people: how many, when the API said so (409). */
  blocked?: { usersCount: number | null };
};

function conflictUsersCount(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const payload = error.payload as
    | { users_count?: unknown; details?: { users_count?: unknown }; message?: unknown }
    | null
    | undefined;
  for (const value of [payload?.users_count, payload?.details?.users_count]) {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.floor(value);
  }
  const text = `${error.message} ${typeof payload?.message === "string" ? payload.message : ""}`;
  const match = /(\d+)\s+(?:user|persona|people)/i.exec(text);
  return match?.[1] ? Number.parseInt(match[1], 10) : null;
}

/** A 409 means people still hold the role: nothing is deactivated and the caller shows the count. */
export async function deactivateRoleAction(
  roleId: string,
): Promise<DeactivateRoleResult> {
  const gate = await requireRbacManager("admin-system-roles");
  if (isForbidden(gate)) {
    return gate;
  }
  const t = await getTranslations("rbac");

  try {
    await deactivateRole(roleId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return { blocked: { usersCount: conflictUsersCount(error) } };
    }
    return {
      error: getActionErrorMessage(error, t("errors.deactivate_role_failed"), {
        endpointLabel: `/rbac/roles/${roleId}`,
      }),
    };
  }

  revalidatePath(ROLES_PATH);
  return {};
}

/**
 * Replaces the full permission set of a role in one `PUT` (reviewed edit of the
 * role screen). The server protects super-admin (403 RBAC_ROLE_PROTECTED).
 */
export async function setRolePermissionsAction(
  roleId: string,
  permissionIds: string[],
): Promise<RbacActionState> {
  const gate = await requireRbacManager("admin-system-roles");
  if (isForbidden(gate)) {
    return gate;
  }
  const t = await getTranslations("rbac");

  if (!roleId) {
    return { error: t("errors.sync_permissions_failed") };
  }

  try {
    await syncRolePermissions(roleId, Array.from(new Set(permissionIds)));
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.sync_permissions_failed"), {
        endpointLabel: `/rbac/roles/${roleId}/permissions`,
      }),
    };
  }

  revalidatePath(ROLES_PATH);
  return { ok: true };
}

// ─── Lectura por rol y permisos sueltos ─────────────────────

export type ReadResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function readResult<T>(run: () => Promise<T>, fallback: string): Promise<ReadResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    return { ok: false, error: getActionErrorMessage(error, fallback) };
  }
}

export async function getRoleHoldersAction(
  roleId: string,
  query: { q?: string; page?: number; limit?: number },
): Promise<ReadResult<Paginated<RoleHolder>>> {
  const t = await getTranslations("rbac");
  return readResult(() => listRoleHolders(roleId, query), t("errors.load_holders_failed"));
}

export async function getRoleHistoryAction(
  roleId: string,
  query: { page?: number; limit?: number },
): Promise<ReadResult<Paginated<RoleHistoryEntry>>> {
  const t = await getTranslations("rbac");
  return readResult(() => listRoleHistory(roleId, query), t("errors.load_history_failed"));
}

export async function listDirectGrantsAction(query: {
  q?: string;
  page?: number;
  limit?: number;
}): Promise<ReadResult<Paginated<DirectGrant>>> {
  const t = await getTranslations("rbac");
  return readResult(() => listDirectGrants(query), t("errors.load_direct_failed"));
}

export async function grantUserPermissionAction(
  userId: string,
  permissionId: string,
): Promise<RbacActionState> {
  const gate = await requireRbacManager("admin-system-permissions");
  if (isForbidden(gate)) {
    return gate;
  }
  const t = await getTranslations("rbac");
  if (!userId) return { error: t("validation.user_id_required") };
  if (!permissionId) return { error: t("validation.permission_required") };
  try {
    await assignPermissionToUser(userId, permissionId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.assign_permission_failed"), {
        endpointLabel: `/rbac/users/${userId}/permissions`,
      }),
    };
  }
  revalidatePath(ROLES_PATH);
  return { ok: true };
}

export async function revokeUserPermissionAction(
  userId: string,
  permissionId: string,
): Promise<RbacActionState> {
  const gate = await requireRbacManager("admin-system-permissions");
  if (isForbidden(gate)) {
    return gate;
  }
  const t = await getTranslations("rbac");
  try {
    await removePermissionFromUser(userId, permissionId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.remove_permission_failed"), {
        endpointLabel: `/rbac/users/${userId}/permissions/${permissionId}`,
      }),
    };
  }
  revalidatePath(ROLES_PATH);
  return { ok: true };
}
