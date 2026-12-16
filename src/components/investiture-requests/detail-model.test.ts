import { describe, expect, it } from "vitest";
import type { InvestitureRequestPerson } from "@/lib/api/investiture-requests";
import {
  classGroups,
  classOrderKey,
  deciderOf,
  pendingSubline,
  resolvedShared,
  sharedValue,
  windowMeter,
} from "./detail-model";

function person(overrides: Partial<InvestitureRequestPerson>): InvestitureRequestPerson {
  return {
    person_id: "p",
    user_id: "u",
    user_name: "Persona",
    class_id: 1,
    class_name: "Amigo",
    section_name: null,
    enrollment_id: 1,
    investiture_date: "2026-12-16",
    status: "PENDING",
    can_authorize: true,
    authorization_comment: null,
    rejection_reason: null,
    system_reason: null,
    resolution_code: null,
    resolved_by_id: null,
    resolved_by_name: null,
    date_changed_by_id: null,
    date_changed_at: null,
    ...overrides,
  };
}

describe("class strip", () => {
  it("orders Aventureros, Conquistadores and Guías Mayores by class and counts what is left", () => {
    const groups = classGroups([
      person({ class_name: "Guía Mayor" }),
      person({ class_name: "Explorador", status: "INVESTED" }),
      person({ class_name: "Amigo" }),
      person({ class_name: "Amigo", status: "INVESTED" }),
      person({ class_name: "Corderitos" }),
      person({ class_name: "Clase rara" }),
    ]);
    expect(groups.map((group) => group.name)).toEqual([
      "Corderitos",
      "Amigo",
      "Explorador",
      "Guía Mayor",
      "Clase rara",
    ]);
    expect(groups.find((group) => group.name === "Amigo")).toMatchObject({ total: 2, pending: 1 });
    expect(groups.find((group) => group.name === "Explorador")).toMatchObject({ total: 1, pending: 0 });
  });

  it("keys a class by its asset code", () => {
    expect(classOrderKey("Guía")).toBe("CQ-06");
    expect(classOrderKey(null)).toBe("ZZ-");
  });
});

describe("pendingSubline", () => {
  it("names the date they all share and how far it is", () => {
    expect(pendingSubline([person({}), person({})], "2026-12-15")).toEqual({
      kind: "one",
      date: "2026-12-16",
      offset: 1,
    });
    expect(pendingSubline([person({ investiture_date: "2026-12-10" })], "2026-12-15")).toMatchObject({
      kind: "one",
      offset: -5,
    });
  });

  it("counts the dates when they differ", () => {
    expect(
      pendingSubline([person({}), person({ investiture_date: "2026-12-19" })], "2026-12-15"),
    ).toEqual({ kind: "many", count: 2 });
  });
});

describe("resolvedShared", () => {
  const base = { status: "INVESTED" as const, resolved_by_id: "pas", resolved_by_name: "Ptr. Ruiz" };

  it("shares the investiture date and the decider with the day", () => {
    const shared = resolvedShared(
      [
        person({ ...base, resolved_at: "2026-11-10T12:00:00.000Z", investiture_date: "2026-11-14" }),
        person({ ...base, resolved_at: "2026-11-10T15:00:00.000Z", investiture_date: "2026-11-14" }),
      ],
      "me",
    );
    expect(shared.date).toBe("2026-11-14");
    expect(shared.decider).toEqual({ kind: "person", name: "Ptr. Ruiz", day: "2026-11-10" });
  });

  it("shares nothing when they differ, and never with a single person", () => {
    const shared = resolvedShared(
      [
        person({ ...base, resolved_at: "2026-11-10T12:00:00.000Z" }),
        person({ ...base, resolved_at: "2026-11-11T12:00:00.000Z", investiture_date: "2026-11-15" }),
      ],
      "me",
    );
    expect(shared).toEqual({ date: null, decider: null });
    expect(resolvedShared([person({ ...base })], "me")).toEqual({ date: null, decider: null });
  });

  it("tells «tú» from someone else and the system from a person", () => {
    expect(deciderOf(person({ ...base, resolved_by_id: "me" }), "me").kind).toBe("you");
    expect(deciderOf(person({ status: "REJECTED_BY_SYSTEM" }), "me").kind).toBe("system");
    expect(deciderOf(person({ status: "REMOVED" }), "me").kind).toBe("removed");
    expect(deciderOf(person({ status: "CLOSED_YEAR" }), "me").kind).toBe("closedYear");
    expect(deciderOf(person({ status: "INVESTED" }), "me").kind).toBe("somebody");
  });
});

describe("sharedValue", () => {
  it("needs the minimum of items", () => {
    expect(sharedValue(["a"], (v) => v)).toBe("a");
    expect(sharedValue(["a"], (v) => v, 2)).toBeNull();
    expect(sharedValue(["a", "b"], (v) => v)).toBeNull();
  });
});

describe("windowMeter", () => {
  it("fills at the true ratio of elapsed over total days", () => {
    expect(windowMeter("2026-12-01", "2026-12-20", "2026-12-15")).toEqual({
      total: 19,
      elapsed: 14,
      ratio: 14 / 19,
    });
  });

  it("never goes beyond the ends", () => {
    expect(windowMeter("2026-12-01", "2026-12-20", "2027-01-05").ratio).toBe(1);
    expect(windowMeter("2026-12-10", "2026-12-20", "2026-12-01")).toMatchObject({ elapsed: 0, ratio: 0 });
  });

  it("copes with a one-day window", () => {
    expect(windowMeter("2026-12-15", "2026-12-15", "2026-12-15").ratio).toBe(1);
    expect(windowMeter("2026-12-15", "2026-12-15", "2026-12-14").ratio).toBe(0);
  });
});
