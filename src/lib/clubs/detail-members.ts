import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import type { ClubSectionMember } from "@/lib/api/clubs";
import { normalizeClubRole, type SectionMembersGroup } from "@/lib/clubs/types";

export type ClubMemberRow = {
  key: string;
  userId: string;
  name: string;
  pictureUrl: string | null;
  /** Whole years; null when the profile has no birth date. */
  age: number | null;
  sectionId: number;
  sectionName: string;
  sectionLogoSrc: string | null;
  /** Normalized non-member roles ("director", "counselor"…); empty = plain member. */
  roles: string[];
  className: string | null;
  classLogoSrc: string | null;
  /** Investiture status of the class in force ("INVESTIDO", "REJECTED"…); null without a class. */
  investiture: string | null;
};

/** Board (anyone with a position) or plain members. */
export type ClubMemberView = "all" | "board" | "members";

export type ClubMemberFilters = {
  search: string;
  /** "all" or a section id as string. */
  section: string;
  /** "all", "member" (no position) or a normalized role. */
  role: string;
  /** "all" or a class name. */
  className: string;
  /** Board / plain members split of the section workspace. */
  view: ClubMemberView;
};

export const DEFAULT_MEMBER_FILTERS: ClubMemberFilters = {
  search: "",
  section: "all",
  role: "all",
  className: "all",
  view: "all",
};

export function isPlainMemberRole(role: string | null | undefined): boolean {
  const normalized = normalizeClubRole(role);
  return normalized === "" || normalized === "member" || normalized === "miembro" || normalized === "user";
}

/** Logo of a section from its club type. */
export function sectionLogoSrc(group: Pick<SectionMembersGroup, "clubTypeName" | "clubTypeSlug">) {
  return resolveClubTypeLogoSrc({ name: group.clubTypeName, slug: group.clubTypeSlug });
}

/** One row per person per section: roles and class folded together. */
export function buildMemberRows(groups: SectionMembersGroup[]): ClubMemberRow[] {
  const rows = new Map<string, ClubMemberRow>();
  for (const group of groups) {
    for (const member of group.members) {
      const key = `${group.sectionId}:${member.user_id}`;
      const existing = rows.get(key);
      const role = isPlainMemberRole(member.role) ? null : normalizeClubRole(member.role);
      if (existing) {
        if (role && !existing.roles.includes(role)) existing.roles.push(role);
        if (!existing.className && member.current_class_name) {
          existing.className = member.current_class_name;
          existing.classLogoSrc = resolveClassLogoSrc(null, member.current_class_name);
        }
        if (existing.age == null && member.age != null) existing.age = member.age;
        if (!existing.pictureUrl && member.picture_url) existing.pictureUrl = member.picture_url;
        if (!existing.investiture && member.current_class?.investiture_status) {
          existing.investiture = member.current_class.investiture_status;
        }
        continue;
      }
      rows.set(key, {
        key,
        userId: member.user_id,
        name: member.name,
        pictureUrl: member.picture_url ?? null,
        age: member.age ?? null,
        sectionId: group.sectionId,
        sectionName: group.sectionName,
        sectionLogoSrc: sectionLogoSrc(group),
        roles: role ? [role] : [],
        className: member.current_class_name ?? null,
        classLogoSrc: resolveClassLogoSrc(null, member.current_class_name),
        investiture: member.current_class?.investiture_status ?? null,
      });
    }
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Accent- and case-insensitive form of a text, to compare searches. */
export function foldForSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function filterMemberRows(
  rows: ClubMemberRow[],
  filters: ClubMemberFilters,
): ClubMemberRow[] {
  const needle = foldForSearch(filters.search);
  return rows.filter((row) => {
    if (filters.section !== "all" && String(row.sectionId) !== filters.section) return false;
    if (filters.role === "member" && row.roles.length > 0) return false;
    if (filters.role !== "all" && filters.role !== "member" && !row.roles.includes(filters.role)) {
      return false;
    }
    if (filters.className !== "all" && row.className !== filters.className) return false;
    if (filters.view === "board" && row.roles.length === 0) return false;
    if (filters.view === "members" && row.roles.length > 0) return false;
    if (needle && !foldForSearch(row.name).includes(needle)) return false;
    return true;
  });
}

export function memberRoleOptions(rows: ClubMemberRow[]): string[] {
  return [...new Set(rows.flatMap((row) => row.roles))].sort();
}

export function memberClassOptions(rows: ClubMemberRow[]): string[] {
  return [
    ...new Set(rows.map((row) => row.className).filter((name): name is string => Boolean(name))),
  ].sort((a, b) => a.localeCompare(b, "es"));
}

export function paginateRows<T>(rows: T[], page: number, limit: number) {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * limit;
  return { items: rows.slice(start, start + limit), total, totalPages, page: current };
}

export function hasActiveMemberFilters(filters: ClubMemberFilters): boolean {
  return (
    filters.search.trim() !== "" ||
    filters.section !== "all" ||
    filters.role !== "all" ||
    filters.className !== "all" ||
    filters.view !== "all"
  );
}

/** People in a section: a person with a position and a class has several rows. */
export function uniqueMemberCount(members: readonly { user_id: string }[]): number {
  return new Set(members.map((member) => member.user_id)).size;
}

/** Numbers for the header line: people (not rows), sections and souls target of the active ones. */
export function summarizeClubFacts(groups: SectionMembersGroup[]) {
  const active = groups.filter((group) => group.active !== false);
  const people = new Set<string>();
  let souls: number | null = null;
  for (const group of active) {
    for (const member of group.members) people.add(member.user_id);
    if (group.soulsTarget != null) souls = (souls ?? 0) + group.soulsTarget;
  }
  return {
    members: people.size,
    sectionsActive: active.length,
    sectionsRegistered: groups.length,
    souls,
  };
}

/** First row per person: assignment pickers list people, not their position rows. */
export function uniqueMembers<T extends { user_id: string }>(members: readonly T[]): T[] {
  const seen = new Set<string>();
  return members.filter((member) => {
    if (seen.has(member.user_id)) return false;
    seen.add(member.user_id);
    return true;
  });
}

/** Someone a section can give a position to. */
export type PositionCandidate = {
  user_id: string;
  name: string;
  picture_url: string | null;
  className: string | null;
  /** Set when the person belongs to another section of the club. */
  otherSection: string | null;
  /** Undefined when the API did not say; the server is asked then. */
  eligible: boolean | undefined;
};

/**
 * Who can hold a position in a section: its own members plus the Guías Mayores
 * of the club's other sections, who are the ones that lead Aventureros and
 * Conquistadores. People who can hold it come first.
 */
export function positionCandidates(
  groups: readonly SectionMembersGroup[],
  sectionId: number,
): PositionCandidate[] {
  const toCandidate = (member: ClubSectionMember, otherSection: string | null): PositionCandidate => ({
    user_id: member.user_id,
    name: member.name,
    picture_url: member.picture_url ?? null,
    className: member.current_class_name ?? null,
    otherSection,
    eligible: member.guide_major_eligible,
  });
  const own = groups
    .filter((group) => group.sectionId === sectionId)
    .flatMap((group) => group.members.map((member) => toCandidate(member, null)));
  const others = groups
    .filter((group) => group.sectionId !== sectionId)
    .flatMap((group) =>
      group.members
        .filter((member) => member.guide_major_eligible === true)
        .map((member) => toCandidate(member, group.sectionName)),
    );
  const rows = uniqueMembers([...own, ...others]);
  return [...rows.filter((row) => row.eligible !== false), ...rows.filter((row) => row.eligible === false)];
}

/**
 * Classes present in the rows with how many people take each, in the order of
 * the class ladder (Amigo before Compañero) when the insignia is known.
 */
export function memberClassCounts(
  rows: ClubMemberRow[],
): Array<{ name: string; count: number; logoSrc: string | null }> {
  const counts = new Map<string, { count: number; logoSrc: string | null }>();
  for (const row of rows) {
    if (!row.className) continue;
    const current = counts.get(row.className);
    counts.set(row.className, {
      count: (current?.count ?? 0) + 1,
      logoSrc: current?.logoSrc ?? row.classLogoSrc,
    });
  }
  return [...counts.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort(
      (a, b) =>
        (a.logoSrc ?? "~").localeCompare(b.logoSrc ?? "~") || a.name.localeCompare(b.name, "es"),
    );
}

/** Readiness of the whole club: the active sections added up. */
export function clubReadiness(groups: readonly SectionMembersGroup[]): { ready: number; total: number } {
  return groups
    .filter((group) => group.active !== false)
    .map((group) => sectionReadiness(group.members))
    .reduce((sum, part) => ({ ready: sum.ready + part.ready, total: sum.total + part.total }), {
      ready: 0,
      total: 0,
    });
}

/** Statuses that count as ready for the investiture: approved by the field or already invested. */
export const READY_INVESTITURE_STATUSES: ReadonlySet<string> = new Set(["FIELD_APPROVED", "INVESTIDO"]);

/**
 * People of a section taking a class this year and how many are ready for the
 * investiture. One count per person: a member with a position has several rows.
 */
export function sectionReadiness(
  members: readonly SectionMembersGroup["members"][number][],
): { ready: number; total: number } {
  const byPerson = new Map<string, string | null>();
  for (const member of members) {
    const status = member.current_class?.investiture_status ?? null;
    const hasClass = Boolean(member.current_class_name || member.current_class?.name);
    if (!hasClass) continue;
    if (!byPerson.has(member.user_id) || (status && !byPerson.get(member.user_id))) {
      byPerson.set(member.user_id, status);
    }
  }
  let ready = 0;
  for (const status of byPerson.values()) {
    if (status && READY_INVESTITURE_STATUSES.has(status)) ready += 1;
  }
  return { ready, total: byPerson.size };
}
