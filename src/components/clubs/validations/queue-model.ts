import type {
  IdName,
  PendingClassItem,
  PendingHonorItem,
  ResolvedDecision,
  ReviewQueueFilters,
} from "@/lib/api/evidence-review";
import type { HonorInstructorProposal } from "@/lib/api/honor-instructor-proposals";

/** Tabs of "Especialidades y clases" (`?tab=`), one per kind of decision plus what was already decided. */
export type ClassesTab = "honors" | "classes" | "instructors" | "resolved";

export const CLASSES_TABS: readonly ClassesTab[] = ["honors", "classes", "instructors", "resolved"];

/** Values of the previous layouts: Por aprobar / Evidencias / Historial and the older honors / sections / modules. */
const LEGACY_TAB_ALIASES: Record<string, ClassesTab> = {
  pending: "honors",
  evidence: "classes",
  history: "resolved",
  sections: "classes",
  modules: "classes",
};

export type ClassesAccess = {
  /** Reads the evidence-review queue (`coordination.hub_view`). */
  queue: boolean;
  /** Reviews instructor proposals (`honors.review_instructor_proposals`). */
  proposals: boolean;
};

/** Tabs the actor can see, in display order; the first is the default. */
export function availableClassesTabs(access: ClassesAccess): ClassesTab[] {
  if (!access.queue) return [];
  const tabs: ClassesTab[] = ["honors", "classes"];
  if (access.proposals) tabs.push("instructors");
  tabs.push("resolved");
  return tabs;
}

/** Maps a raw `?tab=` to a tab the actor can see; an unknown or forbidden value falls back to the first. */
export function resolveClassesTab(
  raw: string | null | undefined,
  available: readonly ClassesTab[],
): ClassesTab {
  const first = available[0] ?? "honors";
  if (!raw) return first;
  const mapped =
    LEGACY_TAB_ALIASES[raw] ?? (CLASSES_TABS.includes(raw as ClassesTab) ? (raw as ClassesTab) : null);
  return mapped && available.includes(mapped) ? mapped : first;
}

export const QUEUE_PAGE_SIZE = 20;
export const QUEUE_PAGE_SIZES = [20, 50, 100] as const;

export type QueueParams = {
  q: string;
  localFieldId: number | null;
  clubId: number | null;
  clubTypeId: number | null;
  page: number;
  limit: number;
};

function positiveInt(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function readQueueParams(search: { get(name: string): string | null }): QueueParams {
  return {
    q: search.get("q")?.trim() ?? "",
    localFieldId: positiveInt(search.get("local_field_id")),
    clubId: positiveInt(search.get("club_id")),
    clubTypeId: positiveInt(search.get("club_type_id")),
    page: positiveInt(search.get("page")) ?? 1,
    limit: (QUEUE_PAGE_SIZES as readonly number[]).includes(Number(search.get("limit")))
      ? Number(search.get("limit"))
      : QUEUE_PAGE_SIZE,
  };
}

export function toQueueFilters(params: QueueParams): ReviewQueueFilters {
  return {
    ...(params.q ? { q: params.q } : {}),
    ...(params.localFieldId ? { local_field_id: params.localFieldId } : {}),
    ...(params.clubId ? { club_id: params.clubId } : {}),
    ...(params.clubTypeId ? { club_type_id: params.clubTypeId } : {}),
  };
}

export function hasActiveFilters(params: QueueParams): boolean {
  return Boolean(params.q || params.localFieldId || params.clubId || params.clubTypeId);
}

/** A row of any tab. Resolved rows carry what was decided; the others are waiting for a decision. */
export type QueueRow =
  | { kind: "honor"; key: string; item: PendingHonorItem }
  | { kind: "class"; key: string; item: PendingClassItem }
  | { kind: "proposal"; key: string; item: HonorInstructorProposal }
  | { kind: "resolved"; key: string; item: ResolvedDecision };

export type PendingRow = Exclude<QueueRow, { kind: "resolved" }>;

export function honorRow(item: PendingHonorItem): QueueRow {
  return { kind: "honor", key: `honor:${item.id}`, item };
}
export function classRow(item: PendingClassItem): QueueRow {
  return { kind: "class", key: `class:${item.id}`, item };
}
export function proposalRow(item: HonorInstructorProposal): QueueRow {
  return { kind: "proposal", key: `proposal:${item.proposal_id}`, item };
}
export function resolvedRow(item: ResolvedDecision): QueueRow {
  return { kind: "resolved", key: `resolved:${item.kind}:${item.id}`, item };
}

export type RowPlace = {
  memberName: string;
  club: IdName | null;
  clubType: IdName | null;
  localField: IdName | null;
};

/** Member, club, club type and local field of a row, whatever its kind. */
export function rowPlace(row: QueueRow): RowPlace {
  switch (row.kind) {
    case "honor":
    case "class":
      return {
        memberName: row.item.member_name,
        club:
          row.item.club_id !== null && row.item.club_name
            ? { id: row.item.club_id, name: row.item.club_name }
            : null,
        clubType: row.item.club_type,
        localField: row.item.local_field,
      };
    case "proposal":
      return {
        memberName: row.item.member?.display_name ?? "—",
        club: row.item.member?.club ?? null,
        clubType: row.item.member?.club_type ?? null,
        localField: row.item.member?.local_field ?? null,
      };
    case "resolved":
      return {
        memberName: row.item.member.name,
        club: row.item.club,
        clubType: row.item.club_type,
        localField: row.item.local_field,
      };
  }
}

/** Name of what was decided: the honor, or the class requirement. */
export function rowTitle(row: QueueRow): string {
  switch (row.kind) {
    case "honor":
      return row.item.entity_name || row.item.section_name;
    case "class":
      return row.item.section_name || row.item.entity_name || "—";
    case "proposal":
      return row.item.honor?.name ?? "—";
    case "resolved":
      return row.item.what;
  }
}

/** Index of the first row with this key, or -1. */
export function indexOfKey(rows: readonly QueueRow[], key: string | null): number {
  return key === null ? -1 : rows.findIndex((row) => row.key === key);
}
