import { describe, expect, it } from "vitest";
import type { NotificationDest, NotificationTerritoryReads } from "@/lib/api/notifications";
import {
  appBadgeFor,
  dayKeyOf,
  dayRelation,
  destShort,
  formatDayName,
  initialsOf,
  isOthersRow,
  isUnattributed,
  pctOf,
  shouldHideTerritoryReads,
  sourceMessageKey,
} from "./display";

const dest = (patch: Partial<NotificationDest>): NotificationDest => ({
  kind: "territory_role",
  level: "local_field",
  path: "/d:1/u:2/lf:3",
  name: "Campo Valle Alto",
  context: "Unión Cordillera",
  audience: "board",
  club_type: null,
  ...patch,
});

const reads = (level: string, people: number, id: number | null = 1): NotificationTerritoryReads => ({
  level,
  id,
  name: level,
  people,
  read: 0,
});

describe("numbers and days", () => {
  it("rounds percents and never divides by zero", () => {
    expect(pctOf(1, 3)).toBe(33);
    expect(pctOf(5, 0)).toBe(0);
  });

  it("keys days in America/Mexico_City", () => {
    expect(dayKeyOf(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-14");
  });

  it("names today, yesterday and other days", () => {
    expect(dayRelation("2026-12-15", "2026-12-15")).toBe("today");
    expect(dayRelation("2026-12-14", "2026-12-15")).toBe("yesterday");
    expect(dayRelation("2026-12-01", "2026-12-15")).toBe("other");
    expect(formatDayName("2026-12-14", "es", "2026-12-15")).toBe("lunes 14 dic");
    expect(formatDayName("2025-12-14", "es", "2026-12-15")).toMatch(/2025$/);
  });
});

describe("destinations", () => {
  it("reads «Todos» of the whole system", () => {
    expect(destShort(dest({ kind: "all", level: "system", path: "/" }))).toEqual({ form: "allSystem" });
    expect(destShort(dest({ kind: "all" }))).toEqual({ form: "allIn", name: "Campo Valle Alto" });
  });

  it("keeps audience and club type of a territory send", () => {
    expect(destShort(dest({ club_type: { id: 2, name: "Conquistadores" } }))).toEqual({
      form: "territory",
      audience: "board",
      clubType: "Conquistadores",
      name: "Campo Valle Alto",
    });
  });

  it("paints the app badge from the source first, then the destination", () => {
    expect(appBadgeFor({ source: "activities:created" })).toBe("agenda");
    expect(appBadgeFor({ source: "club-enrollments:reviewed" })).toBe("review");
    expect(appBadgeFor({ source: "admin:direct", dest: dest({ kind: "user" }) })).toBe("personal");
    expect(appBadgeFor({ source: "admin:broadcast", dest: dest({ kind: "all" }) })).toBe("announcement");
    expect(appBadgeFor({ source: "admin:territory", dest: dest({ level: "club" }) })).toBe("club");
  });
});

describe("reads by territory (B1 rows)", () => {
  it("recognizes the «Otros» and «Sin territorio» rows", () => {
    expect(isOthersRow(reads("others", 3, null))).toBe(true);
    expect(isUnattributed(reads("unattributed", 3, null))).toBe(true);
    expect(isUnattributed(reads("union", 3))).toBe(false);
  });

  it("hides the block above 30% unattributed or when empty", () => {
    expect(shouldHideTerritoryReads([], 10)).toBe(true);
    expect(shouldHideTerritoryReads([reads("union", 7), reads("unattributed", 3, null)], 10)).toBe(false);
    expect(shouldHideTerritoryReads([reads("union", 6), reads("unattributed", 4, null)], 10)).toBe(true);
  });
});

describe("text helpers", () => {
  it("turns sources into message keys", () => {
    expect(sourceMessageKey("club-enrollments:reviewed")).toBe("club_enrollments_reviewed");
    expect(sourceMessageKey("insurance:deadline_reminder:d30")).toBe("insurance_deadline_reminder_d30");
  });

  it("takes two initials", () => {
    expect(initialsOf("Mateo Herrera")).toBe("MH");
    expect(initialsOf("")).toBe("?");
  });
});
