import { describe, expect, it } from "vitest";

import {
  clubMark,
  coveredPct,
  fieldMark,
  processCount,
  type InsuranceCounts,
  type InsuranceCoverageClub,
  type InsuranceCoverageField,
} from "@/lib/api/insurance-coverage";

const counts = (over: Partial<InsuranceCounts> = {}): InsuranceCounts => ({
  total: 10,
  covered: 5,
  uninsured: 3,
  in_order: 1,
  in_review: 1,
  proof_rejected: 0,
  free: 0,
  ...over,
});

const club = (
  over: Partial<Pick<InsuranceCoverageClub, "sections" | "counts">> = {},
) => ({
  sections: [
    { club_section_id: 1, club_type_id: 1, club_type_name: "Conquistadores", has_price: true },
    { club_section_id: 2, club_type_id: 2, club_type_name: "Aventureros", has_price: true },
  ],
  counts: counts(),
  ...over,
});

const field = (
  over: Partial<
    Pick<InsuranceCoverageField, "prices" | "counts" | "has_payment_instructions">
  > = {},
) => ({
  prices: [
    { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 3, insurance_cycle_config_id: 1, unit_cost: "350.00" },
    { club_type_id: 2, club_type_name: "Aventureros", clubs_count: 2, insurance_cycle_config_id: 2, unit_cost: "300.00" },
  ],
  counts: counts(),
  has_payment_instructions: true,
  ...over,
});

describe("processCount / coveredPct", () => {
  it("adds the three states of an order in progress", () => {
    expect(processCount(counts({ in_order: 2, in_review: 3, proof_rejected: 4 }))).toBe(9);
  });

  it("rounds the covered share and survives an empty population", () => {
    expect(coveredPct({ total: 3, covered: 1 })).toBe(33);
    expect(coveredPct({ total: 0, covered: 0 })).toBe(0);
  });
});

describe("clubMark", () => {
  it("is null when a club in order asks for nothing", () => {
    expect(clubMark(club())).toBeNull();
  });

  it("puts a missing price first and says which types lack it", () => {
    const mark = clubMark(
      club({
        sections: [
          { club_section_id: 1, club_type_id: 1, club_type_name: "Conquistadores", has_price: true },
          { club_section_id: 2, club_type_id: 2, club_type_name: "Aventureros", has_price: false },
        ],
        counts: counts({ proof_rejected: 2 }),
      }),
    );
    expect(mark).toMatchObject({ kind: "no_price", tone: "warning", types: ["Aventureros"] });
  });

  it("leaves types empty when every section lacks a price", () => {
    const mark = clubMark(
      club({
        sections: [
          { club_section_id: 1, club_type_id: 1, club_type_name: "Conquistadores", has_price: false },
        ],
      }),
    );
    expect(mark).toMatchObject({ kind: "no_price", types: [] });
  });

  it("then a rejected proof, nobody covered, free coverage unused", () => {
    expect(clubMark(club({ counts: counts({ proof_rejected: 2, covered: 0 }) }))).toMatchObject({
      kind: "proof_rejected",
      tone: "error",
      count: 2,
    });
    expect(clubMark(club({ counts: counts({ covered: 0 }) }))).toMatchObject({
      kind: "nobody_covered",
    });
    expect(clubMark(club({ counts: counts({ free: 1, uninsured: 2 }) }))).toMatchObject({
      kind: "free_unused",
      tone: "info",
      count: 1,
    });
    expect(clubMark(club({ counts: counts({ free: 1, uninsured: 0 }) }))).toBeNull();
  });

  it("does not call nobody covered a club with no people", () => {
    expect(clubMark(club({ counts: counts({ total: 0, covered: 0, uninsured: 0 }) }))).toBeNull();
  });
});

describe("fieldMark", () => {
  it("is null for a healthy field", () => {
    expect(fieldMark(field())).toBeNull();
  });

  it("flags a missing price before missing instructions", () => {
    const mark = fieldMark(
      field({
        has_payment_instructions: false,
        prices: [
          { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 3, insurance_cycle_config_id: 1, unit_cost: "350.00" },
          { club_type_id: 2, club_type_name: "Aventureros", clubs_count: 2, insurance_cycle_config_id: null, unit_cost: null },
        ],
      }),
    );
    expect(mark).toMatchObject({ kind: "no_price", types: ["Aventureros"] });
  });

  it("names no types when every club type lacks a price", () => {
    const mark = fieldMark(
      field({
        prices: [
          { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 3, insurance_cycle_config_id: null, unit_cost: null },
        ],
      }),
    );
    expect(mark).toMatchObject({ kind: "no_price", types: [] });
  });

  it("then instructions, rejected proofs and nobody covered", () => {
    expect(fieldMark(field({ has_payment_instructions: false }))).toMatchObject({
      kind: "no_instructions",
    });
    expect(fieldMark(field({ counts: counts({ proof_rejected: 3 }) }))).toMatchObject({
      kind: "proof_rejected",
      count: 3,
    });
    expect(fieldMark(field({ counts: counts({ covered: 0 }) }))).toMatchObject({
      kind: "nobody_covered",
    });
  });
});
