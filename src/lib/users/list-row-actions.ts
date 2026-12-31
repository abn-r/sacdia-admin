/**
 * Which "⋯" actions a row of the users list offers. Pure: the component feeds
 * it the actor's capabilities, so only what the API supports AND the actor may
 * do is shown.
 */

export type UserRowActionCaps = {
  /** `users.view_detail` */
  canViewDetail: boolean;
  /** `users.create` (also gates POST /admin/users/:id/invitation) */
  canCreate: boolean;
  /** `users.update_admin` (PATCH /admin/users/:id) */
  canUpdateAdmin: boolean;
};

export type UserRowActionSubject = {
  active?: boolean | null;
  /** Row has an email; a minor or family profile has none and cannot be invited. */
  hasEmail?: boolean | null;
  isDeleted?: boolean | null;
  /** The viewer's own row: the backend refuses self-deactivation, so it is never offered. */
  isSelf?: boolean | null;
  /** `post_registration.complete`; `null`/`undefined` when the list did not say. */
  postRegistrationComplete?: boolean | null;
};

export type UserRowActionFlags = {
  view: boolean;
  resendInvitation: boolean;
  deactivate: boolean;
};

export function resolveUserRowActions(
  user: UserRowActionSubject,
  caps: UserRowActionCaps,
): UserRowActionFlags {
  const deleted = user.isDeleted === true;
  const active = user.active !== false;
  return {
    view: caps.canViewDetail,
    // The list does not carry `invitation_pending` (only the detail does). An
    // invitation needs an email (the API answers 400
    // ADMIN_USER_INVITATION_NOT_APPLICABLE without one) and can only be pending
    // while post-registration is incomplete, so that is the narrowest safe
    // superset; the API answers 409 for the rest.
    resendInvitation:
      caps.canCreate &&
      !deleted &&
      active &&
      user.hasEmail === true &&
      user.postRegistrationComplete !== true,
    deactivate: caps.canUpdateAdmin && !deleted && active && user.isSelf !== true,
  };
}

export type ResendInvitationFailure =
  | "notApplicable"
  | "alreadyAccepted"
  | "cooldown"
  | "unavailable"
  | "forbidden"
  | "notFound"
  | "generic";

/**
 * Maps the resend endpoint's failures to a message key: 400
 * `ADMIN_USER_INVITATION_NOT_APPLICABLE` (no email: minor or family profile),
 * 403 (the target's tier is equal or above the actor's), 404, 409, 429, 503.
 */
export function resendInvitationFailure(
  status: number | null | undefined,
  code?: string,
): ResendInvitationFailure {
  if (code === "ADMIN_USER_INVITATION_NOT_APPLICABLE") return "notApplicable";
  if (code === "GUARD_PERMISSION_DENIED") return "forbidden";
  switch (status) {
    case 409:
      return "alreadyAccepted";
    case 429:
      return "cooldown";
    case 503:
      return "unavailable";
    case 403:
      return "forbidden";
    case 404:
      return "notFound";
    default:
      return "generic";
  }
}
