import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

/**
 * Pending items per review queue for the signed-in actor
 * (`GET /review-queues/counts`). Each count equals the pending list of that
 * queue; `null` means the actor cannot open the queue. The server also sends
 * `role_assignments`, ignored here: no client creates those requests, so the
 * panel has no queue for them.
 */
export type ReviewQueueCounts = {
  transfers: number | null;
  membership: number | null;
  club_enrollments: number | null;
  /** Specialties waiting for a decision (tab «Especialidades»). */
  honors: number | null;
  /** Class requirements only (tab «Requisitos de clase»); honors are never counted here too. */
  evidence: number | null;
  instructor_proposals: number | null;
  investitures: number | null;
  certificate_imports: number | null;
  institutional_certificates: number | null;
  certification_requirements: number | null;
  certification_final: number | null;
  service_credentials: number | null;
  evidence_folders: number | null;
};

export type ReviewQueueCountKey = keyof ReviewQueueCounts;

/**
 * ISO date of the oldest pending item per queue, read from the same filter as
 * its count. `null` when the count is `null` or `0`, and also when the read
 * failed: a queue can have a count and no date.
 */
export type ReviewQueueOldest = Record<ReviewQueueCountKey, string | null>;

export type ReviewQueueCountsWithOldest = {
  counts: ReviewQueueCounts;
  oldest: Partial<ReviewQueueOldest>;
};

/** Without options (the sidebar) the shape is the plain counts, as before. */
export async function fetchReviewQueueCounts(): Promise<ReviewQueueCounts>;
export async function fetchReviewQueueCounts(options: {
  includeOldest: true;
}): Promise<ReviewQueueCountsWithOldest>;
export async function fetchReviewQueueCounts(options?: {
  includeOldest: true;
}): Promise<ReviewQueueCounts | ReviewQueueCountsWithOldest> {
  if (options?.includeOldest) {
    const res = await apiRequest<unknown>("/review-queues/counts", { params: { include: "oldest" } });
    const data = unwrapApiData<{ counts: ReviewQueueCounts; oldest?: Partial<ReviewQueueOldest> | null }>(res);
    return { counts: data.counts, oldest: data.oldest ?? {} };
  }
  const res = await apiRequest<unknown>("/review-queues/counts");
  const data = unwrapApiData<{ counts: ReviewQueueCounts }>(res);
  return data.counts;
}

/**
 * One section of the membership badge (`GET /review-queues/membership-sections`):
 * same reach as `counts.membership`, so the `pending` of all sections add up to
 * it. Only sections with something pending, most pending first.
 */
export type MembershipPendingSection = {
  club_section_id: number;
  club_name: string | null;
  club_type_name: string | null;
  pending: number;
  mode: "approve" | "verify-only";
};

export async function fetchMembershipPendingSections(): Promise<MembershipPendingSection[]> {
  const res = await apiRequest<unknown>("/review-queues/membership-sections");
  const data = unwrapApiData<{ sections: MembershipPendingSection[] }>(res);
  return Array.isArray(data.sections) ? data.sections : [];
}
