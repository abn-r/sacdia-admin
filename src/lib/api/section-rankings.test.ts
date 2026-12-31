import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...original, apiRequest: vi.fn() };
});

import { apiRequest } from "@/lib/api/client";
import * as sectionRankings from "./section-rankings";

const { listSectionRankings, sectionRankingsParams } = sectionRankings;
const mockApiRequest = vi.mocked(apiRequest);

beforeEach(() => {
  mockApiRequest.mockReset();
});

describe("listSectionRankings", () => {
  it("reads club, field, composition and the summary of the whole filter", async () => {
    mockApiRequest.mockResolvedValue({
      data: [
        {
          club_section_id: 5,
          section_name: "Conquistadores",
          club_id: 9,
          club_name: "Club Orión",
          club_type_id: 2,
          local_field_id: 3,
          local_field_name: "Campo Valle Alto",
          composite_score_pct: 68,
          rank_position: 4,
          active_enrollment_count: 36,
          composite_calculated_at: "2026-12-09T08:10:00.000Z",
          composition: { class_pct: 61, investiture_pct: 74, camporee_pct: 70 },
        },
        { club_section_id: 6, section_name: "Aventureros", active_enrollment_count: 1, composition: null },
      ],
      total: 2,
      page: 1,
      limit: 20,
      summary: { avg_pct: 64, at_least_70: 1, from_50_to_69: 1, below_50: 0, without_score: 0 },
    });

    const result = await listSectionRankings({ yearId: 3, unionId: 1, sort: "progress_asc" });

    expect(result.items[0]).toMatchObject({
      club_name: "Club Orión",
      local_field_name: "Campo Valle Alto",
      composition: { class_pct: 61, investiture_pct: 74, camporee_pct: 70 },
    });
    expect(result.items[0]).not.toHaveProperty("rank_position");
    expect(result.items[1]?.composition).toBeNull();
    expect(result.summary).toEqual({
      avg_pct: 64,
      at_least_70: 1,
      from_50_to_69: 1,
      below_50: 0,
      without_score: 0,
    });
  });

  it("throws so the tab shows its own error block", async () => {
    mockApiRequest.mockRejectedValue(new Error("boom"));
    await expect(listSectionRankings({ yearId: 3 })).rejects.toThrow("boom");
  });

  it("no longer offers a per-member list", () => {
    expect(sectionRankings).not.toHaveProperty("getSectionMembers");
    expect(sectionRankings).not.toHaveProperty("getSectionMembersFromClient");
  });
});

describe("sectionRankingsParams", () => {
  it("sends the territory, type and sort and drops empty ids", () => {
    expect(
      sectionRankingsParams({ yearId: 3, localFieldId: 4, clubTypeId: 2, unionId: 0, sort: "progress_asc", page: 2, limit: 20 }),
    ).toEqual({
      year_id: 3,
      local_field_id: 4,
      union_id: undefined,
      club_type_id: 2,
      club_id: undefined,
      sort: "progress_asc",
      page: 2,
      limit: 20,
    });
  });
});
