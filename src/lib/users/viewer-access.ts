import { hasCapability } from "@/lib/auth/permission-utils";
import { ASSISTANT_ADMIN_ROLE } from "@/lib/auth/roles";
import { canCapability } from "@/lib/auth/screen-catalog";
import type { AuthUser } from "@/lib/auth/types";

/**
 * Why the password / two-step / sessions rows are replaced by one explanation.
 * `territory`: the viewer lacks `users:update_admin` (field, union, division).
 */
export type AccountSecurityBlockReason = "self" | "outranked" | "territory";

/**
 * What the viewer gets for the account security rows of a profile:
 * - `none`: a family profile has no account of its own, nothing to manage.
 * - `blocked`: one explanatory row, never the controls.
 * - `manage`: password reset, two-step reset and close sessions.
 */
export type AccountSecurityAccess =
  | { kind: "none" }
  | { kind: "blocked"; reason: AccountSecurityBlockReason }
  | { kind: "manage" };

/** What the viewer needs to know about the profile being opened. */
export type UserDetailTarget = {
  /** Global (system) roles the target holds (`global_roles` of the detail payload). */
  globalRoles?: readonly string[];
  /** A dependent profile: no own account, the guardian signs in for the person. */
  familyProfile?: boolean;
};

/** What the viewer may see and do on a profile, from the backend capabilities (never from role names). */
export type UserDetailViewer = {
  /** `GET /admin/rbac/users/:id/roles` answers 403 to territory roles: they get no roles group. */
  canSeeRoles: boolean;
  /** Assign / remove global roles: super-admin only (`rbac.mutate_global_roles`). */
  canMutateRoles: boolean;
  /** Activate / deactivate: `users:update_admin`, never on the viewer's own account. */
  canChangeActive: boolean;
  /** Admin, assistant-admin and super-admin only. */
  canSeeHistory: boolean;
  /** Same capability as creating the user. */
  canResendInvitation: boolean;
  /** `PATCH /users/:id` (`users:update_profile`). */
  canEditProfile: boolean;
  /** `PUT /users/:id/allergies|diseases|medicines` (`health.update`). */
  canEditHealth: boolean;
  /** Password, two-step verification and sessions. */
  security: AccountSecurityAccess;
  isSelf: boolean;
};

/**
 * Mirrors backend `assertCanManageUserAccount`: the actor needs
 * `users:update_admin` and must be able to create every global role the target
 * holds (`assignable_global_roles`), plus `assistant-admin` for a super-admin.
 * A peer, a higher tier and the own account answer 403, so none of them get the
 * controls.
 */
export function resolveAccountSecurity(
  actor: AuthUser | null | undefined,
  targetUserId: string,
  target: UserDetailTarget = {},
): AccountSecurityAccess {
  if (target.familyProfile) return { kind: "none" };
  if (!canCapability(actor, "users", "update_admin")) {
    return { kind: "blocked", reason: "territory" };
  }
  if (actor?.id === targetUserId) return { kind: "blocked", reason: "self" };

  const manageable = new Set(actor?.authorization?.assignable_global_roles ?? []);
  if (hasCapability(actor, "rbac.mutate_global_roles")) {
    manageable.add(ASSISTANT_ADMIN_ROLE);
  }
  const outranks = (target.globalRoles ?? []).every((role) => manageable.has(role));
  return outranks ? { kind: "manage" } : { kind: "blocked", reason: "outranked" };
}

export function resolveUserDetailViewer(
  actor: AuthUser | null | undefined,
  targetUserId: string,
  target: UserDetailTarget = {},
): UserDetailViewer {
  const isSelf = actor?.id === targetUserId;
  const canSeeRoles = canCapability(actor, "users", "roles.read");
  return {
    canSeeRoles,
    canMutateRoles: canSeeRoles && canCapability(actor, "users", "roles.mutate_global"),
    canChangeActive: canCapability(actor, "users", "update_admin") && !isSelf,
    canSeeHistory: canCapability(actor, "users", "history.read"),
    canResendInvitation: canCapability(actor, "users", "create"),
    canEditProfile: canCapability(actor, "users", "update_profile"),
    canEditHealth: canCapability(actor, "users", "health.update"),
    security: resolveAccountSecurity(actor, targetUserId, target),
    isSelf,
  };
}
