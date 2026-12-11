import type { Activity, AttendanceRosterMember } from "@/lib/api/activities";
import { activityStatus, byDate, fold, sectionFigure, sectionsOf } from "@/lib/activities/board";

/** Which people the roll shows (mockup `att-filter`). */
export type RollFilter = "all" | "missing" | "present";

/** The section a person is listed under: the first participating one they belong to. */
export function rollSectionOf(member: AttendanceRosterMember): number {
  return member.club_section_ids[0] ?? member.club_section_id;
}

/** Ids of the roster people already marked in the activity's current list. */
export function initialDraft(roster: AttendanceRosterMember[], attendees: string[] | null | undefined): Set<string> {
  const came = new Set(attendees ?? []);
  return new Set(roster.filter((member) => came.has(member.user_id)).map((member) => member.user_id));
}

/**
 * Unsaved changes: a list never taken is dirty once touched; a taken one when
 * the marks differ from what was saved.
 */
export function rollIsDirty(
  draft: ReadonlySet<string>,
  original: ReadonlySet<string>,
  neverTaken: boolean,
  touched: boolean,
): boolean {
  if (neverTaken) return touched;
  if (draft.size !== original.size) return true;
  for (const id of draft) if (!original.has(id)) return true;
  return false;
}

/**
 * Body of `POST /activities/:id/attendance`, which REPLACES the whole list: the
 * checked roster people, plus everyone already in the list who is not on the
 * roster (people who left the club, QR scans), so a save never drops them.
 */
export function rollPayloadIds(
  draft: ReadonlySet<string>,
  roster: AttendanceRosterMember[],
  attendees: string[] | null | undefined,
): string[] {
  const onRoster = new Set(roster.map((member) => member.user_id));
  const checked = roster.filter((member) => draft.has(member.user_id)).map((member) => member.user_id);
  const kept = (attendees ?? []).filter((id) => !onRoster.has(id));
  return [...new Set([...checked, ...kept])];
}

/** People the roll shows with this search and filter, by name. */
export function rollVisible(
  roster: AttendanceRosterMember[],
  draft: ReadonlySet<string>,
  query: string,
  filter: RollFilter,
  locale = "es",
): AttendanceRosterMember[] {
  const q = fold(query);
  const collator = new Intl.Collator(locale);
  return roster
    .filter((member) => !q || fold(member.name).includes(q))
    .filter((member) => filter === "all" || (filter === "present" ? draft.has(member.user_id) : !draft.has(member.user_id)))
    .sort((a, b) => collator.compare(a.name, b.name));
}

export type RosterGroup = { sectionId: number; members: AttendanceRosterMember[] };

/** People grouped by the section they are listed under, in the activity's section order. */
export function groupRoster(activity: Activity, members: AttendanceRosterMember[]): RosterGroup[] {
  const order = sectionsOf(activity);
  const groups = new Map<number, AttendanceRosterMember[]>();
  for (const member of members) {
    const sectionId = rollSectionOf(member);
    groups.set(sectionId, [...(groups.get(sectionId) ?? []), member]);
  }
  const known = order.filter((id) => groups.has(id));
  const rest = [...groups.keys()].filter((id) => !order.includes(id));
  return [...known, ...rest].map((sectionId) => ({ sectionId, members: groups.get(sectionId) ?? [] }));
}

/** «Lista guardada · name, N de M»: the figures summed over the sections, once the server sent them. */
export function savedFigure(activity: Activity): { present: number; expected: number } | null {
  let present = 0;
  let expected = 0;
  let any = false;
  for (const id of sectionsOf(activity)) {
    const figure = sectionFigure(activity, id);
    if (figure.present === null) continue;
    any = true;
    present += figure.present;
    expected += figure.expected ?? 0;
  }
  return any ? { present, expected } : null;
}

/**
 * «Siguiente sin lista» (mockup `missingQueue`, `showNext`): past activities
 * without a roll in the scope, and the next one after the saved activity
 * (else the first). The saved one never counts, even before the refresh lands.
 */
export function missingQueue(
  rows: Activity[],
  savedId: number,
  today: string,
): { remaining: Activity[]; next: Activity | null } {
  const saved = rows.find((row) => row.activity_id === savedId);
  const remaining = rows
    .filter((row) => row.activity_id !== savedId && activityStatus(row, today) === "missing")
    .sort(byDate);
  const after = saved ? remaining.find((row) => byDate(row, saved) > 0) : undefined;
  return { remaining, next: after ?? remaining[0] ?? null };
}
