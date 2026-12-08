import { describe, expect, it } from "vitest";
import type { UserClassEnrollment } from "@/lib/api/user-formative-progress";
import { investitureSheetStates, pickCurrentClass } from "./current-class";

function enrollment(overrides: Partial<UserClassEnrollment>): UserClassEnrollment {
  return {
    enrollment_id: 1,
    user_id: "u",
    class_id: 1,
    ecclesiastical_year_id: 1,
    enrollment_date: "2026-02-01",
    investiture_status: "IN_PROGRESS",
    investiture_date: null,
    validated_at: null,
    active: true,
    classes: { class_id: 1, name: "Amigo", description: null, asset_code: "CQ-01", club_types: null },
    ecclesiastical_year: { start_date: "2026-01-01", end_date: "2026-12-31" },
    ...overrides,
  };
}

describe("pickCurrentClass", () => {
  it("uses the detail's current enrollment and borrows the logo and year from the list", () => {
    const result = pickCurrentClass(
      {
        enrollment_id: 2,
        class_id: 2,
        class_name: "Compañero",
        ecclesiastical_year_id: 1,
        investiture_status: "CLUB_APPROVED",
      },
      [
        enrollment({ enrollment_id: 1 }),
        enrollment({ enrollment_id: 2, classes: { class_id: 2, name: "Compañero", description: null, asset_code: "CQ-02", club_types: null } }),
      ],
    );
    expect(result).toMatchObject({ className: "Compañero", assetCode: "CQ-02", status: "CLUB_APPROVED" });
    expect(result?.year).not.toBeNull();
  });

  it("still answers when the enrollments list failed to load", () => {
    const result = pickCurrentClass(
      { enrollment_id: 2, class_id: 2, class_name: "Compañero", ecclesiastical_year_id: 1, investiture_status: "INVESTIDO" },
      null,
    );
    expect(result).toMatchObject({ className: "Compañero", assetCode: null, year: null, status: "INVESTIDO" });
  });

  it("falls back to the latest active enrollment", () => {
    const result = pickCurrentClass(null, [
      enrollment({ enrollment_id: 1, enrollment_date: "2025-02-01", investiture_status: "INVESTIDO" }),
      enrollment({ enrollment_id: 2, enrollment_date: "2026-02-01" }),
      enrollment({ enrollment_id: 3, enrollment_date: "2027-02-01", active: false }),
    ]);
    expect(result?.enrollmentId).toBe(2);
  });

  it("is null without any class", () => {
    expect(pickCurrentClass(null, [])).toBeNull();
    expect(pickCurrentClass(undefined, null)).toBeNull();
  });
});

describe("investitureSheetStates", () => {
  it("lists the whole path in order", () => {
    expect(investitureSheetStates("IN_PROGRESS")).toEqual([
      "IN_PROGRESS",
      "SUBMITTED_FOR_VALIDATION",
      "CLUB_APPROVED",
      "COORDINATOR_APPROVED",
      "FIELD_APPROVED",
      "INVESTIDO",
    ]);
  });

  it("a rejection shows where it branches off", () => {
    expect(investitureSheetStates("REJECTED")).toEqual([
      "IN_PROGRESS",
      "SUBMITTED_FOR_VALIDATION",
      "REJECTED",
    ]);
  });

  it("keeps an off-path current state visible", () => {
    expect(investitureSheetStates("EXPIRED").at(-1)).toBe("EXPIRED");
  });
});
