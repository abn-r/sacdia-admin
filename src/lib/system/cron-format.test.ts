import { describe, expect, it } from "vitest";
import { failureRatePercent, formatCronDuration, previousMonthName, uptimeParts } from "./cron-format";

describe("previousMonthName", () => {
  it("names the month before now in the locale, across a year boundary", () => {
    expect(previousMonthName(new Date("2026-11-24T10:00:00Z"), "es")).toBe("octubre");
    expect(previousMonthName(new Date("2027-01-02T10:00:00Z"), "en")).toBe("December");
  });
});

describe("formatCronDuration / failureRatePercent", () => {
  it("formats compact durations", () => {
    expect(formatCronDuration(null)).toBe("—");
    expect(formatCronDuration(350)).toBe("350 ms");
    expect(formatCronDuration(2000, (v, o) => v.toFixed(o?.minimumFractionDigits ?? 0))).toBe("2.0 s");
    expect(formatCronDuration(125_000)).toBe("2 min 5 s");
    expect(formatCronDuration(432_000)).toBe("7 min 12 s");
  });

  it("rounds the failure rate and reports no data as null", () => {
    expect(failureRatePercent(0.1428)).toBe(14);
    expect(failureRatePercent(0)).toBe(0);
    expect(failureRatePercent(null)).toBeNull();
  });
});

describe("uptimeParts", () => {
  it("splits seconds into days, hours and minutes", () => {
    expect(uptimeParts(3 * 86_400 + 14 * 3600 + 20 * 60 + 5)).toEqual({ days: 3, hours: 14, minutes: 20 });
    expect(uptimeParts(3600 + 59)).toEqual({ days: 0, hours: 1, minutes: 0 });
    expect(uptimeParts(12)).toEqual({ days: 0, hours: 0, minutes: 0 });
    expect(uptimeParts(-5)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});
