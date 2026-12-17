import { describe, expect, it } from "vitest";

import {
  availableClassesTabs,
  hasActiveFilters,
  readQueueParams,
  resolveClassesTab,
  toQueueFilters,
} from "./queue-model";

describe("availableClassesTabs", () => {
  it("shows nothing without the queue capability, even with the proposals one", () => {
    expect(availableClassesTabs({ queue: false, proposals: true })).toEqual([]);
  });

  it("keeps Instructores for actors that review proposals only", () => {
    expect(availableClassesTabs({ queue: true, proposals: false })).toEqual(["honors", "classes", "resolved"]);
    expect(availableClassesTabs({ queue: true, proposals: true })).toEqual([
      "honors",
      "classes",
      "instructors",
      "resolved",
    ]);
  });
});

describe("resolveClassesTab", () => {
  const all = availableClassesTabs({ queue: true, proposals: true });
  const noProposals = availableClassesTabs({ queue: true, proposals: false });

  it("maps the values of the old layout", () => {
    expect(resolveClassesTab("pending", all)).toBe("honors");
    expect(resolveClassesTab("evidence", all)).toBe("classes");
    expect(resolveClassesTab("history", all)).toBe("resolved");
    expect(resolveClassesTab("sections", all)).toBe("classes");
    expect(resolveClassesTab("modules", all)).toBe("classes");
  });

  it("falls back to the first tab for an unknown value or one the actor cannot see", () => {
    expect(resolveClassesTab(undefined, all)).toBe("honors");
    expect(resolveClassesTab("nope", all)).toBe("honors");
    expect(resolveClassesTab("instructors", noProposals)).toBe("honors");
    expect(resolveClassesTab("instructors", all)).toBe("instructors");
  });
});

describe("queue params", () => {
  it("reads search, filters, page and a valid page size from the URL", () => {
    const params = readQueueParams(
      new URLSearchParams("q=%20nudos%20&local_field_id=3&club_id=9&club_type_id=2&page=4&limit=50"),
    );
    expect(params).toEqual({ q: "nudos", localFieldId: 3, clubId: 9, clubTypeId: 2, page: 4, limit: 50 });
    expect(toQueueFilters(params)).toEqual({ q: "nudos", local_field_id: 3, club_id: 9, club_type_id: 2 });
    expect(hasActiveFilters(params)).toBe(true);
  });

  it("ignores junk values", () => {
    const params = readQueueParams(new URLSearchParams("club_id=abc&page=-2&limit=7"));
    expect(params).toEqual({ q: "", localFieldId: null, clubId: null, clubTypeId: null, page: 1, limit: 20 });
    expect(hasActiveFilters(params)).toBe(false);
    expect(toQueueFilters(params)).toEqual({});
  });
});
