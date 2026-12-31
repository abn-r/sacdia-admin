/**
 * Policy for a NEW password. Mirrors the backend `NEW_PASSWORD_COMPLEXITY`
 * (sacdia-backend/src/auth/password-policy.ts) so the form never sends a
 * password the API rejects.
 */
export const NEW_PASSWORD_MIN_LENGTH = 12;
export const NEW_PASSWORD_MAX_LENGTH = 128;
/** Special: anything that is not a letter, combining mark, number or whitespace. */
export const NEW_PASSWORD_SPECIAL = /[^\p{L}\p{M}\p{N}\s]/u;

export type PasswordPolicyIssue =
  | "required"
  | "min_length"
  | "max_length"
  | "uppercase"
  | "lowercase"
  | "number"
  | "special";

/** First rule the password breaks, or `null` when it is valid. */
export function checkNewPassword(value: string): PasswordPolicyIssue | null {
  if (!value) return "required";
  if (value.length < NEW_PASSWORD_MIN_LENGTH) return "min_length";
  if (value.length > NEW_PASSWORD_MAX_LENGTH) return "max_length";
  if (!/[A-Z]/.test(value)) return "uppercase";
  if (!/[a-z]/.test(value)) return "lowercase";
  if (!/[0-9]/.test(value)) return "number";
  if (!NEW_PASSWORD_SPECIAL.test(value)) return "special";
  return null;
}

export type PasswordRequirementId = "length" | "case" | "number" | "special";

export interface PasswordRequirement {
  id: PasswordRequirementId;
  met: boolean;
}

/**
 * Checklist shown while the person types. Same rules as `checkNewPassword`,
 * grouped the way the form words them (upper and lower case are one line).
 */
export function passwordRequirements(value: string): PasswordRequirement[] {
  return [
    {
      id: "length",
      met: value.length >= NEW_PASSWORD_MIN_LENGTH && value.length <= NEW_PASSWORD_MAX_LENGTH,
    },
    { id: "case", met: /[A-Z]/.test(value) && /[a-z]/.test(value) },
    { id: "number", met: /[0-9]/.test(value) },
    { id: "special", met: NEW_PASSWORD_SPECIAL.test(value) },
  ];
}
