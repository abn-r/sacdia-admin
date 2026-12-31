import type {
  AchievementCriteria,
  AchievementTier,
  AchievementType,
} from "@/lib/api/achievements";

/**
 * Achievement rules in words. The backend stores `criteria` as JSON whose shape
 * depends on the type; the form edits a flat list of conditions and this module
 * converts both ways, and says each condition in plain language.
 *
 * Only the seven events SACDIA registers can be used (`GET /admin/achievements/events`
 * returns the same list and the API rejects any other name).
 */

export const ACHIEVEMENT_EVENTS = [
  "activity.attended",
  "honor.started",
  "honor.validated",
  "class.started",
  "class.completed",
  "camporee.participated",
  "member_of_month.awarded",
] as const;

export type AchievementEventName = (typeof ACHIEVEMENT_EVENTS)[number];

/** Events a member can reach a number of times (all but the single-shot Miembro del Mes). */
export const COUNTABLE_EVENTS: readonly AchievementEventName[] = ACHIEVEMENT_EVENTS.filter(
  (event) => event !== "member_of_month.awarded",
);

/** Events that carry the club type (the class a member finishes belongs to one). */
export const CLUB_TYPE_EVENTS: readonly string[] = ["class.started", "class.completed"];

export const CLUB_TYPE_IDS = [1, 2, 3] as const;

export const ACHIEVEMENT_TIERS: readonly AchievementTier[] = [
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "DIAMOND",
];

/** Tier colours as the app draws them (`achievement_tokens.dart`); `ink` is the icon on top. */
export const TIER_COLORS: Record<AchievementTier, { metal: string; ink: string }> = {
  BRONZE: { metal: "#CD7F32", ink: "#8B5314" },
  SILVER: { metal: "#C0C0C0", ink: "#4A5560" },
  GOLD: { metal: "#FFD700", ink: "#9A7200" },
  PLATINUM: { metal: "#E5E4E2", ink: "#4E5664" },
  DIAMOND: { metal: "#B9F2FF", ink: "#0E7FA3" },
};

/** The five rule shapes the form offers, in the order it lists them. */
export const ACHIEVEMENT_TYPES: readonly AchievementType[] = [
  "THRESHOLD",
  "COMPOUND",
  "STREAK",
  "COLLECTION",
  "MILESTONE",
];

export function eventMessageId(event: string): string {
  return event.replace(/\./g, "_");
}

export function isKnownEvent(event: string): event is AchievementEventName {
  return (ACHIEVEMENT_EVENTS as readonly string[]).includes(event);
}

/** Events to offer: what the API lists, restricted to the ones we know how to say; static list as fallback. */
export function eventOptions(fromApi: readonly string[] | null | undefined): AchievementEventName[] {
  const known = (fromApi ?? []).filter(isKnownEvent);
  return known.length > 0 ? known : [...ACHIEVEMENT_EVENTS];
}

// ─── Conditions ───────────────────────────────────────────────────────────────

export interface RuleCondition {
  event: string;
  /** Count to reach (weeks for a streak, categories for a collection). */
  target: number;
  clubTypeId?: number;
  kind: "count" | "streak" | "distinct" | "milestone";
  streakUnit?: "day" | "week" | "month";
}

function asNumber(value: unknown, fallback = 1): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function conditionFrom(raw: unknown): RuleCondition | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const event = typeof c.event === "string" ? c.event : "";
  if (!event) return null;
  const filters = c.filters && typeof c.filters === "object" ? (c.filters as Record<string, unknown>) : {};
  const clubTypeId = Number(filters.club_type_id);
  const club = Number.isInteger(clubTypeId) && clubTypeId > 0 ? { clubTypeId } : {};

  if (c.operator === "streak") {
    const unit = c.streak_unit === "day" || c.streak_unit === "month" ? c.streak_unit : "week";
    return { event, target: asNumber(c.target), kind: "streak", streakUnit: unit };
  }
  if (c.operator === "distinct_count") {
    return { event, target: asNumber(c.target), kind: "distinct", ...club };
  }
  if (event === "member_of_month.awarded") {
    return { event, target: 1, kind: "milestone" };
  }
  return { event, target: asNumber(c.target), kind: "count", ...club };
}

/** Conditions of a stored `criteria` (any type); empty when it cannot be read. */
export function parseCriteria(criteria: unknown): RuleCondition[] {
  let value = criteria;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  if (Array.isArray(record.conditions)) {
    return record.conditions.flatMap((item) => {
      const condition = conditionFrom(item);
      return condition ? [condition] : [];
    });
  }
  const single = conditionFrom(record);
  return single ? [single] : [];
}

function conditionToJson(condition: RuleCondition): Record<string, unknown> {
  const filters =
    condition.clubTypeId && CLUB_TYPE_EVENTS.includes(condition.event)
      ? { filters: { club_type_id: condition.clubTypeId } }
      : {};
  switch (condition.kind) {
    case "streak":
      return {
        event: condition.event,
        operator: "streak",
        target: condition.target,
        streak_unit: condition.streakUnit ?? "week",
      };
    case "distinct":
      return {
        event: condition.event,
        operator: "distinct_count",
        distinct_field: "category_id",
        target: condition.target,
      };
    case "milestone":
      // The API matches a milestone on the event itself; its payload has no flag to compare.
      return { event: condition.event, operator: "eq" };
    default:
      return { event: condition.event, operator: "gte", target: condition.target, ...filters };
  }
}

/** The `criteria` JSON the API stores for this type and these conditions. */
export function buildCriteria(
  type: AchievementType,
  conditions: readonly RuleCondition[],
): AchievementCriteria {
  const first = conditions[0] ?? {
    event: "activity.attended",
    target: 1,
    kind: "count" as const,
  };
  switch (type) {
    case "COMPOUND":
      return {
        logic: "AND",
        conditions: conditions.map(conditionToJson),
      } as unknown as AchievementCriteria;
    case "STREAK":
      return conditionToJson({
        ...first,
        event: "activity.attended",
        kind: "streak",
      }) as unknown as AchievementCriteria;
    case "COLLECTION":
      return conditionToJson({
        ...first,
        event: "honor.validated",
        kind: "distinct",
      }) as unknown as AchievementCriteria;
    case "MILESTONE":
      return conditionToJson({
        event: "member_of_month.awarded",
        target: 1,
        kind: "milestone",
      }) as unknown as AchievementCriteria;
    default:
      return conditionToJson({ ...first, kind: "count" }) as unknown as AchievementCriteria;
  }
}

/** Starting conditions when the type changes in the form. */
export function defaultConditions(type: AchievementType): RuleCondition[] {
  switch (type) {
    case "COMPOUND":
      return [
        { event: "honor.validated", target: 5, kind: "count" },
        { event: "activity.attended", target: 10, kind: "count" },
      ];
    case "STREAK":
      return [{ event: "activity.attended", target: 4, kind: "streak", streakUnit: "week" }];
    case "COLLECTION":
      return [{ event: "honor.validated", target: 3, kind: "distinct" }];
    case "MILESTONE":
      return [{ event: "member_of_month.awarded", target: 1, kind: "milestone" }];
    default:
      return [{ event: "activity.attended", target: 1, kind: "count" }];
  }
}

// ─── In words ─────────────────────────────────────────────────────────────────

export type RuleTranslate = (key: string, values?: Record<string, string | number>) => string;

/**
 * One condition in words («Validar 15 especialidades»). `t` resolves keys under
 * `achievements.rule`; `has` says whether a key exists so unknown events show their raw name.
 */
export function conditionWords(
  condition: RuleCondition,
  t: RuleTranslate,
  has: (key: string) => boolean = () => true,
): string {
  const count = condition.target;
  if (condition.kind === "milestone") return t("milestone");
  if (condition.kind === "streak") {
    return t(`streak.${condition.streakUnit ?? "week"}`, { count });
  }
  if (condition.kind === "distinct") return t("distinct", { count });

  const id = eventMessageId(condition.event);
  if (!has(`words.${id}`)) return `${condition.event} ≥ ${count}`;
  const base = t(`words.${id}`, { count });
  if (condition.clubTypeId && CLUB_TYPE_EVENTS.includes(condition.event)) {
    const clubKey = `clubTypes.${condition.clubTypeId}`;
    const club = has(clubKey) ? t(clubKey) : t("clubTypeOther", { id: condition.clubTypeId });
    return t("withClub", { base, club });
  }
  return base;
}

/** First letter in lower case, for «Se obtiene al …». */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

// ─── Form state ───────────────────────────────────────────────────────────────

export interface ConditionDraft {
  event: string;
  /** Text as typed. */
  target: string;
  /** "" = any club. */
  clubTypeId: string;
  /** Set when the condition is a streak inside a compound rule; kept as is on save. */
  streakUnit?: "day" | "week" | "month";
}

export function draftFromCondition(condition: RuleCondition): ConditionDraft {
  return {
    event: condition.event,
    target: String(condition.target),
    clubTypeId: condition.clubTypeId ? String(condition.clubTypeId) : "",
    ...(condition.kind === "streak" ? { streakUnit: condition.streakUnit ?? "week" } : {}),
  };
}

export function conditionFromDraft(type: AchievementType, draft: ConditionDraft): RuleCondition {
  const parsed = Number(draft.target.trim());
  const target = Number.isFinite(parsed) ? Math.floor(parsed) : 0;
  const clubTypeId = Number(draft.clubTypeId);
  const club = clubTypeId > 0 && CLUB_TYPE_EVENTS.includes(draft.event) ? { clubTypeId } : {};
  switch (type) {
    case "STREAK":
      return { event: "activity.attended", target, kind: "streak", streakUnit: "week" };
    case "COLLECTION":
      return { event: "honor.validated", target, kind: "distinct" };
    case "MILESTONE":
      return { event: "member_of_month.awarded", target: 1, kind: "milestone" };
    default:
      if (type === "COMPOUND" && draft.streakUnit) {
        return { event: draft.event, target, kind: "streak", streakUnit: draft.streakUnit };
      }
      return { event: draft.event, target, kind: "count", ...club };
  }
}

/** Index of the condition whose target is not a whole number above zero, or -1. */
export function firstInvalidCondition(
  type: AchievementType,
  drafts: readonly ConditionDraft[],
): number {
  if (type === "MILESTONE") return -1;
  return drafts.findIndex((draft) => !/^\d+$/.test(draft.target.trim()) || Number(draft.target) < 1);
}

/** The visible-at-a-glance rule of an achievement: first condition and how many more there are. */
export function ruleSummary(criteria: unknown): { first: RuleCondition | null; more: number } {
  const conditions = parseCriteria(criteria);
  return { first: conditions[0] ?? null, more: Math.max(conditions.length - 1, 0) };
}
