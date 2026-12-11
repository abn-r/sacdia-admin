import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...original, apiRequest: vi.fn() };
});

import { apiRequest } from "@/lib/api/client";
import { fetchReviewQueueCounts } from "./review-queues";

const mockApiRequest = vi.mocked(apiRequest);

const COUNTS = {
  transfers: 3,
  role_assignments: null,
  membership: 0,
  club_enrollments: 2,
  honors: null,
  evidence: null,
  instructor_proposals: null,
  investitures: 1,
  certificate_imports: null,
  institutional_certificates: null,
  certification_requirements: null,
  certification_final: null,
  service_credentials: 0,
  evidence_folders: null,
};

beforeEach(() => {
  mockApiRequest.mockReset();
});

describe("fetchReviewQueueCounts", () => {
  it("keeps the sidebar call as it was: no include, plain counts", async () => {
    mockApiRequest.mockResolvedValue({ status: "success", data: { counts: COUNTS } });

    const counts = await fetchReviewQueueCounts();

    expect(mockApiRequest).toHaveBeenCalledWith("/review-queues/counts");
    expect(counts).toEqual(COUNTS);
  });

  it("asks for the oldest item per queue when Inicio needs the ages", async () => {
    mockApiRequest.mockResolvedValue({
      status: "success",
      data: { counts: COUNTS, oldest: { transfers: "2026-11-20T10:00:00.000Z", club_enrollments: null } },
    });

    const result = await fetchReviewQueueCounts({ includeOldest: true });

    expect(mockApiRequest).toHaveBeenCalledWith("/review-queues/counts", { params: { include: "oldest" } });
    expect(result.counts).toEqual(COUNTS);
    expect(result.oldest.transfers).toBe("2026-11-20T10:00:00.000Z");
    expect(result.oldest.club_enrollments).toBeNull();
  });

  it("reads a response without oldest as no dates at all", async () => {
    mockApiRequest.mockResolvedValue({ status: "success", data: { counts: COUNTS } });

    const result = await fetchReviewQueueCounts({ includeOldest: true });

    expect(result.oldest).toEqual({});
  });
});
