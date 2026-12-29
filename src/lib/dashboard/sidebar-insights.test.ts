import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ReviewQueueCounts } from "@/lib/api/review-queues";

const fetchDashboard = vi.fn();
const fetchCounts = vi.fn();
vi.mock("@/lib/api/operations-dashboard", () => ({
  fetchOperationsDashboard: (...args: unknown[]) => fetchDashboard(...args),
}));
vi.mock("@/lib/api/review-queues", () => ({
  fetchReviewQueueCounts: (...args: unknown[]) => fetchCounts(...args),
}));

import type { AuthorizationTerritory } from "@/lib/auth/types";

import { loadSidebarInsights, sidebarCountsFromReviewQueues } from "./sidebar-insights";

function queues(overrides: Partial<ReviewQueueCounts> = {}): ReviewQueueCounts {
  return {
    transfers: null,
    membership: null,
    club_enrollments: null,
    honors: null,
    evidence: null,
    instructor_proposals: null,
    investitures: null,
    certificate_imports: null,
    institutional_certificates: null,
    certification_requirements: null,
    certification_final: null,
    service_credentials: null,
    evidence_folders: null,
    ...overrides,
  };
}

describe("sidebarCountsFromReviewQueues", () => {
  it("attaches every queue to its sidebar id", () => {
    expect(
      sidebarCountsFromReviewQueues(
        queues({
          transfers: 2,
          membership: 4,
          club_enrollments: 1,
          investitures: 6,
          certificate_imports: 1,
          institutional_certificates: 2,
          service_credentials: 5,
          evidence_folders: 7,
        }),
      ),
    ).toEqual({
      "requests-transfers": 2,
      "requests-membership": 4,
      "club-enrollments-review": 1,
      "investiture-requests": 6,
      "certificate-bulk-imports": 1,
      "institutional-certificate-requests": 2,
      "service-credentials-review": 5,
      "clubs-evidence-folders-list": 7,
    });
  });

  it("adds up the queues that share one screen, ignoring the ones the actor cannot open", () => {
    const counts = sidebarCountsFromReviewQueues(
      queues({ honors: 4, evidence: 5, instructor_proposals: null, certification_requirements: 1, certification_final: 2 }),
    );
    expect(counts["validations-investitures"]).toBe(9);
    expect(counts["certifications-reviews"]).toBe(3);
  });

  it("keeps a zero for an open queue with nothing pending", () => {
    expect(sidebarCountsFromReviewQueues(queues({ transfers: 0 }))).toEqual({ "requests-transfers": 0 });
  });

  it("omits queues the actor cannot open and invalid values", () => {
    expect(sidebarCountsFromReviewQueues(queues({ transfers: Number.NaN, membership: -1 }))).toEqual({});
  });
});

describe("loadSidebarInsights", () => {
  const actor = (level: AuthorizationTerritory["level"], name?: string | null) => ({
    authorization: { territory: { level, name, division_id: null, union_id: null, local_field_id: null } },
  });

  beforeEach(() => {
    vi.resetAllMocks();
    fetchCounts.mockResolvedValue(queues({ transfers: 2 }));
    fetchDashboard.mockResolvedValue({ meta: { scope: { level: "coordinator", name: "Zona Norte" } } });
  });

  it.each([
    ["division", "División Interamericana", false],
    ["union", "Unión Norte", false],
    ["local_field", "Asociación Centro", false],
    ["all", "Todos", true],
  ] as const)("names a %s scope from the session, without the dashboard", async (level, scopeName, scopeIsGlobal) => {
    const insights = await loadSidebarInsights(actor(level, level === "all" ? null : scopeName));
    expect(insights).toEqual({ scopeName, scopeIsGlobal, counts: { "requests-transfers": 2 } });
    expect(fetchDashboard).not.toHaveBeenCalled();
  });

  it.each([
    ["a coordinator", actor("open")],
    ["an API that sends no name", actor("union")],
    ["a session without territory", {}],
  ])("asks the dashboard for %s", async (_who, user) => {
    expect((await loadSidebarInsights(user)).scopeName).toBe("Zona Norte");
    expect(fetchDashboard).toHaveBeenCalledTimes(1);
  });

  it("asks the counts as Inicio does when it is the page", async () => {
    fetchCounts.mockResolvedValue({ counts: queues({ transfers: 5 }), oldest: {} });
    const insights = await loadSidebarInsights(actor("union", "Unión Norte"), { onHome: true });
    expect(fetchCounts).toHaveBeenCalledWith({ includeOldest: true });
    expect(insights.counts).toEqual({ "requests-transfers": 5 });
  });

  it("never rejects", async () => {
    fetchDashboard.mockRejectedValue(new Error("403"));
    fetchCounts.mockRejectedValue(new Error("503"));
    expect(await loadSidebarInsights(actor("open"))).toEqual({ scopeName: null, scopeIsGlobal: false, counts: {} });
  });
});
