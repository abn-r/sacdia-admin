import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...original, apiRequest: vi.fn() };
});

import { apiRequest } from "@/lib/api/client";
import {
  getCurrentEcclesiasticalYear,
  normalizeCurrentEcclesiasticalYear,
} from "./catalog-roles";

const mockApiRequest = vi.mocked(apiRequest);

describe("getCurrentEcclesiasticalYear", () => {
  beforeEach(() => mockApiRequest.mockReset());

  it("reads year_id from the real payload, which only has ecclesiastical_year_id", async () => {
    mockApiRequest.mockResolvedValue({
      data: {
        ecclesiastical_year_id: 1,
        name: "2026",
        start_date: "2026-01-01",
        end_date: "2026-12-31",
        active: true,
      },
    });

    await expect(getCurrentEcclesiasticalYear()).resolves.toEqual({
      year_id: 1,
      start_date: "2026-01-01",
      end_date: "2026-12-31",
    });
  });

  it("keeps working with a payload that already says year_id", () => {
    expect(normalizeCurrentEcclesiasticalYear({ year_id: 4 })?.year_id).toBe(4);
  });

  it("is null when the API answers with no year", async () => {
    mockApiRequest.mockResolvedValue(undefined);
    await expect(getCurrentEcclesiasticalYear()).resolves.toBeNull();
    expect(normalizeCurrentEcclesiasticalYear({})).toBeNull();
  });
});
