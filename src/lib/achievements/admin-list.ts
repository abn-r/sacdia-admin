import type { AchievementTier, AchievementType } from "@/lib/api/achievements";

/**
 * Adapter between what `GET /admin/achievements` and `/admin/achievements/categories`
 * return and what the Logros screen reads. Every field name the API might use
 * lives here, so a rename on the backend is a one-line change.
 */

type Raw = Record<string, unknown>;

export interface AchievementRow {
  id: number;
  name: string;
  description: string;
  type: AchievementType;
  tier: AchievementTier;
  points: number;
  secret: boolean;
  active: boolean;
  categoryId: number | null;
  prerequisiteId: number | null;
  prerequisiteName: string | null;
  criteria: unknown;
  badgeImageUrl: string | null;
  /** How many members have it. */
  earnedCount: number;
  /** How many are on their way. */
  inProgressCount: number;
  scope: string;
  repeatable: boolean;
  maxRepeats: number | null;
}

export interface CategoryRow {
  id: number;
  name: string;
  description: string;
  icon: string | null;
  order: number;
  active: boolean;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function positive(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function count(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

/** Counts of members: the single place that knows the field names. */
export function readMemberCounts(raw: Raw): { earned: number; inProgress: number } {
  const nested = raw._count && typeof raw._count === "object" ? (raw._count as Raw) : {};
  return {
    earned: count(raw.earned_count ?? raw.earnedCount ?? raw.unlock_count ?? nested.user_achievements),
    inProgress: count(raw.in_progress_count ?? raw.inProgressCount),
  };
}

export function toAchievementRow(raw: Raw): AchievementRow | null {
  const id = positive(raw.achievement_id ?? raw.id);
  if (!id) return null;
  const prerequisite =
    raw.prerequisite && typeof raw.prerequisite === "object" ? (raw.prerequisite as Raw) : null;
  const category = raw.category && typeof raw.category === "object" ? (raw.category as Raw) : null;
  const counts = readMemberCounts(raw);
  return {
    id,
    name: text(raw.name) || `#${id}`,
    description: text(raw.description),
    type: (text(raw.type) as AchievementType) || "THRESHOLD",
    tier: (text(raw.tier) as AchievementTier) || "BRONZE",
    points: count(raw.points),
    secret: raw.secret === true,
    active: raw.active !== false,
    categoryId: positive(raw.category_id ?? category?.achievement_category_id),
    prerequisiteId: positive(raw.prerequisite_id ?? prerequisite?.achievement_id),
    prerequisiteName: text(prerequisite?.name) || null,
    criteria: raw.criteria ?? null,
    badgeImageUrl: text(raw.badge_image_url) || null,
    earnedCount: counts.earned,
    inProgressCount: counts.inProgress,
    scope: text(raw.scope) || "GLOBAL",
    repeatable: raw.repeatable === true,
    maxRepeats: positive(raw.max_repeats),
  };
}

export function toCategoryRow(raw: Raw): CategoryRow | null {
  const id = positive(raw.achievement_category_id ?? raw.category_id ?? raw.id);
  if (!id) return null;
  return {
    id,
    name: text(raw.name) || `#${id}`,
    description: text(raw.description),
    icon: text(raw.icon) || null,
    order: typeof raw.display_order === "number" ? raw.display_order : 0,
    active: raw.active !== false,
  };
}

/** Items of a list payload in any of the wrappers the API has used. */
export function extractItems(payload: unknown): Raw[] {
  if (Array.isArray(payload)) return payload as Raw[];
  const root = payload as Raw | null;
  if (!root || typeof root !== "object") return [];
  if (Array.isArray(root.data)) return root.data as Raw[];
  const nested = root.data as Raw | null;
  if (nested && Array.isArray(nested.data)) return nested.data as Raw[];
  if (nested && Array.isArray(nested.items)) return nested.items as Raw[];
  if (Array.isArray(root.items)) return root.items as Raw[];
  return [];
}

export function toAchievementRows(payload: unknown): AchievementRow[] {
  return extractItems(payload).flatMap((raw) => {
    const row = toAchievementRow(raw);
    return row ? [row] : [];
  });
}

export function toCategoryRows(payload: unknown): CategoryRow[] {
  return extractItems(payload)
    .flatMap((raw) => {
      const row = toCategoryRow(raw);
      return row ? [row] : [];
    })
    .sort((a, b) => a.order - b.order || a.id - b.id);
}

// ─── Views over the rows ──────────────────────────────────────────────────────

export type AchievementShow = "on" | "off";

export interface AchievementFilter {
  show: AchievementShow;
  query: string;
}

export function filterAchievements(
  rows: readonly AchievementRow[],
  { show, query }: AchievementFilter,
): AchievementRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (show === "on" ? row.active : !row.active) &&
      (!needle || `${row.name} ${row.description}`.toLowerCase().includes(needle)),
  );
}

export interface AchievementSection {
  category: CategoryRow;
  rows: AchievementRow[];
}

/** Sections in category order; rows with an unknown category fall in a trailing «sin categoría» section (id 0). */
export function groupByCategory(
  rows: readonly AchievementRow[],
  categories: readonly CategoryRow[],
  noCategoryName: string,
): AchievementSection[] {
  const sections: AchievementSection[] = categories.map((category) => ({
    category,
    rows: rows.filter((row) => row.categoryId === category.id),
  }));
  const known = new Set(categories.map((category) => category.id));
  const orphans = rows.filter((row) => row.categoryId === null || !known.has(row.categoryId));
  if (orphans.length > 0) {
    sections.push({
      category: { id: 0, name: noCategoryName, description: "", icon: null, order: 9999, active: true },
      rows: orphans,
    });
  }
  return sections.filter((section) => section.rows.length > 0);
}

/** Active achievements that ask for this one first. */
export function dependentsOf(rows: readonly AchievementRow[], id: number): AchievementRow[] {
  return rows.filter((row) => row.active && row.prerequisiteId === id);
}

export interface AchievementsSummary {
  active: number;
  inactive: number;
  /** The active achievement most members have; null when nobody has any. */
  mostEarned: { name: string; count: number } | null;
}

export function summarizeAchievements(rows: readonly AchievementRow[]): AchievementsSummary {
  const active = rows.filter((row) => row.active);
  const top = [...active].sort((a, b) => b.earnedCount - a.earnedCount)[0];
  return {
    active: active.length,
    inactive: rows.length - active.length,
    mostEarned: top && top.earnedCount > 0 ? { name: top.name, count: top.earnedCount } : null,
  };
}

/** Active achievements that count against a category: blocks deleting it. */
export function activeInCategory(rows: readonly AchievementRow[], categoryId: number): number {
  return rows.filter((row) => row.active && row.categoryId === categoryId).length;
}

/** Category order after moving `id` one place up; unchanged when it is first or unknown. */
export function moveCategoryUp(categories: readonly CategoryRow[], id: number): CategoryRow[] {
  const index = categories.findIndex((category) => category.id === id);
  if (index <= 0) return [...categories];
  const next = [...categories];
  const [moved] = next.splice(index, 1);
  if (moved) next.splice(index - 1, 0, moved);
  return next;
}
