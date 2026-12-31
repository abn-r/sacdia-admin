import type { StatusIntent } from "@/components/ui/status-badge";

/**
 * The one current state of an account, never a pile of flags. Precedence
 * (mockup `statusOf`): Desactivada > Invitación pendiente > Post-registro n de 3
 * > Consentimiento sin verificar > Activa.
 *
 * The list endpoint does not carry `invitation_pending` nor guardianships, so
 * the list only reaches `inactive`, `postRegistration` and `active`; the
 * profile passes every input.
 */
export type UserStatusKey =
  | "inactive"
  | "invitationPending"
  | "postRegistration"
  | "consentPending"
  | "active";

export type UserStatus = {
  key: UserStatusKey;
  intent: StatusIntent;
  /** Steps done out of 3; only for `postRegistration`. */
  step?: number;
};

export type UserStatusInput = {
  /** `false` is deactivated; absent counts as active (same as the list rows today). */
  active?: boolean | null;
  invitationPending?: boolean | null;
  postRegistration?: {
    complete?: boolean | null;
    profile_picture_complete?: boolean | null;
    personal_info_complete?: boolean | null;
    club_selection_complete?: boolean | null;
  } | null;
  consentPending?: boolean | null;
};

export const POST_REGISTRATION_STEPS_TOTAL = 3;

/** Steps done out of 3, or null when the account has no post-registration to walk. */
export function postRegistrationProgress(
  post: UserStatusInput["postRegistration"],
): number | null {
  if (!post) return null;
  if (post.complete === true) return POST_REGISTRATION_STEPS_TOTAL;
  return [
    post.profile_picture_complete,
    post.personal_info_complete,
    post.club_selection_complete,
  ].filter((done) => done === true).length;
}

export function resolveUserStatus(input: UserStatusInput): UserStatus {
  if (input.active === false) return { key: "inactive", intent: "neutral" };
  if (input.invitationPending === true) return { key: "invitationPending", intent: "info" };
  const step = postRegistrationProgress(input.postRegistration);
  if (step !== null && step < POST_REGISTRATION_STEPS_TOTAL) {
    return { key: "postRegistration", intent: "warning", step };
  }
  if (input.consentPending === true) return { key: "consentPending", intent: "warning" };
  return { key: "active", intent: "success" };
}

/** "on" = ready, "todo" = something to complete, "off" = no access (summary cell chip). */
export function userStatusGroup(status: UserStatus): "on" | "todo" | "off" {
  if (status.key === "active") return "on";
  if (status.key === "inactive") return "off";
  return "todo";
}
