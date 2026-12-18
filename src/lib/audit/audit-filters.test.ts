import { describe, expect, it } from "vitest";
import {
  applyAuditPivot,
  auditCountsQuery,
  auditDateRange,
  auditDayBound,
  auditRangeBounds,
  auditDayKey,
  auditDaysBetween,
  auditFiltersToSearch,
  auditListQuery,
  clearAuditNarrowing,
  hasAuditNarrowing,
  hasLegacyAuditParams,
  parseAuditFilters,
} from "./audit-filters";

const USER = "3f2a1b4c-0000-4000-8000-000000000001";

describe("parseAuditFilters", () => {
  it("defaults to Cambios over the last 7 days", () => {
    expect(parseAuditFilters(new URLSearchParams(""))).toEqual({ tab: "changes", period: "7d" });
  });

  it("reads tab, period, person, topic, club, search and the pivots", () => {
    const params = new URLSearchParams(
      `tab=failed&period=30d&who=${USER}&cat=clubs&club=14&q=Tom%C3%A1s&about=${USER}&ip=203.0.113.14&entity=users:abc&corr=c-1&day=2026-12-17`,
    );
    expect(parseAuditFilters(params)).toEqual({
      tab: "failed",
      period: "30d",
      who: USER,
      cat: "clubs",
      club: 14,
      q: "Tomás",
      about: USER,
      ip: "203.0.113.14",
      entity: "users:abc",
      corr: "c-1",
      day: "2026-12-17",
    });
  });

  it("accepts «none» as the person and drops invalid values", () => {
    expect(parseAuditFilters({ who: "none" }).who).toBe("none");
    const parsed = parseAuditFilters({
      tab: "x",
      period: "yesterday",
      who: "not-a-uuid",
      cat: "nope",
      club: "abc",
      about: "7",
      entity: "no-colon",
      day: "17/12/2026",
    });
    expect(parsed).toEqual({ tab: "changes", period: "7d" });
  });

  it("caps the search text at 100 characters", () => {
    expect(parseAuditFilters({ q: "a".repeat(150) }).q).toHaveLength(100);
  });

  it("takes the first value of a repeated param", () => {
    expect(parseAuditFilters({ tab: ["sessions", "failed"] }).tab).toBe("sessions");
  });
});

describe("links from the first version of the screen", () => {
  it("maps result and action to a tab", () => {
    expect(parseAuditFilters({ result: "failed" }).tab).toBe("failed");
    expect(parseAuditFilters({ action: "denied" }).tab).toBe("failed");
    expect(parseAuditFilters({ action: "login" }).tab).toBe("sessions");
    expect(parseAuditFilters({ action: "logout" }).tab).toBe("sessions");
    expect(parseAuditFilters({ action: "deactivated" }).tab).toBe("changes");
    expect(parseAuditFilters({ result: "succeeded" }).tab).toBe("changes");
  });

  it("an explicit tab wins over the old parameters", () => {
    expect(parseAuditFilters({ tab: "all", result: "failed" }).tab).toBe("all");
  });

  it("keeps an old date range and does not narrow it with the default period", () => {
    const parsed = parseAuditFilters({ from: "2026-11-01", to: "2026-11-24" });
    expect(parsed).toMatchObject({ period: "all", from: "2026-11-01", to: "2026-11-24" });
    expect(auditFiltersToSearch(parsed)).toBe("from=2026-11-01&to=2026-11-24");
  });

  it("detects old parameters so the screen can rewrite the URL", () => {
    expect(hasLegacyAuditParams(new URLSearchParams("action=login"))).toBe(true);
    expect(hasLegacyAuditParams(new URLSearchParams("tab=failed"))).toBe(false);
  });
});

describe("auditFiltersToSearch", () => {
  it("leaves defaults out", () => {
    expect(auditFiltersToSearch({ tab: "changes", period: "7d" })).toBe("");
  });

  it("round-trips every filter", () => {
    const filters = parseAuditFilters(
      new URLSearchParams(`tab=all&period=all&who=none&cat=access&club=3&q=hola&about=${USER}&ip=1.2.3.4&entity=a:b&corr=z&day=2026-12-01`),
    );
    expect(parseAuditFilters(new URLSearchParams(auditFiltersToSearch(filters)))).toEqual(filters);
  });
});

describe("narrowing", () => {
  it("counts everything except tab and period", () => {
    expect(hasAuditNarrowing({ tab: "failed", period: "all" })).toBe(false);
    expect(hasAuditNarrowing({ tab: "changes", period: "7d", q: "x" })).toBe(true);
    expect(hasAuditNarrowing({ tab: "changes", period: "7d", club: 1 })).toBe(true);
  });

  it("clearing keeps the tab and the period", () => {
    expect(clearAuditNarrowing({ tab: "failed", period: "30d", who: "none", ip: "1.1.1.1" })).toEqual({
      tab: "failed",
      period: "30d",
    });
  });
});

describe("dates", () => {
  it("reads the calendar day in the display time zone", () => {
    // 02:30 UTC on the 18th is still the 17th in Mexico City.
    expect(auditDayKey("2026-12-18T02:30:00.000Z", "America/Mexico_City")).toBe("2026-12-17");
    expect(auditDayKey("2026-12-18T02:30:00.000Z", "UTC")).toBe("2026-12-18");
    expect(auditDayKey("nope", "UTC")).toBe("");
  });

  it("counts whole days", () => {
    expect(auditDaysBetween("2026-12-16", "2026-12-17")).toBe(1);
    expect(auditDaysBetween("2026-12-17", "2026-12-17")).toBe(0);
    expect(auditDaysBetween("2026-11-30", "2026-12-02")).toBe(2);
  });

  it("turns the period into an inclusive range", () => {
    const today = "2026-12-17";
    expect(auditDateRange({ period: "today" }, today)).toEqual({ from: today, to: today });
    expect(auditDateRange({ period: "7d" }, today)).toEqual({ from: "2026-12-11", to: today });
    expect(auditDateRange({ period: "30d" }, today)).toEqual({ from: "2026-11-18", to: today });
    expect(auditDateRange({ period: "all" }, today)).toEqual({});
  });

  it("a single day or an old range wins over the period", () => {
    expect(auditDateRange({ period: "7d", day: "2026-12-01" }, "2026-12-17")).toEqual({
      from: "2026-12-01",
      to: "2026-12-01",
    });
    expect(auditDateRange({ period: "all", from: "2026-11-01" }, "2026-12-17")).toEqual({ from: "2026-11-01" });
  });
});

describe("server queries", () => {
  const today = "2026-12-17";

  it("counts take every filter but the tab", () => {
    const filters = parseAuditFilters(
      new URLSearchParams(`tab=failed&who=none&cat=clubs&club=9&q=x&about=${USER}&ip=1.1.1.1&corr=c&entity=users:42`),
    );
    expect(auditCountsQuery(filters, today, "America/Mexico_City")).toEqual({
      from: "2026-12-11T00:00:00.000-06:00",
      to: "2026-12-17T23:59:59.999-06:00",
      actor_user_id: "none",
      category: "clubs",
      club_id: 9,
      q: "x",
      target_user_id: USER,
      ip: "1.1.1.1",
      correlation_id: "c",
      entity_type: "users",
      entity_id: "42",
    });
  });

  it("an entity id may contain colons", () => {
    const query = auditCountsQuery({ tab: "all", period: "all", entity: "orders:a:b" }, today);
    expect(query).toMatchObject({ entity_type: "orders", entity_id: "a:b" });
  });

  it("the list adds the kind (not for Todo), the page size and the cursor", () => {
    expect(auditListQuery({ tab: "sessions", period: "all" }, today, { limit: 25, cursor: "abc" })).toEqual({
      kind: "sessions",
      limit: 25,
      cursor: "abc",
    });
    expect(auditListQuery({ tab: "all", period: "all" }, today, { limit: 25 })).toEqual({ limit: 25 });
  });
});

describe("applyAuditPivot", () => {
  it("keeps only that filter, on Todo and over all time", () => {
    expect(applyAuditPivot({ kind: "who", value: USER })).toEqual({ tab: "all", period: "all", who: USER });
    expect(applyAuditPivot({ kind: "about", value: USER })).toEqual({ tab: "all", period: "all", about: USER });
    expect(applyAuditPivot({ kind: "ip", value: "1.1.1.1" })).toEqual({ tab: "all", period: "all", ip: "1.1.1.1" });
    expect(applyAuditPivot({ kind: "entity", value: "users:1" })).toEqual({ tab: "all", period: "all", entity: "users:1" });
    expect(applyAuditPivot({ kind: "corr", value: "c-1" })).toEqual({ tab: "all", period: "all", corr: "c-1" });
  });
});

describe("local day bounds", () => {
  const MX = "America/Mexico_City";

  it("uses the zone offset of that date, not a fixed one", () => {
    expect(auditDayBound("2026-12-17", "start", MX)).toBe("2026-12-17T00:00:00.000-06:00");
    expect(auditDayBound("2026-12-17", "end", MX)).toBe("2026-12-17T23:59:59.999-06:00");
    expect(auditDayBound("2026-07-01", "start", "America/New_York")).toBe("2026-07-01T00:00:00.000-04:00");
    expect(auditDayBound("2026-01-01", "start", "UTC")).toBe("2026-01-01T00:00:00.000+00:00");
    expect(auditDayBound("2026-01-01", "end", "Asia/Kolkata")).toBe("2026-01-01T23:59:59.999+05:30");
  });

  it("handles a day with a DST change", () => {
    expect(auditDayBound("2026-03-08", "start", "America/New_York")).toBe("2026-03-08T00:00:00.000-05:00");
    expect(auditDayBound("2026-03-08", "end", "America/New_York")).toBe("2026-03-08T23:59:59.999-04:00");
  });

  it("«Hoy» contains an event at 23:30 local and excludes yesterday 23:30", () => {
    const { from, to } = auditRangeBounds({ from: "2026-12-17", to: "2026-12-17" }, MX);
    const at = (iso: string) => Date.parse(iso);
    const lateToday = at("2026-12-18T05:30:00.000Z"); // 23:30 on the 17th in Mexico City
    const lateYesterday = at("2026-12-17T05:30:00.000Z"); // 23:30 on the 16th
    expect(lateToday >= at(from!) && lateToday <= at(to!)).toBe(true);
    expect(lateYesterday >= at(from!) && lateYesterday <= at(to!)).toBe(false);
  });

  it("old-link ranges and open ends get the same treatment", () => {
    expect(auditRangeBounds({ from: "2026-11-01" }, MX)).toEqual({ from: "2026-11-01T00:00:00.000-06:00" });
    expect(auditRangeBounds({}, MX)).toEqual({});
  });
});
