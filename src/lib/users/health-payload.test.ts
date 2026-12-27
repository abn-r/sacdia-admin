import { describe, expect, it } from "vitest";
import {
  buildAllergiesPayload,
  buildDiseasesPayload,
  buildMedicinesPayload,
  normalizeBloodType,
  sameEntries,
} from "./health-payload";

describe("buildAllergiesPayload", () => {
  const stored = [
    { allergy_id: 1, severity: "alta" as const },
    { allergy_id: 3, severity: "media" as const },
  ];

  it("keeps the stored severity of an allergy that stays selected", () => {
    expect(buildAllergiesPayload([1, 3], stored)).toEqual({
      allergies: [
        { id: 1, severity: "alta" },
        { id: 3, severity: "media" },
      ],
    });
  });

  it("drops what was unselected and gives a new one the default severity", () => {
    expect(buildAllergiesPayload([3, 9], stored)).toEqual({
      allergies: [
        { id: 3, severity: "media" },
        { id: 9, severity: "leve" },
      ],
    });
  });

  it("the severity chosen in the form wins over the stored one", () => {
    expect(buildAllergiesPayload([1], stored, { 1: "leve" })).toEqual({
      allergies: [{ id: 1, severity: "leve" }],
    });
  });

  it("never uses the legacy allergy_ids shape and sends an empty set to clear", () => {
    const payload = buildAllergiesPayload([], stored);
    expect(payload).toEqual({ allergies: [] });
    expect(payload).not.toHaveProperty("allergy_ids");
  });

  it("sends each id once", () => {
    expect(buildAllergiesPayload([1, 1], stored).allergies).toHaveLength(1);
  });
});

describe("the other entry", () => {
  it("travels with its text, trimmed, and leaves the rest alone", () => {
    const other = { id: 9, text: "  Níspero " };
    expect(
      buildAllergiesPayload([1, 9], [{ allergy_id: 1, severity: "alta" }], { 9: "media" }, other),
    ).toEqual({
      allergies: [
        { id: 1, severity: "alta" },
        { id: 9, severity: "media", other_text: "Níspero" },
      ],
    });
    expect(
      buildMedicinesPayload([3, 9], [{ medicine_id: 9, dose: "5 ml" }], other),
    ).toEqual({ medicines: [{ id: 3 }, { id: 9, dose: "5 ml", other_text: "Níspero" }] });
  });

  it("a changed text is a change to save", () => {
    const before = buildAllergiesPayload([9], [], {}, { id: 9, text: "Kiwi" }).allergies;
    const after = buildAllergiesPayload([9], [], {}, { id: 9, text: "Kiwi, uva" }).allergies;
    expect(sameEntries(before, after)).toBe(false);
  });
});

describe("buildDiseasesPayload", () => {
  const stored = [
    { disease_id: 2, since_year: 2015 },
    { disease_id: 5, since_year: null },
  ];

  it("keeps the year since, and omits it when there was none", () => {
    expect(buildDiseasesPayload([2, 5, 8], stored)).toEqual({
      diseases: [{ id: 2, since_year: 2015 }, { id: 5 }, { id: 8 }],
    });
  });
});

describe("buildMedicinesPayload", () => {
  const stored = [
    { medicine_id: 3, dose: "5 mg cada 8 hs" },
    { medicine_id: 7, dose: null },
    { medicine_id: 9, dose: "  " },
  ];

  it("keeps the dose, and omits an empty or missing one", () => {
    expect(buildMedicinesPayload([3, 7, 9, 11], stored)).toEqual({
      medicines: [{ id: 3, dose: "5 mg cada 8 hs" }, { id: 7 }, { id: 9 }, { id: 11 }],
    });
  });
});

describe("sameEntries", () => {
  it("ignores order and detects a changed value", () => {
    expect(sameEntries([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 1 }])).toBe(true);
    expect(
      sameEntries([{ id: 1, severity: "leve" }], [{ id: 1, severity: "alta" }]),
    ).toBe(false);
    expect(sameEntries([{ id: 1 }], [{ id: 1 }, { id: 2 }])).toBe(false);
  });
});

describe("normalizeBloodType", () => {
  it("accepts the enum value or the printed label, and blanks anything else", () => {
    expect(normalizeBloodType("AB_NEGATIVE")).toBe("AB_NEGATIVE");
    expect(normalizeBloodType("O+")).toBe("O_POSITIVE");
    expect(normalizeBloodType(null)).toBe("");
    expect(normalizeBloodType("Z")).toBe("");
  });
});
