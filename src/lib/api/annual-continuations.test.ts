import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...original,
    apiRequest: vi.fn(),
    apiRequestFromClient: vi.fn(),
  };
});

import { apiRequest, apiRequestFromClient } from "@/lib/api/client";
import {
  listAllAnnualContinuationsFromClient,
  countToEnroll,
  listAnnualContinuations,
  unwrapContinuationTotal,
  submitAnnualContinuationsFromClient,
  unwrapContinuationItems,
} from "./annual-continuations";

const mockApiRequest = vi.mocked(apiRequest);
const mockApiRequestFromClient = vi.mocked(apiRequestFromClient);

const ITEM = {
  user_id: "user-av-graduate-uuid",
  name: "Eva Ávila Cruz",
  base_section_id: 101,
  ecclesiastical_year_id: 2026,
  annual_status: "not_enrolled" as const,
  current_role: null,
  eligibility: "eligible" as const,
  blocked_reason: null,
  suggested_class: { status: "resolved" as const, class_id: 201 },
};

describe("annual-continuations API", () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
    mockApiRequestFromClient.mockReset();
  });

  it("unwraps nested paginated envelope", () => {
    expect(
      unwrapContinuationItems({
        status: "success",
        data: { data: [ITEM], meta: { total: 1 } },
      }),
    ).toEqual([ITEM]);
  });

  it("lists continuations on the dest section path", async () => {
    mockApiRequest.mockResolvedValue({
      status: "success",
      data: { data: [ITEM], meta: { total: 1 } },
    });

    const rows = await listAnnualContinuations(101, { limit: 100 });

    expect(mockApiRequest).toHaveBeenCalledWith(
      "/club-sections/101/annual-continuations",
      { params: { limit: 100 } },
    );
    expect(rows).toEqual([ITEM]);
  });

  it("posts user_ids and never calls annual-enroll", async () => {
    mockApiRequestFromClient.mockResolvedValue({
      status: "success",
      data: {
        results: [
          {
            user_id: ITEM.user_id,
            outcome: "enrolled",
            club_section_id: 101,
            ecclesiastical_year_id: 2026,
            enrollment_id: 99,
            error_code: null,
          },
        ],
      },
    });

    const results = await submitAnnualContinuationsFromClient(101, [ITEM.user_id]);

    expect(mockApiRequestFromClient).toHaveBeenCalledWith(
      "/club-sections/101/annual-continuations",
      {
        method: "POST",
        body: { user_ids: [ITEM.user_id] },
      },
    );
    expect(JSON.stringify(mockApiRequestFromClient.mock.calls)).not.toContain(
      "annual-enroll",
    );
    expect(results[0]?.outcome).toBe("enrolled");
  });
  it("reads meta.total from the paginated payload", () => {
    expect(unwrapContinuationTotal({ data: { data: [ITEM], meta: { total: 130 } } })).toBe(130);
    expect(unwrapContinuationTotal({ data: [ITEM] })).toBeNull();
  });

  it("walks every page so nobody beyond 100 is lost and reports the real total", async () => {
    const row = (n: number) => ({ ...ITEM, user_id: `u-${n}` });
    const first = Array.from({ length: 100 }, (_, n) => row(n));
    const second = Array.from({ length: 30 }, (_, n) => row(100 + n));
    mockApiRequestFromClient
      .mockResolvedValueOnce({ data: { data: first, meta: { total: 130 } } })
      .mockResolvedValueOnce({ data: { data: second, meta: { total: 130 } } });

    const page = await listAllAnnualContinuationsFromClient(101);

    expect(page.total).toBe(130);
    expect(page.items).toHaveLength(130);
    expect(mockApiRequestFromClient).toHaveBeenCalledTimes(2);
    expect(mockApiRequestFromClient.mock.calls[1][1]).toEqual({ params: { page: 2, limit: 100 } });
  });

  it("stops after one page when the API sent no meta", async () => {
    mockApiRequestFromClient.mockResolvedValueOnce({ data: [ITEM] });

    const page = await listAllAnnualContinuationsFromClient(101);

    expect(page).toEqual({ items: [ITEM], total: 1, toEnroll: 1 });
    expect(mockApiRequestFromClient).toHaveBeenCalledTimes(1);
  });

  it("counts only not_enrolled candidates across every page", async () => {
    const row = (n: number, source: string) => ({ ...ITEM, user_id: `u-${n}`, source });
    const first = Array.from({ length: 100 }, (_, n) => row(n, n < 90 ? "not_enrolled" : "historical"));
    const second = Array.from({ length: 30 }, (_, n) => row(100 + n, n < 10 ? "not_enrolled" : "type_jump"));
    mockApiRequestFromClient
      .mockResolvedValueOnce({ data: { data: first, meta: { total: 130 } } })
      .mockResolvedValueOnce({ data: { data: second, meta: { total: 130 } } });

    const page = await listAllAnnualContinuationsFromClient(101);

    expect(page.total).toBe(130);
    expect(page.toEnroll).toBe(100);
  });

  it("falls back to the total when an older API sends no source", () => {
    expect(countToEnroll([ITEM, { ...ITEM, user_id: "b" }], 7)).toBe(7);
    expect(countToEnroll([{ ...ITEM, source: "historical" }, ITEM], 2)).toBe(2);
    expect(countToEnroll([], 0)).toBe(0);
  });
});
