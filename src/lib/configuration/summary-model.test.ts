import { describe, expect, it } from "vitest";

import type { DistrictPastor, DistrictPastorList } from "@/lib/api/investiture-field-config";

import {
  districtNeedsPastor,
  pastorWarnCount,
  summarizeInvestiture,
  type FieldInvestitureData,
} from "./summary-model";

const pastor = (can_authorize: boolean): DistrictPastor => ({
  districlub_type_id: 1,
  user_id: Math.random().toString(),
  can_authorize,
});

const list = (...pastors: DistrictPastor[]): DistrictPastorList => ({
  districlub_type_id: 1,
  slots: 2,
  can_assign: false,
  pastors,
});

const field = (overrides: Partial<FieldInvestitureData> = {}): FieldInvestitureData => ({
  fieldId: 4,
  fieldName: "Valle Central",
  window: {
    local_field_id: 4,
    ecclesiastical_year_id: 2,
    start_date: "2026-10-01",
    end_date: "2026-12-20",
    configured: true,
    operational: true,
    can_edit: false,
  },
  windowFailed: false,
  districts: [],
  ...overrides,
});

describe("districtNeedsPastor", () => {
  it("needs one when nobody can authorize", () => {
    expect(districtNeedsPastor(list())).toBe(true);
    expect(districtNeedsPastor(list(pastor(false)))).toBe(true);
    expect(districtNeedsPastor(list(pastor(false), pastor(true)))).toBe(false);
    expect(districtNeedsPastor(null)).toBe(false);
  });
});

describe("summarizeInvestiture", () => {
  it("has nothing to say without fields", () => {
    expect(summarizeInvestiture([], "2026-12-18")).toEqual({ kind: "none" });
  });

  it("says the window of each field and what is missing in the pastors", () => {
    const summary = summarizeInvestiture(
      [
        field({
          districts: [
            { districtName: "Las Lomas", list: list(pastor(true)), forbidden: false },
            { districtName: "Río Claro", list: list(), forbidden: false },
            { districtName: "El Mirador", list: list(pastor(true), pastor(false)), forbidden: false },
          ],
        }),
      ],
      "2026-12-18",
    );
    expect(summary.kind).toBe("fields");
    if (summary.kind !== "fields") return;
    expect(summary.lines[0]?.phase).toEqual({ kind: "open", daysLeft: 2 });
    expect(summary.pastors).toEqual({ withoutPastor: ["Río Claro"], stale: 1 });
    expect(pastorWarnCount(summary)).toBe(1);
  });

  it("does not claim anything about pastors the user cannot read", () => {
    const summary = summarizeInvestiture(
      [field({ districts: [{ districtName: "Las Lomas", list: null, forbidden: true }] })],
      "2026-12-18",
    );
    expect(summary.kind === "fields" && summary.pastors).toBeNull();
    expect(pastorWarnCount(summary)).toBeNull();
  });

  it("marks a field whose window failed to load", () => {
    const summary = summarizeInvestiture([field({ window: null, windowFailed: true })], "2026-12-18");
    expect(summary.kind === "fields" && summary.lines[0]).toMatchObject({
      failed: true,
      phase: { kind: "unset" },
    });
  });

  it("gives no warn count when every district has a pastor", () => {
    const summary = summarizeInvestiture(
      [field({ districts: [{ districtName: "A", list: list(pastor(true)), forbidden: false }] })],
      "2026-12-18",
    );
    expect(pastorWarnCount(summary)).toBeNull();
  });
});
