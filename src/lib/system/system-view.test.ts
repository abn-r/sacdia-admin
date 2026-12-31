import { describe, expect, it } from "vitest";
import { buildSystemHref, legacyHistoryHref, parseCronHistoryFilters } from "./system-view";

describe("parseCronHistoryFilters", () => {
  it("reads valid filters and defaults the page to 1", () => {
    expect(
      parseCronHistoryFilters({
        job_name: "member-of-month-auto-evaluate",
        status: "failed",
        since: "2026-11-01",
        until: "2026-11-24",
        page: "3",
      }),
    ).toEqual({
      job_name: "member-of-month-auto-evaluate",
      status: "failed",
      since: "2026-11-01",
      until: "2026-11-24",
      page: 3,
    });
    expect(parseCronHistoryFilters({})).toEqual({ page: 1 });
  });

  it("drops invalid values, the legacy 'all' marker and the old tab", () => {
    expect(
      parseCronHistoryFilters({
        tab: "history",
        job_name: "all",
        status: "weird",
        since: "yesterday",
        until: "2026-13",
        page: "-2",
      }),
    ).toEqual({ page: 1 });
  });
});

describe("buildSystemHref / legacyHistoryHref", () => {
  it("has no tab and carries only the history filters", () => {
    expect(buildSystemHref()).toBe("/dashboard/system/jobs");
    expect(buildSystemHref({ page: 1 })).toBe("/dashboard/system/jobs");
    expect(buildSystemHref({ status: "failed", page: 2 })).toBe("/dashboard/system/jobs?status=failed&page=2");
    expect(buildSystemHref({ job_name: "cron-alert-check", status: "failed", page: 1 })).toBe(
      "/dashboard/system/jobs?job_name=cron-alert-check&status=failed",
    );
  });

  it("redirects the old history URL with its filters to the history block", () => {
    expect(legacyHistoryHref({ status: "failed", since: "2026-11-01" })).toBe(
      "/dashboard/system/jobs?status=failed&since=2026-11-01#historial",
    );
    expect(legacyHistoryHref({})).toBe("/dashboard/system/jobs#historial");
    expect(legacyHistoryHref({ job_name: "x", page: "2" })).toBe("/dashboard/system/jobs?job_name=x&page=2#historial");
  });
});
