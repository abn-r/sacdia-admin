import { getApiErrorCode } from "@/lib/api/action-error";
import { ApiError } from "@/lib/api/client";

/** Keys under `people.userDetail.actionErrors`. */
export type UserActionErrorKey =
  | "outranked"
  | "selfDeactivate"
  | "invitationNotApplicable"
  | "mfaNotEnabled"
  | "noCredential"
  | "weakPassword"
  | "forbidden"
  | "notFound"
  | "generic";

/**
 * Message of a failed account action (activate, deactivate, resend invitation, reset two-step).
 * `GUARD_PERMISSION_DENIED` here is the tier rule: the target holds a role
 * equal to or above the actor's. `ADMIN_USER_CANNOT_DEACTIVATE_SELF` is the
 * backend refusing to lock yourself out.
 */
export function userActionErrorKey(error: unknown): UserActionErrorKey {
  const code = getApiErrorCode(error);
  if (code === "ADMIN_USER_CANNOT_DEACTIVATE_SELF") return "selfDeactivate";
  if (code === "ADMIN_USER_INVITATION_NOT_APPLICABLE") return "invitationNotApplicable";
  if (code === "ADMIN_USER_MFA_NOT_ENABLED") return "mfaNotEnabled";
  if (code === "GUARD_PERMISSION_DENIED") return "outranked";
  if (error instanceof ApiError) {
    if (error.status === 403) return "forbidden";
    if (error.status === 404) return "notFound";
  }
  return "generic";
}

/**
 * Message of a failed password reset. On `POST /admin/users/:id/password`
 * `ADMIN_USER_PASSWORD_NOT_SET` (409) means the person has no password (they
 * sign in with Google or Apple), and a 400 is the password rule; every other
 * failure reads as in `userActionErrorKey`.
 */
export function passwordActionErrorKey(error: unknown): UserActionErrorKey {
  if (getApiErrorCode(error) === "ADMIN_USER_PASSWORD_NOT_SET") return "noCredential";
  if (error instanceof ApiError && error.status === 400) return "weakPassword";
  return userActionErrorKey(error);
}
