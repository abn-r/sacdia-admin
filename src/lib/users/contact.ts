import type {
  AdminGuardianshipAsDependent,
  AdminGuardianships,
} from "@/lib/api/admin-users";

/** Age under which a person is a minor (the app's guardian rules start from the same line). */
export const MINOR_AGE_LIMIT = 18;

export type UserMainGuardian = {
  name: string;
  relationship: string | null;
  email: string | null;
  consentPending: boolean;
};

function isLive(row: AdminGuardianshipAsDependent): boolean {
  return row.consent_status !== "revoked" && row.revoked_at === null;
}

function guardianName(row: AdminGuardianshipAsDependent): string | null {
  return row.guardian?.display_name || row.external_name || row.custodian_club?.name || null;
}

/** The primary live guardian (or the first live one), or null when there is none or it is unreadable. */
export function mainGuardianOf(
  guardianships: AdminGuardianships | null | undefined,
): UserMainGuardian | null {
  const rows = (guardianships?.as_dependent ?? []).filter(isLive);
  const row = rows.find((candidate) => candidate.is_primary) ?? rows[0];
  if (!row) return null;
  const name = guardianName(row);
  if (!name) return null;
  return {
    name,
    relationship: row.relationship_type_name,
    email: row.guardian?.email ?? null,
    consentPending: row.consent_status !== "verified",
  };
}

/** True when any live guardianship still waits for the consent to be verified. */
export function hasPendingConsent(guardianships: AdminGuardianships | null | undefined): boolean {
  return (guardianships?.as_dependent ?? []).some(
    (row) => isLive(row) && row.consent_status === "pending",
  );
}

/** A family profile: no account of its own, the guardian signs in for the person. */
export function isFamilyProfile(guardianships: AdminGuardianships | null | undefined): boolean {
  return guardianships?.dependent_profile != null;
}

export function isMinorAge(age: number | null): boolean {
  return age !== null && age < MINOR_AGE_LIMIT;
}

/**
 * How to reach a person. With an email it is the email. Without one (a minor or
 * a family profile) it is the main guardian, never a dash. The list endpoint
 * carries no guardianships, so there it falls back to `no_email_only`.
 */
export type UserContact =
  | { kind: "email"; email: string }
  | { kind: "guardian"; guardian: UserMainGuardian }
  | { kind: "no_email_only" };

export function resolveUserContact(
  email: string | null | undefined,
  guardianships?: AdminGuardianships | null,
): UserContact {
  const trimmed = email?.trim();
  if (trimmed) return { kind: "email", email: trimmed };
  const guardian = mainGuardianOf(guardianships);
  return guardian ? { kind: "guardian", guardian } : { kind: "no_email_only" };
}
