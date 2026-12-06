import { describe, expect, it } from "vitest";
import type { ClubHistoryItem } from "@/lib/api/club-detail";
import {
  filterHistoryItems,
  groupHistoryByDay,
  historyDayKey,
  historySectionCounts,
  historySectionKey,
  historyType,
} from "./detail-history";

const item = (overrides: Partial<ClubHistoryItem> = {}): ClubHistoryItem => ({
  audit_log_id: "1",
  entity_type: "club",
  entity_id: "7",
  action: "UPDATED",
  summary: null,
  actor: null,
  created_at: "2026-12-04T18:00:00.000Z",
  ...overrides,
});

describe("historyType", () => {
  it.each([
    ["CLUB_ROLE_ASSIGNED", "role"],
    ["CLUB_ROLE_REVOKED", "role"],
    ["DIRECTOR_SUCCEEDED", "role"],
    ["DIRECTOR_SUCCESSION_SCHEDULED", "role"],
    ["SECTION_UPDATED", "section"],
    ["SECTION_ENABLED", "section"],
    ["CLUB_UPDATED", "club"],
    ["CLUB_DEACTIVATED", "club"],
  ] as const)("types %s as %s", (kind, expected) => {
    expect(historyType(item({ kind }))).toBe(expected);
  });

  it("checks CLUB_ROLE_ before the generic CLUB_ prefix", () => {
    expect(historyType(item({ kind: "CLUB_ROLE_UPDATED", entity_type: "club" }))).toBe("role");
  });

  it("falls back to the audited entity when there is no kind", () => {
    expect(historyType(item({ kind: null, entity_type: "club_section" }))).toBe("section");
    expect(historyType(item({ kind: null, entity_type: "club" }))).toBe("club");
    expect(historyType(item({ kind: undefined, entity_type: "club_role_assignment" }))).toBe("role");
  });
});

describe("historySectionKey", () => {
  it("uses the section id when the event carries one", () => {
    expect(historySectionKey(item({ section_id: 11 }))).toBe("11");
  });

  it("resolves old payloads only when the entity is the section", () => {
    expect(historySectionKey(item({ entity_type: "club_section", entity_id: "12" }))).toBe("12");
    expect(historySectionKey(item({ entity_type: "club_role_assignment", entity_id: "a1" }))).toBe("club");
  });

  it("is 'club' for club-wide events", () => {
    expect(historySectionKey(item({ section_id: null }))).toBe("club");
  });
});

describe("filterHistoryItems", () => {
  const items = [
    item({ audit_log_id: "a", section_id: 11, kind: "CLUB_ROLE_ASSIGNED" }),
    item({ audit_log_id: "b", section_id: 11, kind: "SECTION_UPDATED" }),
    item({ audit_log_id: "c", section_id: 12, kind: "SECTION_ENABLED" }),
    item({ audit_log_id: "d", section_id: null, kind: "CLUB_UPDATED" }),
  ];
  const ids = (list: ClubHistoryItem[]) => list.map((entry) => entry.audit_log_id);

  it("keeps everything for 'all'", () => {
    expect(ids(filterHistoryItems(items, "all"))).toEqual(["a", "b", "c", "d"]);
    expect(ids(filterHistoryItems(items, { section: "all", type: "all" }))).toEqual(["a", "b", "c", "d"]);
  });

  it("accepts a plain section string", () => {
    expect(ids(filterHistoryItems(items, "11"))).toEqual(["a", "b"]);
    expect(ids(filterHistoryItems(items, "club"))).toEqual(["d"]);
  });

  it("filters by type with an object", () => {
    expect(ids(filterHistoryItems(items, { section: "all", type: "section" }))).toEqual(["b", "c"]);
  });

  it("combines section and type", () => {
    expect(ids(filterHistoryItems(items, { section: "11", type: "role" }))).toEqual(["a"]);
    expect(filterHistoryItems(items, { section: "12", type: "role" })).toEqual([]);
  });
});

describe("historySectionCounts", () => {
  it("counts loaded events per section key, with 'club' for club-wide ones", () => {
    const counts = historySectionCounts([
      item({ section_id: 11 }),
      item({ section_id: 11 }),
      item({ section_id: 12 }),
      item({ section_id: null }),
    ]);

    expect(counts.get("11")).toBe(2);
    expect(counts.get("12")).toBe(1);
    expect(counts.get("club")).toBe(1);
    expect(counts.get("99")).toBeUndefined();
  });
});

describe("historyDayKey", () => {
  it("uses the Mexico City day, not the UTC one", () => {
    expect(historyDayKey("2026-12-05T03:00:00Z")).toBe("2026-12-04");
    expect(historyDayKey("2026-12-05T05:59:59Z")).toBe("2026-12-04");
    expect(historyDayKey("2026-12-05T06:00:00Z")).toBe("2026-12-05");
  });

  it("falls back to the raw date prefix when the value does not parse", () => {
    expect(historyDayKey("2026-12-05 not a date")).toBe("2026-12-05");
  });
});

describe("groupHistoryByDay", () => {
  it("groups consecutive events of the same local day, keeping the order", () => {
    const groups = groupHistoryByDay([
      item({ audit_log_id: "a", created_at: "2026-12-05T07:00:00Z" }),
      item({ audit_log_id: "b", created_at: "2026-12-05T03:00:00Z" }), // still Dec 4 in Mexico City
      item({ audit_log_id: "c", created_at: "2026-12-04T20:00:00Z" }),
      item({ audit_log_id: "d", created_at: "2026-12-02T20:00:00Z" }),
    ]);

    expect(groups.map((group) => group.day)).toEqual(["2026-12-05", "2026-12-04", "2026-12-02"]);
    expect(groups[1]?.items.map((entry) => entry.audit_log_id)).toEqual(["b", "c"]);
  });

  it("returns no groups for no events", () => {
    expect(groupHistoryByDay([])).toEqual([]);
  });
});
