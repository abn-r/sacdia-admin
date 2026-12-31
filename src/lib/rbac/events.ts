/**
 * Fired on `window` with the new role's id when it is created in the route
 * modal, so the list underneath (still mounted) opens it.
 */
export const ROLE_CREATED_EVENT = "sacdia:role-created";

export function notifyRoleCreated(roleId: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<string>(ROLE_CREATED_EVENT, { detail: roleId }));
  }
}
