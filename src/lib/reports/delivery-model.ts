import type { BarTone } from "@/components/shared/summary-field";
import type { MomCounts, MomKind } from "@/lib/api/member-of-month";
import type {
  MonthlyCounts,
  MonthlyDeliveryRow,
  MonthlyVisibleState,
  PeriodicCounts,
  PeriodicDeliveryRow,
} from "@/lib/api/reports-delivery";

/**
 * Pure model of the Reportes and Miembro del mes screens: what each count
 * means on the bar, which exceptions a territory carries and which chip a row
 * shows. Labels are message keys (`reportsBoard.*`); components translate.
 */

export type ChipTone = "neutral" | "outline" | "info" | "warning" | "destructive";

/** Visible states of a row. «Generado» never shows: a generated month is still «En captura». */
export type ChipKey =
  | "delivered"
  | "empty"
  | "capture"
  | "late"
  | "running"
  | "closed"
  | "notGenerated"
  | "winner"
  | "tie"
  | "none"
  | "notEvaluated"
  | "notified"
  | "unnotified";

export type ChipModel = { key: ChipKey; tone: ChipTone };

/**
 * «Sin evaluar» (a month whose evaluation time passed and nothing ran) is kept
 * apart from «Sin puntos» so a failed run never reads as "nobody scored".
 */
export const SHOW_NOT_EVALUATED = true;
const NOT_EVALUATED_CHIP: ChipModel = { key: "notEvaluated", tone: "neutral" };

const MONTHLY_CHIP: Record<MonthlyVisibleState, ChipModel> = {
  delivered: { key: "delivered", tone: "outline" },
  empty: { key: "empty", tone: "warning" },
  capture: { key: "capture", tone: "info" },
  late: { key: "late", tone: "destructive" },
};

export function monthlyChip(state: MonthlyVisibleState): ChipModel {
  return MONTHLY_CHIP[state];
}

export function periodicChip(row: Pick<PeriodicDeliveryRow, "report_id" | "status">): ChipModel {
  if (!row.report_id || !row.status) return { key: "notGenerated", tone: "neutral" };
  return row.status === "closed" ? { key: "closed", tone: "outline" } : { key: "running", tone: "info" };
}

/** Result chip of a member-of-the-month row; a single winner shows plain text instead. */
export function momKindChip(kind: MomKind): ChipModel | null {
  switch (kind) {
    case "tie":
      return { key: "tie", tone: "info" };
    case "none":
      return { key: "none", tone: "warning" };
    case "not_evaluated":
      return NOT_EVALUATED_CHIP;
    default:
      return null;
  }
}

export function notifyChip(notified: boolean | null): ChipModel | null {
  if (notified === null) return null;
  return notified ? { key: "notified", tone: "outline" } : { key: "unnotified", tone: "warning" };
}

// ─── Breakdown of a territory's counts ────────────────────────────────────────

export type ReportPartKey =
  | "captured"
  | "draftEmpty"
  | "notOpened"
  | "late"
  | "deliveredWithData"
  | "deliveredEmpty"
  | "capture"
  | "complete"
  | "incomplete";
export type MomPartKey = "winner" | "tie" | "none" | "notEvaluated";
export type BreakdownPart<K extends string = string> = { key: K; value: number; tone: BarTone };
export type ExceptionKey =
  | "late"
  | "empty"
  | "notOpened"
  | "draftEmpty"
  | "incomplete"
  | "notGenerated"
  | "none"
  | "unnotified"
  | "notEvaluated";
export type BreakdownException = { key: ExceptionKey; value: number; tone: ChipTone };

export type Breakdown<K extends string = string> = {
  /** Sections the period applies to. */
  total: number;
  /** Sections that are fine: the big number. */
  good: number;
  parts: BreakdownPart<K>[];
  exceptions: BreakdownException[];
};

export const exceptionTotal = (b: Pick<Breakdown, "exceptions">) =>
  b.exceptions.reduce((sum, exception) => sum + exception.value, 0);

/**
 * Monthly. While the month is in capture the field counts what the board has
 * captured; after the cut it counts what was delivered with club data.
 */
export function monthlyBreakdown(c: MonthlyCounts, inCapture: boolean): Breakdown<ReportPartKey> {
  if (inCapture) {
    const good = c.capture_with_data + c.generated_early + c.delivered_with_data;
    const draftEmpty = c.capture_empty + c.delivered_empty;
    return {
      total: c.expected,
      good,
      parts: (
        [
          { key: "captured", value: good, tone: "ramp-1" },
          { key: "draftEmpty", value: draftEmpty, tone: "ramp-3" },
          { key: "notOpened", value: c.not_opened, tone: "none" },
          { key: "late", value: c.late, tone: "gap" },
        ] satisfies BreakdownPart<ReportPartKey>[]
      ).filter((part) => part.value > 0 || part.key !== "late"),
      exceptions: [
        { key: "notOpened", value: c.not_opened, tone: "warning" },
        { key: "draftEmpty", value: c.capture_empty, tone: "warning" },
        { key: "late", value: c.late, tone: "destructive" },
      ],
    };
  }
  const inCaptureNow = c.capture_with_data + c.capture_empty + c.not_opened + c.generated_early;
  return {
    total: c.expected,
    good: c.delivered_with_data,
    parts: (
      [
        { key: "deliveredWithData", value: c.delivered_with_data, tone: "ramp-1" },
        { key: "deliveredEmpty", value: c.delivered_empty, tone: "ramp-3" },
        { key: "capture", value: inCaptureNow, tone: "none" },
        { key: "late", value: c.late, tone: "gap" },
      ] satisfies BreakdownPart<ReportPartKey>[]
    ).filter((part) => part.value > 0 || part.key !== "capture"),
    exceptions: [
      { key: "late", value: c.late, tone: "destructive" },
      { key: "empty", value: c.delivered_empty, tone: "warning" },
    ],
  };
}

/**
 * Quarterly and annual. `complete` and `incomplete` split the owed sections;
 * `not_generated` overlaps both, so it is an exception and not a bar segment.
 */
export function periodicBreakdown(c: PeriodicCounts): Breakdown<ReportPartKey> {
  return {
    total: c.owed,
    good: c.complete,
    parts: [
      { key: "complete", value: c.complete, tone: "ramp-1" },
      { key: "incomplete", value: c.incomplete, tone: "gap" },
    ],
    exceptions: [
      { key: "incomplete", value: c.incomplete, tone: "warning" },
      { key: "notGenerated", value: c.not_generated, tone: "info" },
    ],
  };
}

export function momBreakdown(c: MomCounts): Breakdown<MomPartKey> {
  const parts: BreakdownPart<MomPartKey>[] = [
    { key: "winner", value: c.winner, tone: "ramp-1" },
    { key: "tie", value: c.tie, tone: "ramp-2" },
    { key: "none", value: c.none, tone: "gap" },
  ];
  const exceptions: BreakdownException[] = [
    { key: "none", value: c.none, tone: "warning" },
    { key: "unnotified", value: c.unnotified, tone: "warning" },
  ];
  if (SHOW_NOT_EVALUATED && c.not_evaluated > 0) {
    parts.push({ key: "notEvaluated", value: c.not_evaluated, tone: "none" });
    exceptions.unshift({ key: "notEvaluated", value: c.not_evaluated, tone: "neutral" });
  }
  return {
    total: c.sections - c.pending - (SHOW_NOT_EVALUATED ? 0 : c.not_evaluated),
    good: c.winner + c.tie,
    parts,
    exceptions,
  };
}

// ─── Children and rows ────────────────────────────────────────────────────────

/** Children with something to attend first, then the lowest share, then by name. */
export function orderByAttention<T extends { name: string; section_count: number }, K extends string = string>(
  children: readonly T[],
  breakdownOf: (child: T) => Breakdown<K>,
): { child: T; breakdown: Breakdown<K> }[] {
  return children
    .map((child) => ({ child, breakdown: breakdownOf(child) }))
    .sort((a, b) => {
      const withSections = Number(b.breakdown.total > 0) - Number(a.breakdown.total > 0);
      if (withSections) return withSections;
      const pending = exceptionTotal(b.breakdown) - exceptionTotal(a.breakdown);
      if (pending) return pending;
      const share = (x: Breakdown) => (x.total ? x.good / x.total : 1);
      const byShare = share(a.breakdown) - share(b.breakdown);
      if (byShare) return byShare;
      return a.child.name.localeCompare(b.child.name, "es");
    });
}

export function monthlyNeedsAttention(row: MonthlyDeliveryRow): boolean {
  if (row.state === "late" || row.state === "empty") return true;
  return row.state === "capture" && (row.capture_kind === "not_opened" || row.capture_kind === "empty");
}

export function periodicNeedsAttention(row: PeriodicDeliveryRow): boolean {
  return !row.report_id || row.months_late.length > 0;
}

export function momNeedsAttention(row: { kind: MomKind; notified: boolean | null }): boolean {
  if (row.kind === "none" || row.notified === false) return true;
  return SHOW_NOT_EVALUATED && row.kind === "not_evaluated";
}

export type ClubGroup<R> = {
  clubId: number | null;
  clubName: string;
  rows: R[];
  needsAttention: boolean;
};

/**
 * Local field level: the sections grouped by club. Clubs with something to
 * attend come first; inside a club, the same.
 */
export function groupByClub<R extends { club: { club_id: number; name: string } | null }>(
  rows: readonly R[],
  needs: (row: R) => boolean,
): ClubGroup<R>[] {
  const groups = new Map<string, ClubGroup<R>>();
  for (const row of rows) {
    const key = row.club ? String(row.club.club_id) : "none";
    const group = groups.get(key) ?? {
      clubId: row.club?.club_id ?? null,
      clubName: row.club?.name ?? "",
      rows: [],
      needsAttention: false,
    };
    group.rows.push(row);
    group.needsAttention ||= needs(row);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort((a, b) => Number(needs(b)) - Number(needs(a))),
    }))
    .sort(
      (a, b) =>
        Number(b.needsAttention) - Number(a.needsAttention) || a.clubName.localeCompare(b.clubName, "es"),
    );
}

/**
 * How a row names its section: `club` (club, with type and field below) in
 * flat lists, `clubWithType` for a single-section club at field level, and
 * `type` inside a club (its group header or the club level).
 */
export type RowIdentity = "club" | "clubWithType" | "type";

export type ListEntry<R> =
  | { type: "group"; key: string; clubId: number | null; clubName: string; count: number }
  | { type: "row"; key: string; row: R; identity: RowIdentity };

type ClubRow = { club_section_id: number; club: { club_id: number; name: string } | null };

export function flatEntries<R extends ClubRow>(rows: readonly R[], identity: RowIdentity = "club"): ListEntry<R>[] {
  return rows.map((row) => ({ type: "row", key: String(row.club_section_id), row, identity }));
}

/** Field level: a header only when the club has more than one section. */
export function clubEntries<R extends ClubRow>(rows: readonly R[], needs: (row: R) => boolean): ListEntry<R>[] {
  const out: ListEntry<R>[] = [];
  for (const group of groupByClub(rows, needs)) {
    if (group.rows.length === 1) {
      out.push({ type: "row", key: String(group.rows[0].club_section_id), row: group.rows[0], identity: "clubWithType" });
      continue;
    }
    out.push({
      type: "group",
      key: `club-${group.clubId ?? "none"}`,
      clubId: group.clubId,
      clubName: group.clubName,
      count: group.rows.length,
    });
    for (const row of group.rows) {
      out.push({ type: "row", key: String(row.club_section_id), row, identity: "type" });
    }
  }
  return out;
}
