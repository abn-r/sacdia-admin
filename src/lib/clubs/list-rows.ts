import type { ClubSignalKey, ClubStep } from "@/lib/api/clubs";
import {
  getClubChurchName,
  getClubDistrictName,
  type ClubListItem,
  type ClubListSection,
} from "@/lib/clubs/fetch-list";

/**
 * Second line of the name cell: district and church, in that order, joined with
 * a middle dot. Names only: when the API sends no name the part is left out,
 * never replaced by an id.
 */
export function clubLocationLine(club: ClubListItem): string {
  return [getClubDistrictName(club), getClubChurchName(club)].filter(Boolean).join(" · ");
}

/** Name of the club type of a section, as the API sends it. */
export function sectionTypeName(section: ClubListSection): string | null {
  const name = section.club_types?.name?.trim();
  return name ? name : null;
}

export function isSectionActive(section: ClubListSection): boolean {
  return section.active !== false;
}

export function activeSections(club: ClubListItem): ClubListSection[] {
  return (club.club_sections ?? []).filter(isSectionActive);
}

/** Members of a club: the API's total over its active sections. */
export function clubMembers(club: ClubListItem): number {
  return club.signals?.members ?? 0;
}

/**
 * What one section needs next, in the API's order of urgency. `null` when the
 * section came without signals (never read as `ready`).
 */
export function sectionStep(section: ClubListSection): ClubStep | null {
  const signals = section.signals;
  if (!signals) return null;
  if (!signals.director) return "no_director";
  const next = signals.next_year_director.status;
  if (next === "none" || next === "blocked") return "no_director_next_year";
  if (signals.to_enroll > 0) return "to_enroll";
  if (signals.vacancies.length > 0) return "vacancies";
  if (signals.report?.state === "late") return "late_report";
  return "ready";
}

/** Whether a section has the pending a tab names (`all` matches every section). */
export function sectionMatches(section: ClubListSection, signal: ClubSignalKey): boolean {
  const signals = section.signals;
  if (!signals || !isSectionActive(section)) return false;
  switch (signal) {
    case "all":
      return true;
    case "needs_action":
      return sectionStep(section) !== "ready";
    case "no_director":
      return !signals.director;
    case "no_director_next_year":
      return (
        signals.next_year_director.status === "none" ||
        signals.next_year_director.status === "blocked"
      );
    case "to_enroll":
      return signals.to_enroll > 0;
    case "vacancies":
      return signals.vacancies.length > 0;
    case "late_report":
      return signals.report?.state === "late";
  }
}

const TAB_STEP: Partial<Record<ClubSignalKey, ClubStep>> = {
  no_director: "no_director",
  no_director_next_year: "no_director_next_year",
  to_enroll: "to_enroll",
  vacancies: "vacancies",
  late_report: "late_report",
};

/** How much of a pending a section has, to pick the worst one of a club. */
function weight(section: ClubListSection, step: ClubStep): number {
  const signals = section.signals;
  if (!signals) return 0;
  if (step === "to_enroll") return signals.to_enroll;
  if (step === "vacancies") return signals.vacancies.length;
  if (step === "late_report") return signals.report?.days_late ?? 0;
  return 1;
}

export type ClubNextStep = {
  step: ClubStep;
  /** The section the step is about; `null` when the API named none. */
  section: ClubListSection | null;
  /** Section type name for the chip text. */
  typeName: string | null;
  /** Number the chip speaks of (people to enroll, posts, days late); 1 otherwise. */
  amount: number;
  /** Other sections that also match. */
  more: number;
};

/**
 * The step a row shows. «Todos» and «Necesitan algo» show the club's worst
 * step; any other tab shows the pending that tab names, taken from the section
 * that has most of it.
 */
export function clubNextStep(club: ClubListItem, signal: ClubSignalKey): ClubNextStep | null {
  const own = club.signals;
  if (!own) return null;
  const sections = club.club_sections ?? [];
  const tabStep = TAB_STEP[signal];

  if (tabStep) {
    const matching = sections.filter((section) => sectionMatches(section, signal));
    if (matching.length > 0) {
      const lead = matching.reduce((best, next) =>
        weight(next, tabStep) > weight(best, tabStep) ? next : best,
      );
      return {
        step: tabStep,
        section: lead,
        typeName: sectionTypeName(lead),
        amount: weight(lead, tabStep),
        more: matching.length - 1,
      };
    }
  }

  const section =
    own.step_section === null
      ? null
      : (sections.find((item) => item.club_section_id === own.step_section?.club_section_id) ??
        null);
  return {
    step: own.step,
    section,
    typeName:
      own.step_section?.club_type_name?.trim() || (section ? sectionTypeName(section) : null),
    amount: section ? Math.max(1, weight(section, own.step)) : 1,
    more: own.more,
  };
}

export type ClubGroups = {
  /** Active clubs with something pending (worst step is not `ready`). */
  needs: ClubListItem[];
  /** Active clubs with nothing pending. */
  ready: ClubListItem[];
  inactive: ClubListItem[];
};

/** Splits one page into the groups of the «Todos» tab. */
export function groupClubs(items: readonly ClubListItem[]): ClubGroups {
  const groups: ClubGroups = { needs: [], ready: [], inactive: [] };
  for (const club of items) {
    if (club.active === false) groups.inactive.push(club);
    else if (club.signals?.step === "ready") groups.ready.push(club);
    else groups.needs.push(club);
  }
  return groups;
}

/** True when the response carries the signals the list needs on every club. */
export function hasSignals(items: readonly ClubListItem[]): boolean {
  return items.every(
    (club) =>
      club.signals !== undefined &&
      (club.club_sections ?? []).every((section) => !isSectionActive(section) || section.signals !== undefined),
  );
}
