import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

/**
 * Pending items per review queue for the signed-in actor
 * (`GET /review-queues/counts`). Each count equals the pending list of that
 * queue; `null` means the actor cannot open the queue.
 */
export type ReviewQueueCounts = {
  transfers: number | null;
  role_assignments: number | null;
  membership: number | null;
  club_enrollments: number | null;
  honors: number | null;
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

export async function fetchReviewQueueCounts(): Promise<ReviewQueueCounts> {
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
