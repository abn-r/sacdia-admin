import { describe, expect, it } from "vitest";

import { formatInstantDay, formatInstantDayLong } from "./format";

describe("formatInstantDay", () => {
  it("keeps a bare calendar day as is, without shifting it through the display zone", () => {
    expect(formatInstantDay("2026-12-31", "es")).toBe(formatInstantDay("2027-01-01T05:59:59.000Z", "es"));
    expect(formatInstantDay("2026-12-31", "es")).toMatch(/31/);
    expect(formatInstantDayLong("2026-12-31", "es")).toMatch(/31/);
  });

  it("reads an instant as its day in the display zone", () => {
    expect(formatInstantDay("2026-12-06T05:00:00.000Z", "es")).toMatch(/5/);
  });

  it("returns a dash for empty or invalid values", () => {
    expect(formatInstantDay(null, "es")).toBe("—");
    expect(formatInstantDay("nope", "es")).toBe("—");
  });
});
