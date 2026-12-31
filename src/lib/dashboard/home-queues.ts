import type { LucideIcon } from "lucide-react";

import type {
  ReviewQueueCountKey,
  ReviewQueueCounts,
  ReviewQueueOldest,
} from "@/lib/api/review-queues";
import { SIDEBAR_QUEUES } from "@/lib/dashboard/sidebar-insights";
import {
  QUEUE_SLA_DAYS,
  queueTiming,
  sortQueueRows,
  type QueueTiming,
  type ReviewQueueKey,
} from "@/lib/review-queues/timing";
import { sidebarItems, type NavSubItem } from "@/navigation/sidebar/sidebar-items";

/**
 * Inicio's view of the review queues: the counts of
 * `GET /review-queues/counts` become one row per sidebar queue (10), in four
 * groups. Href, icon and the counts each row adds up come from the sidebar
 * (`SIDEBAR_QUEUES`), so a row and its menu entry never point at different
 * screens or show different figures. Age and «Atrasado» come from
 * `queueTiming` + `QUEUE_SLA_DAYS`, the same rule each queue screen uses.
 */

export type HomeQueueGroupId = "requests" | "validations" | "certificates" | "folders";

/** Display order of the groups in the bar and its legend. */
export const HOME_QUEUE_GROUPS: readonly HomeQueueGroupId[] = [
  "requests",
  "validations",
  "certificates",
  "folders",
];

export type HomeQueueId =
  | "transfers"
  | "membership"
  | "enrollments"
  | "classes"
  | "investitures"
  | "gm"
  | "certImports"
  | "certifications"
  | "counseling"
  | "folders";

type HomeQueueDefinition = { id: HomeQueueId; sidebarId: string; group: HomeQueueGroupId };

/** Row → sidebar item. The order is the tie-break of last resort (after urgency, size and name). */
export const HOME_QUEUES: readonly HomeQueueDefinition[] = [
  { id: "transfers", sidebarId: "requests-transfers", group: "requests" },
  { id: "membership", sidebarId: "requests-membership", group: "requests" },
  { id: "enrollments", sidebarId: "club-enrollments-review", group: "requests" },
  { id: "classes", sidebarId: "validations-investitures", group: "validations" },
  { id: "investitures", sidebarId: "investiture-requests", group: "validations" },
  { id: "gm", sidebarId: "institutional-certificate-requests", group: "validations" },
  { id: "certImports", sidebarId: "certificate-bulk-imports", group: "certificates" },
  { id: "certifications", sidebarId: "certifications-reviews", group: "certificates" },
  { id: "counseling", sidebarId: "service-credentials-review", group: "certificates" },
  { id: "folders", sidebarId: "clubs-evidence-folders-list", group: "folders" },
];

/** Backend count key → the queue key of `timing.ts` that holds its deadline. */
const TIMING_KEY: Readonly<Record<ReviewQueueCountKey, ReviewQueueKey>> = {
  transfers: "transfers",
  membership: "membership",
  club_enrollments: "clubEnrollments",
  honors: "honors",
  evidence: "evidence",
  instructor_proposals: "instructors",
  investitures: "investitures",
  certificate_imports: "certificateImports",
  institutional_certificates: "institutionalCertificates",
  certification_requirements: "certifications",
  certification_final: "certifications",
  service_credentials: "serviceCredentials",
  evidence_folders: "evidenceFolders",
};

type SidebarLeaf = { url: string; icon?: LucideIcon };

function collectLeaves(): ReadonlyMap<string, SidebarLeaf> {
  const leaves = new Map<string, SidebarLeaf>();
  const visit = (item: NavSubItem) => {
    if (item.url) leaves.set(item.id, { url: item.url, icon: item.icon });
    item.subItems?.forEach(visit);
  };
  for (const group of sidebarItems) {
    for (const item of group.items) {
      if (item.subItems) item.subItems.forEach(visit);
      else leaves.set(item.id, { url: item.url, icon: item.icon });
    }
  }
  return leaves;
}

const SIDEBAR_LEAVES = collectLeaves();

export type HomeQueuePart = { key: ReviewQueueCountKey; count: number };

export type HomeQueueRow = {
  id: HomeQueueId;
  /** Label key. Who only verifies consent forms reads «Fichas por verificar», as in the sidebar. */
  nameKey: HomeQueueId | "consentVerify";
  group: HomeQueueGroupId;
  href: string;
  icon?: LucideIcon;
  count: number;
  /** What a combined row holds (especialidades, evidencias…); empty for single-count rows. */
  parts: HomeQueuePart[];
  /**
   * `age` with the oldest wait of its parts; late when any part passed its
   * own deadline. `unknown` when nothing waits or no date came back.
   */
  timing: QueueTiming;
};

export type HomeQueueGroup = {
  id: HomeQueueGroupId;
  total: number;
  /** Most urgent first. */
  rows: HomeQueueRow[];
};

export type HomeQueues = {
  /** Every queue the actor can open, most urgent first; empty queues last. */
  rows: HomeQueueRow[];
  /** Groups with at least one row, the one holding the most urgent queue first. */
  groups: HomeQueueGroup[];
  total: number;
  /** Queues with something waiting. */
  openCount: number;
  lateCount: number;
  /** The queue «Empezar por» opens: the most urgent one with work. */
  first?: HomeQueueRow;
};

export type BuildHomeQueuesInput = {
  counts: Partial<ReviewQueueCounts>;
  oldest?: Partial<ReviewQueueOldest>;
  /** Whether the actor can open a screen; a row only renders when it can. */
  canOpen: (href: string) => boolean;
  /** The actor verifies consent forms but does not review membership requests. */
  verifyOnlyMembership?: boolean;
  now?: number;
};

function rowTiming(
  parts: readonly HomeQueuePart[],
  oldest: Partial<ReviewQueueOldest>,
  now: number,
): QueueTiming {
  const ages = parts.flatMap((part) => {
    if (part.count <= 0) return [];
    const timing = queueTiming(
      { sentAt: oldest[part.key] ?? null },
      { slaDays: QUEUE_SLA_DAYS[TIMING_KEY[part.key]] ?? null, now },
    );
    return timing.kind === "age" ? [timing] : [];
  });
  if (ages.length === 0) return { kind: "unknown", late: false };
  const longest = ages.reduce((max, timing) => (timing.days > max.days ? timing : max));
  return { ...longest, late: ages.some((timing) => timing.late) };
}

function compareSizeThenOrder(a: HomeQueueRow, b: HomeQueueRow): number {
  return (
    b.count - a.count ||
    HOME_QUEUES.findIndex((q) => q.id === a.id) - HOME_QUEUES.findIndex((q) => q.id === b.id)
  );
}

/**
 * Late first, then the longest wait, then the larger queue. A queue with
 * work but no date (R12) goes after the dated ones; empty queues go last.
 */
export function sortHomeQueueRows(rows: readonly HomeQueueRow[]): HomeQueueRow[] {
  const bySize = [...rows].sort(compareSizeThenOrder);
  const withWork = bySize.filter((row) => row.count > 0);
  const empty = bySize.filter((row) => row.count === 0);
  return [...sortQueueRows(withWork, "due", (row) => row.timing), ...empty];
}

export function buildHomeQueues({
  counts,
  oldest = {},
  canOpen,
  verifyOnlyMembership = false,
  now = Date.now(),
}: BuildHomeQueuesInput): HomeQueues {
  const rows: HomeQueueRow[] = [];

  for (const definition of HOME_QUEUES) {
    const leaf = SIDEBAR_LEAVES.get(definition.sidebarId);
    const keys = SIDEBAR_QUEUES[definition.sidebarId] ?? [];
    if (!leaf || keys.length === 0) continue;

    const visible: HomeQueuePart[] = keys.flatMap((key) => {
      const value = counts[key];
      return typeof value === "number" && Number.isFinite(value) && value >= 0 ? [{ key, count: value }] : [];
    });
    // `null` for every key: the actor cannot open this queue.
    if (visible.length === 0 || !canOpen(leaf.url)) continue;

    rows.push({
      id: definition.id,
      nameKey: verifyOnlyMembership && definition.id === "membership" ? "consentVerify" : definition.id,
      group: definition.group,
      href: leaf.url,
      icon: leaf.icon,
      count: visible.reduce((sum, part) => sum + part.count, 0),
      parts: keys.length > 1 ? visible : [],
      timing: rowTiming(visible, oldest, now),
    });
  }

  const sorted = sortHomeQueueRows(rows);
  const groups: HomeQueueGroup[] = [];
  for (const row of sorted) {
    let group = groups.find((entry) => entry.id === row.group);
    if (!group) {
      group = { id: row.group, total: 0, rows: [] };
      groups.push(group);
    }
    group.rows.push(row);
    group.total += row.count;
  }

  const open = sorted.filter((row) => row.count > 0);
  return {
    rows: sorted,
    groups,
    total: open.reduce((sum, row) => sum + row.count, 0),
    openCount: open.length,
    lateCount: open.filter((row) => row.timing.late).length,
    first: open[0],
  };
}

/** Group totals in display order, only groups with work (the bar and its legend). */
export function groupTotalsForBar(queues: HomeQueues): { id: HomeQueueGroupId; total: number }[] {
  return HOME_QUEUE_GROUPS.flatMap((id) => {
    const group = queues.groups.find((entry) => entry.id === id);
    return group && group.total > 0 ? [{ id, total: group.total }] : [];
  });
}
