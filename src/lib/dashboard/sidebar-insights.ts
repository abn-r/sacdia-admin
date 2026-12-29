import { fetchOperationsDashboard } from "@/lib/api/operations-dashboard";
import { fetchReviewQueueCounts, type ReviewQueueCounts } from "@/lib/api/review-queues";
import type { AuthUser } from "@/lib/auth/types";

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

type SidebarScope = Pick<SidebarInsights, "scopeName" | "scopeIsGlobal">;

/** Name the operations dashboard gives to the "all" scope. */
const GLOBAL_SCOPE_NAME = "Todos";

/**
 * Scope name from `/auth/me`, which resolves the same roles ladder as the
 * dashboard. Null when the session does not name it: a coordinator (`open`),
 * whose scope is a set of sections, or an API that sends no `name`.
 */
export function sidebarScopeFromSession(user: Pick<AuthUser, "authorization">): SidebarScope | null {
  const territory = user.authorization?.territory;
  if (territory?.level === "all") return { scopeName: GLOBAL_SCOPE_NAME, scopeIsGlobal: true };
  if (territory?.level !== "division" && territory?.level !== "union" && territory?.level !== "local_field") {
    return null;
  }
  const scopeName = territory.name?.trim();
  return scopeName ? { scopeName, scopeIsGlobal: false } : null;
}

async function loadSidebarScope(user: Pick<AuthUser, "authorization">): Promise<SidebarScope> {
  const known = sidebarScopeFromSession(user);
  if (known) return known;
  const { scope } = (await fetchOperationsDashboard({})).meta;
  return { scopeName: scope.name?.trim() || null, scopeIsGlobal: scope.level === "all" };
}

/** Inicio reads the counts with their oldest dates: asking the same merges both. */
async function loadSidebarQueues(onHome: boolean): Promise<ReviewQueueCounts> {
  return onHome ? (await fetchReviewQueueCounts({ includeOldest: true })).counts : fetchReviewQueueCounts();
}

/**
 * Server-only. Never throws: the sidebar is decoration and must not break the
 * layout. The layout does not await the returned promise, so page render is not
 * blocked. Counts are not cached by the backend, so a decision shows up on the
 * next render (`router.refresh()`).
 */
export async function loadSidebarInsights(
  user: Pick<AuthUser, "authorization">,
  { onHome = false }: { onHome?: boolean } = {},
): Promise<SidebarInsights> {
  const [scope, queues] = await Promise.allSettled([loadSidebarScope(user), loadSidebarQueues(onHome)]);
  return {
    ...(scope.status === "fulfilled" ? scope.value : { scopeName: null, scopeIsGlobal: false }),
    counts: queues.status === "fulfilled" ? sidebarCountsFromReviewQueues(queues.value) : {},
  };
}
