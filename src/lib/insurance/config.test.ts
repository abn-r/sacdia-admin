import { describe, expect, it } from "vitest";

import {
  daysUntil,
  parsePriceInput,
  priceFieldValue,
  unitCostNumber,
} from "@/lib/insurance/config";

describe("parsePriceInput", () => {
  it("accepts plain, decimal and formatted amounts", () => {
    expect(parsePriceInput("350")).toEqual({ kind: "ok", amount: 350 });
    expect(parsePriceInput("$1,350.5")).toEqual({ kind: "ok", amount: 1350.5 });
  });

  it("tells empty from wrong", () => {
    expect(parsePriceInput("  ")).toEqual({ kind: "empty" });
    expect(parsePriceInput("abc")).toEqual({ kind: "error", code: "invalid" });
    expect(parsePriceInput("1.234")).toEqual({ kind: "error", code: "invalid" });
    expect(parsePriceInput("0")).toEqual({ kind: "error", code: "min" });
    expect(parsePriceInput("100000")).toEqual({ kind: "error", code: "max" });
  });
});

describe("price values", () => {
  it("reads the API string and formats it for the field", () => {
    expect(unitCostNumber("350.00")).toBe(350);
    expect(unitCostNumber(null)).toBeNull();
    expect(priceFieldValue("350")).toBe("350.00");
    expect(priceFieldValue(null)).toBe("");
  });
});

describe("daysUntil", () => {
  const now = new Date("2027-01-10T15:00:00Z");
  it("counts calendar days", () => {
    expect(daysUntil("2027-01-10", now)).toBe(0);
    expect(daysUntil("2027-01-15", now)).toBe(5);
    expect(daysUntil("2027-01-09", now)).toBe(-1);
  });
});
