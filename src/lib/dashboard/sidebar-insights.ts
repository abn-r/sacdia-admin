import { fetchOperationsDashboard } from "@/lib/api/operations-dashboard";
import { fetchReviewQueueCounts, type ReviewQueueCounts } from "@/lib/api/review-queues";

/**
 * Pending work per sidebar item id. Only review queues the actor can open
 * appear here; a queue with nothing pending is `0` (shown dimmed), a queue the
 * actor cannot open is absent.
 */
export type SidebarQueueCounts = Readonly<Record<string, number>>;

export type SidebarInsights = {
  /** Name of the actor's territorial scope (association, union, division...). */
  scopeName: string | null;
  /** The actor sees everything ("all" scope): no place to name in a sentence. */
  scopeIsGlobal?: boolean;
  counts: SidebarQueueCounts;
};

export const EMPTY_SIDEBAR_INSIGHTS: SidebarInsights = { scopeName: null, counts: {} };

/** Sidebar item id → the queue counts it adds up. */
export const SIDEBAR_QUEUES: Readonly<Record<string, readonly (keyof ReviewQueueCounts)[]>> = {
  "requests-transfers": ["transfers"],
  "requests-assignments": ["role_assignments"],
  "requests-membership": ["membership"],
  "club-enrollments-review": ["club_enrollments"],
  // Specialties (`honors`), class requirements (`evidence`, never honors) and instructor proposals
  // are the three tabs of the validations screen; each is counted once.
  "validations-investitures": ["honors", "evidence", "instructor_proposals"],
  "investiture-requests": ["investitures"],
  "certificate-bulk-imports": ["certificate_imports"],
  "institutional-certificate-requests": ["institutional_certificates"],
  "certifications-reviews": ["certification_requirements", "certification_final"],
  "service-credentials-review": ["service_credentials"],
  "clubs-evidence-folders-list": ["evidence_folders"],
};

/** Maps the per-queue counts onto sidebar item ids, skipping queues the actor cannot open. */
export function sidebarCountsFromReviewQueues(queues: Partial<ReviewQueueCounts>): SidebarQueueCounts {
  const counts: Record<string, number> = {};
  for (const [id, keys] of Object.entries(SIDEBAR_QUEUES)) {
    const values = keys
      .map((key) => queues[key])
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0);
    if (values.length > 0) counts[id] = values.reduce((sum, value) => sum + value, 0);
  }
  return counts;
}

/**
 * Server-only. Never throws: the sidebar is decoration and must not break the
 * layout. The layout does not await the returned promise, so page render is not
 * blocked. Counts are not cached by the backend, so a decision shows up on the
 * next render (`router.refresh()`).
 */
export async function loadSidebarInsights(): Promise<SidebarInsights> {
  const [scope, queues] = await Promise.allSettled([
    fetchOperationsDashboard({}),
    fetchReviewQueueCounts(),
  ]);
  return {
    scopeName: scope.status === "fulfilled" ? scope.value.meta.scope.name?.trim() || null : null,
    scopeIsGlobal: scope.status === "fulfilled" && scope.value.meta.scope.level === "all",
    counts: queues.status === "fulfilled" ? sidebarCountsFromReviewQueues(queues.value) : {},
  };
}
