import { describe, expect, it } from "vitest";
import type { AdminGuardianshipAsDependent, AdminGuardianships } from "@/lib/api/admin-users";
import {
  hasPendingConsent,
  isFamilyProfile,
  isMinorAge,
  mainGuardianOf,
  resolveUserContact,
} from "./contact";

function row(overrides: Partial<AdminGuardianshipAsDependent> = {}): AdminGuardianshipAsDependent {
  return {
    guardianship_id: "g1",
    guardian: { user_id: "u9", display_name: "Marta Ríos", email: "marta@example.com" },
    custodian_club: null,
    external_name: null,
    relationship_type_name: "Madre",
    is_primary: true,
    is_custodian: false,
    consent_status: "verified",
    verification_method: null,
    verified_at: null,
    verified_by: null,
    evidence_uploaded: false,
    is_test_data: false,
    created_at: null,
    revoked_at: null,
    revoked_reason: null,
    ...overrides,
  };
}

function family(rows: AdminGuardianshipAsDependent[], profile = true): AdminGuardianships {
  return {
    as_dependent: rows,
    as_guardian: [],
    dependent_profile: profile
      ? {
          created_at: null,
          created_by_user_id: null,
          frozen_at: null,
          purge_after: null,
          majority_notice_sent_at: null,
          released_at: null,
          release_deadline_at: null,
          release_accepted_at: null,
          release_completed_at: null,
          release_source: null,
          frozen_reason: null,
        }
      : null,
  };
}

describe("resolveUserContact", () => {
  it("uses the email when there is one", () => {
    expect(resolveUserContact(" ana@example.com ", family([row()]))).toEqual({
      kind: "email",
      email: "ana@example.com",
    });
  });

  it("a minor without email shows the main guardian, never a dash", () => {
    const contact = resolveUserContact(null, family([row({ is_primary: false, guardian: { user_id: "x", display_name: "Otro", email: null } }), row()]));
    expect(contact).toEqual({
      kind: "guardian",
      guardian: {
        name: "Marta Ríos",
        relationship: "Madre",
        email: "marta@example.com",
        consentPending: false,
      },
    });
  });

  it("falls back to the list shape when guardianships are not available", () => {
    expect(resolveUserContact(null)).toEqual({ kind: "no_email_only" });
    expect(resolveUserContact("", null)).toEqual({ kind: "no_email_only" });
  });

  it("names club custody and external guardians", () => {
    const custody = row({ guardian: null, custodian_club: { club_id: 1, name: "Club Orión" } });
    expect(mainGuardianOf(family([custody]))?.name).toBe("Club Orión");
    const external = row({ guardian: null, external_name: "Tía Rosa" });
    expect(mainGuardianOf(family([external]))?.name).toBe("Tía Rosa");
  });

  it("ignores revoked guardianships", () => {
    expect(mainGuardianOf(family([row({ consent_status: "revoked", revoked_at: "2026-01-01" })]))).toBeNull();
  });
});

describe("consent and profile marks", () => {
  it("flags a pending consent on a live guardianship only", () => {
    expect(hasPendingConsent(family([row({ consent_status: "pending" })]))).toBe(true);
    expect(hasPendingConsent(family([row({ consent_status: "verified" })]))).toBe(false);
    expect(hasPendingConsent(family([row({ consent_status: "pending", revoked_at: "2026-01-01" })]))).toBe(false);
    expect(hasPendingConsent(null)).toBe(false);
  });

  it("detects family profiles and minors", () => {
    expect(isFamilyProfile(family([], true))).toBe(true);
    expect(isFamilyProfile(family([], false))).toBe(false);
    expect(isMinorAge(17)).toBe(true);
    expect(isMinorAge(18)).toBe(false);
    expect(isMinorAge(null)).toBe(false);
  });
});
