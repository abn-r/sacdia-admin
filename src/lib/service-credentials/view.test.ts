import { afterEach, describe, expect, it } from "vitest";

import {
  currentYearState,
  daysAgo,
  daysUntil,
  isLateWait,
  validityOf,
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
    expect(daysAgo("2026-12-02", "2026-12-17")).toBe(15);
  });
});

describe("daysAgo with an instant", () => {
  const zone = process.env.TZ;
  afterEach(() => {
    process.env.TZ = zone;
  });

  it("reads the instant in the local calendar, the same as today", () => {
    process.env.TZ = "America/Mexico_City";
    // 19:30 local on 27 Nov is already 28 Nov in UTC: still 20 local days to 17 Dec.
    expect(daysAgo("2026-11-28T01:30:00Z", "2026-12-17")).toBe(20);
    expect(daysAgo("2026-12-17T01:30:00Z", "2026-12-16")).toBe(0);
  });

  it("east of UTC the local date can be the day after the UTC date", () => {
    process.env.TZ = "Asia/Tokyo";
    expect(daysAgo("2026-12-02T23:59:00Z", "2026-12-17")).toBe(14);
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

describe("currentYearState", () => {
  it("is open with the year's name and end date", () => {
    expect(currentYearState({ name: "2026", ends_on: "2026-12-31" })).toEqual({ kind: "open", name: "2026", endsOn: "2026-12-31" });
    expect(currentYearState({ name: "2025-2026", ends_on: "2026-06-30" }).kind).toBe("open");
  });
  it("is missing without a year", () => {
    expect(currentYearState(null)).toEqual({ kind: "missing" });
  });
});
