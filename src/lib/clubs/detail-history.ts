import type { ClubHistoryItem } from "@/lib/api/club-detail";
import { todayInDisplayZone } from "@/lib/format-locale";

/** What part of the club an event changed: its roles, a section or the club's own data. */
export type HistoryType = "role" | "section" | "club";

/**
 * Event type from its kind; older payloads without a kind fall back to the
 * audited entity.
 */
export function historyType(item: ClubHistoryItem): HistoryType {
  const kind = item.kind ?? "";
  if (kind.startsWith("CLUB_ROLE_") || kind.startsWith("DIRECTOR_")) return "role";
  if (kind.startsWith("SECTION_")) return "section";
  if (kind.startsWith("CLUB_")) return "club";
  if (item.entity_type === "club_section") return "section";
  if (item.entity_type === "club") return "club";
  return "role";
}

/**
 * Section the event belongs to, as a filter value: the section id, or "club"
 * for club-wide events. Older payloads without `section_id` only resolve to a
 * section when the entity is the section itself.
 */
export function historySectionKey(item: ClubHistoryItem): string {
  if (item.section_id != null) return String(item.section_id);
  if (item.entity_type === "club_section") return item.entity_id;
  return "club";
}

export type HistoryFilters = { section: string; type: "all" | HistoryType };

/**
 * Client-side filters. The history endpoint takes no filters (only `limit`
 * and `cursor`), so these only see the pages already loaded.
 */
export function filterHistoryItems(
  items: ClubHistoryItem[],
  filters: HistoryFilters | string,
): ClubHistoryItem[] {
  const { section, type } = typeof filters === "string" ? { section: filters, type: "all" as const } : filters;
  return items.filter(
    (item) =>
      (section === "all" || historySectionKey(item) === section) &&
      (type === "all" || historyType(item) === type),
  );
}

/** Loaded events per section filter value ("club" or a section id). */
export function historySectionCounts(items: ClubHistoryItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = historySectionKey(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** "YYYY-MM-DD" of an instant in the display zone. */
export function historyDayKey(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value.slice(0, 10) : todayInDisplayZone(date);
}

/** Events grouped by day in the display zone, keeping the server order (newest first). */
export function groupHistoryByDay(items: ClubHistoryItem[]): { day: string; items: ClubHistoryItem[] }[] {
  const groups: { day: string; items: ClubHistoryItem[] }[] = [];
  for (const item of items) {
    const day = historyDayKey(item.created_at);
    const last = groups.at(-1);
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

export function historyEventKey(item: ClubHistoryItem): string {
  return item.audit_log_id;
}

/** Created (something added), updated (changed) or deleted (removed or turned off). */
export type HistoryTone = "CREATED" | "UPDATED" | "DELETED";

const TONE_BY_KIND: Record<string, HistoryTone> = {
  CLUB_ROLE_ASSIGNED: "CREATED",
  DIRECTOR_SUCCESSION_SCHEDULED: "CREATED",
  SECTION_CREATED: "CREATED",
  SECTION_ENABLED: "CREATED",
  CLUB_CREATED: "CREATED",
  CLUB_REACTIVATED: "CREATED",
  CLUB_ROLE_UPDATED: "UPDATED",
  DIRECTOR_SUCCEEDED: "UPDATED",
  DIRECTOR_SUCCESSION_REPLACED: "UPDATED",
  SECTION_UPDATED: "UPDATED",
  CLUB_UPDATED: "UPDATED",
  CLUB_ROLE_REVOKED: "DELETED",
  DIRECTOR_SUCCESSION_CANCELLED: "DELETED",
  SECTION_DISABLED: "DELETED",
  CLUB_DEACTIVATED: "DELETED",
};

export function historyTone(item: ClubHistoryItem): HistoryTone {
  const byKind = item.kind ? TONE_BY_KIND[item.kind] : undefined;
  if (byKind) return byKind;
  if (item.action === "CREATED" || item.action === "DELETED") return item.action;
  return "UPDATED";
}

export type HistoryMessageKey =
  | "roleAssigned"
  | "roleUpdated"
  | "roleRevoked"
  | "directorSucceeded"
  | "directorScheduled"
  | "directorReplaced"
  | "directorCancelled"
  | "sectionCreated"
  | "feeChanged"
  | "soulsChanged"
  | "sectionUpdated"
  | "sectionEnabled"
  | "sectionDisabled"
  | "clubUpdated"
  | "clubDeactivated"
  | "clubReactivated"
  | "clubCreated";

export type HistoryMessage = {
  key: HistoryMessageKey;
  /** Raw role name to translate, when the sentence names a role. */
  role: string | null;
  target: string | null;
  from: string | null;
  to: string | null;
};

function text(value: unknown): string | null {
  if (value == null) return null;
  const out = String(value).trim();
  return out.length > 0 ? out : null;
}

const KEY_BY_KIND: Record<string, HistoryMessageKey> = {
  CLUB_ROLE_ASSIGNED: "roleAssigned",
  CLUB_ROLE_UPDATED: "roleUpdated",
  CLUB_ROLE_REVOKED: "roleRevoked",
  DIRECTOR_SUCCEEDED: "directorSucceeded",
  DIRECTOR_SUCCESSION_SCHEDULED: "directorScheduled",
  DIRECTOR_SUCCESSION_REPLACED: "directorReplaced",
  DIRECTOR_SUCCESSION_CANCELLED: "directorCancelled",
  SECTION_CREATED: "sectionCreated",
  SECTION_ENABLED: "sectionEnabled",
  SECTION_DISABLED: "sectionDisabled",
  CLUB_UPDATED: "clubUpdated",
  CLUB_DEACTIVATED: "clubDeactivated",
  CLUB_REACTIVATED: "clubReactivated",
  CLUB_CREATED: "clubCreated",
};

/**
 * What the event says, as a message key plus its facts. Null when the kind is
 * unknown: the caller falls back to the server summary.
 */
export function historyMessage(item: ClubHistoryItem): HistoryMessage | null {
  const details = item.details ?? {};
  const facts = {
    role: text(details.role_name),
    target: text(details.target_name),
    from: text(details.from),
    to: text(details.to),
  };
  if (item.kind === "SECTION_UPDATED") {
    const field = text(details.field);
    if (field === "fee" && facts.from != null && facts.to != null) return { key: "feeChanged", ...facts };
    if (field === "souls_target" && facts.from != null && facts.to != null) {
      return { key: "soulsChanged", ...facts };
    }
    return { key: "sectionUpdated", ...facts };
  }
  const key = item.kind ? KEY_BY_KIND[item.kind] : undefined;
  return key ? { key, ...facts } : null;
}
