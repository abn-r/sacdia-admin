import { describe, expect, it } from "vitest";

import type { ReviewQueueCounts } from "@/lib/api/review-queues";

import { sidebarCountsFromReviewQueues } from "./sidebar-insights";

function queues(overrides: Partial<ReviewQueueCounts> = {}): ReviewQueueCounts {
  return {
    transfers: null,
    role_assignments: null,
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
          role_assignments: 3,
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
      "requests-assignments": 3,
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
