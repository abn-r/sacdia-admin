import { describe, expect, it, vi } from "vitest";

import {
  filterByStatus,
  otherStatusTotal,
  readStatus,
  statusCounts,
} from "@/lib/phase-e-catalogs/status-counts";

describe("readStatus", () => {
  it("is Inactivos only for ?active=false", () => {
    expect(readStatus({ active: "false" })).toBe("inactive");
    expect(readStatus({ active: ["false"] })).toBe("inactive");
    expect(readStatus({ active: "all" })).toBe("active");
    expect(readStatus({})).toBe("active");
  });
});

describe("filterByStatus", () => {
  it("keeps one status even if the API ignored the filter", () => {
    const rows = [{ active: true }, { active: false }, {}];
    expect(filterByStatus(rows, "active")).toHaveLength(2);
    expect(filterByStatus(rows, "inactive")).toHaveLength(1);
  });
});

describe("statusCounts", () => {
  it("puts the current total on its own tab", () => {
    expect(statusCounts("active", 5, 2)).toEqual({ active: 5, inactive: 2 });
    expect(statusCounts("inactive", 2, 5)).toEqual({ active: 5, inactive: 2 });
  });
});

describe("otherStatusTotal", () => {
  it("asks for the other tab on page 1 and reads the API total", async () => {
    const fetchList = vi.fn(async () => ({
      data: [{ id: 1, active: false }],
      meta: { page: 1, limit: 1, total: 9, totalPages: 9 },
    }));
    const total = await otherStatusTotal({ fetchList, params: { limit: 50, active: true }, status: "active" });
    expect(fetchList).toHaveBeenCalledWith({ limit: 50, active: false, page: 1 });
    expect(total).toBe(9);
  });

  it("counts the rows left by a local filter", async () => {
    const fetchList = vi.fn(async () => ({
      data: [
        { id: 1, class_id: 1, active: false },
        { id: 2, class_id: 2, active: false },
      ],
    }));
    const total = await otherStatusTotal({
      fetchList,
      params: {},
      status: "active",
      filter: (rows) => rows.filter((row) => row.class_id === 1),
    });
    expect(total).toBe(1);
  });

  it("counts a failure as zero instead of taking the list down", async () => {
    const fetchList = vi.fn(async () => {
      throw new Error("boom");
    });
    expect(await otherStatusTotal({ fetchList, params: {}, status: "inactive" })).toBe(0);
  });
});
