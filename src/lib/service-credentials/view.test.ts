import { describe, expect, it } from "vitest";

import {
  addYears,
  dayAfter,
  daysAgo,
  daysUntil,
  isLateWait,
  validityOf,
  vigenciaDate,
  waitingDays,
} from "@/lib/service-credentials/view";

describe("waiting", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");
  it("counts whole days since it was sent and never goes negative", () => {
    expect(waitingDays("2026-12-14T12:00:00Z", now)).toBe(3);
    expect(waitingDays("2026-12-17T08:00:00Z", now)).toBe(0);
    expect(waitingDays("2026-12-25T12:00:00Z", now)).toBe(0);
    expect(waitingDays("not a date", now)).toBe(0);
  });
  it("is late from 10 days", () => {
    expect(isLateWait(9)).toBe(false);
    expect(isLateWait(10)).toBe(true);
  });
});

describe("calendar days", () => {
  it("compares date-only strings without a local offset", () => {
    expect(daysUntil("2026-12-29", "2026-12-17")).toBe(12);
    expect(daysUntil("2026-12-02", "2026-12-17")).toBe(-15);
    expect(daysAgo("2026-12-02T23:59:00Z", "2026-12-17")).toBe(15);
  });
});

describe("validityOf", () => {
  const today = "2026-12-17";
  it("is null unless approved", () => {
    expect(validityOf({ status: "PENDING_REVIEW", validity: null, expires_at: null }, today)).toBeNull();
    expect(validityOf({ status: "REJECTED", validity: null, expires_at: null }, today)).toBeNull();
  });
  it("without a date there is no expiry", () => {
    expect(validityOf({ status: "APPROVED", validity: "none", expires_at: null }, today)).toMatchObject({ kind: "none" });
  });
  it("trusts the backend kind and reads the days from the date", () => {
    expect(validityOf({ status: "APPROVED", validity: "expiring", expires_at: "2026-12-29" }, today)).toEqual({ kind: "expiring", days: 12, expiresAt: "2026-12-29" });
    expect(validityOf({ status: "APPROVED", validity: "expired", expires_at: "2026-12-02" }, today)).toEqual({ kind: "expired", days: 15, expiresAt: "2026-12-02" });
  });
  it("derives the kind from the date when the API does not say", () => {
    expect(validityOf({ status: "APPROVED", expires_at: "2027-12-17" }, today)?.kind).toBe("valid");
    expect(validityOf({ status: "APPROVED", expires_at: "2027-02-14" }, today)?.kind).toBe("expiring");
    expect(validityOf({ status: "APPROVED", expires_at: "2026-12-16" }, today)?.kind).toBe("expired");
  });
});

describe("vigencia presets", () => {
  it("adds whole years and keeps 29 Feb on a real day", () => {
    expect(addYears("2026-12-17", 1)).toBe("2027-12-17");
    expect(addYears("2026-12-17", 2)).toBe("2028-12-17");
    expect(addYears("2028-02-29", 1)).toBe("2029-02-28");
  });
  it("the first allowed date is the day after today", () => {
    expect(dayAfter("2026-12-31")).toBe("2027-01-01");
  });
  it("sends a date-only string, or nothing for «Sin vencimiento»", () => {
    expect(vigenciaDate("none", "", "2026-12-17")).toBeUndefined();
    expect(vigenciaDate("1", "", "2026-12-17")).toBe("2027-12-17");
    expect(vigenciaDate("date", "2027-05-01", "2026-12-17")).toBe("2027-05-01");
    expect(vigenciaDate("date", "", "2026-12-17")).toBeUndefined();
  });
});
