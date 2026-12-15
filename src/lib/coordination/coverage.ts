import type {
  CoordinationAssignment,
  CoordinationCandidate,
  CoordinationDistrict,
  CoordinationFieldCoverage,
  CoordinationFieldRollup,
  CoordinationPerson,
  CoordinationSection,
  CoordinationSectionCoverage,
  CoordinationZone,
  CoordinatorAssignmentType,
} from "@/lib/api/coordination";

/**
 * Pure derivations of the Coordination screen (V2 «Cobertura por zona») over
 * the field coverage the API returns. No React, no i18n: components turn the
 * results into words.
 */

export type CoverageKey = "with" | "onlyAll" | "none";

export const COVERAGE_KEY: Record<CoordinationSectionCoverage, CoverageKey> = {
  covered: "with",
  general_only: "onlyAll",
  none: "none",
};

export type CoverageCounts = { total: number; with: number; onlyAll: number; none: number };

export function countCoverage(sections: readonly CoordinationSection[]): CoverageCounts {
  const counts: CoverageCounts = { total: 0, with: 0, onlyAll: 0, none: 0 };
  for (const section of sections) {
    counts.total += 1;
    counts[COVERAGE_KEY[section.coverage]] += 1;
  }
  return counts;
}

/** Figures of the field summary, straight from the API summary. */
export function fieldCounts(coverage: CoordinationFieldCoverage): CoverageCounts {
  const { summary } = coverage;
  return {
    total: summary.sections,
    with: summary.with_coordinator,
    onlyAll: summary.general_only,
    none: summary.without,
  };
}

export function personName(person: CoordinationPerson | null | undefined): string {
  if (!person) return "";
  const parts = [person.name, person.paternal_last_name, person.maternal_last_name].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  if (parts.length > 0) return parts.join(" ");
  return person.email?.trim() || person.user_id;
}

/** A current or scheduled assignment holds its slot; an ended one is history. */
export function holdsSlot(assignment: CoordinationAssignment): boolean {
  return assignment.status !== "ended";
}

export type AssignmentChipKey = "current" | "ending" | "scheduled" | "ended";

/** «Vigente», «Termina el …» (current with an end date), «Programada», «Terminada». */
export function assignmentChipKey(assignment: CoordinationAssignment): AssignmentChipKey {
  if (assignment.status === "ended") return "ended";
  if (assignment.status === "scheduled") return "scheduled";
  return assignment.end_date ? "ending" : "current";
}

export type Slot =
  | { kind: "GENERAL" }
  | { kind: "ZONE"; zoneId: number; clubTypeId: number }
  | { kind: "SECTION"; sectionId: number };

export function slotOf(assignment: CoordinationAssignment): Slot | null {
  if (assignment.assignment_type === "GENERAL") return { kind: "GENERAL" };
  if (assignment.assignment_type === "ZONE") {
    if (assignment.zone_id == null || assignment.club_type_id == null) return null;
    return { kind: "ZONE", zoneId: assignment.zone_id, clubTypeId: assignment.club_type_id };
  }
  if (assignment.club_section_id == null) return null;
  return { kind: "SECTION", sectionId: assignment.club_section_id };
}

export function inSlot(assignment: CoordinationAssignment, slot: Slot): boolean {
  if (assignment.assignment_type !== slot.kind) return false;
  if (slot.kind === "ZONE") {
    return assignment.zone_id === slot.zoneId && assignment.club_type_id === slot.clubTypeId;
  }
  if (slot.kind === "SECTION") return assignment.club_section_id === slot.sectionId;
  return true;
}

/** Who holds a slot (a current one first, then a scheduled one). */
export function slotHolder(
  assignments: readonly CoordinationAssignment[],
  slot: Slot,
): CoordinationAssignment | null {
  const holding = assignments.filter((a) => holdsSlot(a) && inSlot(a, slot));
  return holding.find((a) => a.status === "current") ?? holding[0] ?? null;
}

/** Sections a slot reaches (what the person would see once it is in force). */
export function sectionsOfSlot(coverage: CoordinationFieldCoverage, slot: Slot): CoordinationSection[] {
  if (slot.kind === "GENERAL") return coverage.sections;
  if (slot.kind === "SECTION") {
    return coverage.sections.filter((s) => s.club_section_id === slot.sectionId);
  }
  const zone = coverage.zones.find((z) => z.zone_id === slot.zoneId);
  if (!zone?.active) return [];
  return coverage.sections.filter((s) => s.zone_id === slot.zoneId && s.club_type_id === slot.clubTypeId);
}

/** Sections of the slot the person directs: a director cannot coordinate them. */
export function directorConflicts(
  directorSectionIds: readonly number[] | undefined,
  slotSections: readonly CoordinationSection[],
): CoordinationSection[] {
  if (!directorSectionIds?.length) return [];
  const directed = new Set(directorSectionIds);
  return slotSections.filter((s) => directed.has(s.club_section_id));
}

export function clubTypeName(coverage: CoordinationFieldCoverage, clubTypeId: number | null): string {
  return coverage.club_types.find((t) => t.club_type_id === clubTypeId)?.name ?? "";
}

export function zoneName(coverage: CoordinationFieldCoverage, zoneId: number | null): string {
  return coverage.zones.find((z) => z.zone_id === zoneId)?.name ?? "";
}

export function districtName(coverage: CoordinationFieldCoverage, districtId: number | null): string {
  return coverage.districts.find((d) => d.district_id === districtId)?.name ?? "";
}

/** «Club Orión · Guías Mayores». */
export function sectionLabel(coverage: CoordinationFieldCoverage, section: CoordinationSection): string {
  return `${section.club_name} · ${clubTypeName(coverage, section.club_type_id)}`;
}

/**
 * Words of a scope: `general` for «Todo el campo» (the caller passes it
 * translated), «Zona Norte · Conquistadores», «Club Orión · Guías Mayores».
 */
export function slotLabel(coverage: CoordinationFieldCoverage, slot: Slot, general: string): string {
  if (slot.kind === "GENERAL") return general;
  if (slot.kind === "ZONE") {
    return `${zoneName(coverage, slot.zoneId)} · ${clubTypeName(coverage, slot.clubTypeId)}`;
  }
  const section = coverage.sections.find((s) => s.club_section_id === slot.sectionId);
  return section ? sectionLabel(coverage, section) : "";
}

export function assignmentLabel(
  coverage: CoordinationFieldCoverage,
  assignment: CoordinationAssignment,
  general: string,
): string {
  if (assignment.assignment_type === "GENERAL") return general;
  if (assignment.assignment_type === "ZONE") {
    const zone = assignment.zone?.name ?? zoneName(coverage, assignment.zone_id);
    const type = assignment.club_type?.name ?? clubTypeName(coverage, assignment.club_type_id);
    return `${zone} · ${type}`;
  }
  if (assignment.club_section) {
    return `${assignment.club_section.club_name} · ${assignment.club_section.club_type_name}`;
  }
  const slot = slotOf(assignment);
  return slot ? slotLabel(coverage, slot, general) : "";
}

export type ClubRow = {
  club_id: number;
  club_name: string;
  district_id: number;
  sections: CoordinationSection[];
};

/** Sections grouped by club, in name order. */
export function clubsOf(sections: readonly CoordinationSection[]): ClubRow[] {
  const byClub = new Map<number, ClubRow>();
  for (const section of sections) {
    let row = byClub.get(section.club_id);
    if (!row) {
      row = { club_id: section.club_id, club_name: section.club_name, district_id: section.district_id, sections: [] };
      byClub.set(section.club_id, row);
    }
    row.sections.push(section);
  }
  return [...byClub.values()].sort((a, b) => a.club_name.localeCompare(b.club_name));
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);

export function activeZones(coverage: CoordinationFieldCoverage): CoordinationZone[] {
  return coverage.zones.filter((z) => z.active).sort(byName);
}

export function inactiveZones(coverage: CoordinationFieldCoverage): CoordinationZone[] {
  return coverage.zones.filter((z) => !z.active).sort(byName);
}

export function freeDistricts(coverage: CoordinationFieldCoverage): CoordinationDistrict[] {
  return coverage.districts.filter((d) => d.zone_id === null).sort(byName);
}

export type ZoneSlotRow = {
  clubTypeId: number;
  clubTypeName: string;
  slot: Slot;
  holder: CoordinationAssignment | null;
  sections: CoordinationSection[];
  counts: CoverageCounts;
  /** The holder is current and the zone is active: it gives access today. */
  inForce: boolean;
};

export type ZoneView = {
  zone: CoordinationZone;
  districts: CoordinationDistrict[];
  sections: CoordinationSection[];
  counts: CoverageCounts;
  slots: ZoneSlotRow[];
};

export function zoneView(coverage: CoordinationFieldCoverage, zone: CoordinationZone): ZoneView {
  const ids = new Set(zone.district_ids);
  const districts = coverage.districts.filter((d) => ids.has(d.district_id));
  const sections = coverage.sections.filter((s) => s.zone_id === zone.zone_id);
  const slots = coverage.club_types.map((type) => {
    const slot: Slot = { kind: "ZONE", zoneId: zone.zone_id, clubTypeId: type.club_type_id };
    const holder = slotHolder(coverage.assignments, slot);
    const typeSections = sections.filter((s) => s.club_type_id === type.club_type_id);
    return {
      clubTypeId: type.club_type_id,
      clubTypeName: type.name,
      slot,
      holder,
      sections: typeSections,
      counts: countCoverage(typeSections),
      inForce: Boolean(holder && holder.status === "current" && zone.active),
    };
  });
  return { zone, districts, sections, counts: countCoverage(sections), slots };
}

export type CoverageGap =
  | {
      kind: "slot";
      zone: CoordinationZone;
      clubTypeId: number;
      clubTypeName: string;
      sections: number;
      /** A scheduled holder: the gap closes on its start date. */
      scheduled: CoordinationAssignment | null;
    }
  | { kind: "district"; district: CoordinationDistrict; sections: number };

/** Where a near coordinator is missing: zone slots with sections and nobody in force, then free districts. */
export function coverageGaps(coverage: CoordinationFieldCoverage): CoverageGap[] {
  const gaps: CoverageGap[] = [];
  for (const zone of activeZones(coverage)) {
    const view = zoneView(coverage, zone);
    for (const row of view.slots) {
      if (row.sections.length === 0 || row.inForce) continue;
      const missing = row.sections.filter((s) => s.coverage !== "covered").length;
      if (missing === 0) continue;
      gaps.push({
        kind: "slot",
        zone,
        clubTypeId: row.clubTypeId,
        clubTypeName: row.clubTypeName,
        sections: missing,
        scheduled: row.holder?.status === "scheduled" ? row.holder : null,
      });
    }
  }
  for (const district of freeDistricts(coverage)) {
    const missing = coverage.sections.filter(
      (s) => s.district_id === district.district_id && s.coverage !== "covered",
    ).length;
    if (missing > 0) gaps.push({ kind: "district", district, sections: missing });
  }
  return gaps;
}

/**
 * «Sin configurar»: nothing gives a near coordinator and nobody coordinates
 * the whole field. Only the next step: zones first, then who coordinates.
 */
export function nextSetupStep(coverage: CoordinationFieldCoverage): "zones" | "assign" | null {
  if (coverage.summary.with_coordinator > 0 || coverage.general) return null;
  const zoned = activeZones(coverage).some((z) => z.district_ids.length > 0);
  return zoned ? "assign" : "zones";
}

/**
 * «Asignar todo el campo a…» (ex «Migrar coordinadores»): only when nobody
 * holds «Todo el campo» and people of this field have the role and no
 * assignment.
 */
export function generalSuggestion(coverage: CoordinationFieldCoverage): CoordinationCandidate[] | null {
  if (slotHolder(coverage.assignments, { kind: "GENERAL" })) return null;
  const own = coverage.unassigned.filter(
    (person) => person.local_field_id === null || person.local_field_id === coverage.local_field.local_field_id,
  );
  return own.length > 0 ? own : null;
}

const KIND_ORDER: Record<CoordinatorAssignmentType, number> = { GENERAL: 0, ZONE: 1, SECTION: 2 };
const CHIP_ORDER: Record<AssignmentChipKey, number> = { current: 0, ending: 1, scheduled: 2, ended: 3 };

function sortAssignments(list: CoordinationAssignment[]): CoordinationAssignment[] {
  return list.sort(
    (a, b) =>
      CHIP_ORDER[assignmentChipKey(a)] - CHIP_ORDER[assignmentChipKey(b)] ||
      KIND_ORDER[a.assignment_type] - KIND_ORDER[b.assignment_type] ||
      (b.end_date ?? "9999").localeCompare(a.end_date ?? "9999"),
  );
}

/** Section ids a set of assignments gives access to today. */
export function sectionsSeen(
  coverage: CoordinationFieldCoverage,
  assignments: readonly CoordinationAssignment[],
): CoordinationSection[] {
  const current = assignments.filter((a) => a.status === "current");
  if (current.some((a) => a.assignment_type === "GENERAL")) return coverage.sections;
  const ids = new Set(current.map((a) => a.assignment_id));
  return coverage.sections.filter((s) => s.covered_by.some((id) => ids.has(id)));
}

export type CoordinatorRow = {
  user: CoordinationPerson;
  holding: CoordinationAssignment[];
  ended: CoordinationAssignment[];
  sections: number;
  /** Earliest start among the slots it holds. */
  since: string | null;
};

/** People who coordinate something (or did) in the field, with their assignments. */
export function coordinators(coverage: CoordinationFieldCoverage): CoordinatorRow[] {
  const byUser = new Map<string, { user: CoordinationPerson; holding: CoordinationAssignment[]; ended: CoordinationAssignment[] }>();
  for (const assignment of coverage.assignments) {
    const key = assignment.user.user_id;
    let row = byUser.get(key);
    if (!row) {
      row = { user: assignment.user, holding: [], ended: [] };
      byUser.set(key, row);
    }
    (holdsSlot(assignment) ? row.holding : row.ended).push(assignment);
  }
  return [...byUser.values()]
    .map((row) => ({
      user: row.user,
      holding: sortAssignments(row.holding),
      ended: sortAssignments(row.ended),
      sections: sectionsSeen(coverage, row.holding).length,
      since: row.holding.map((a) => a.start_date).sort()[0] ?? null,
    }))
    .sort(
      (a, b) =>
        KIND_ORDER[a.holding[0]?.assignment_type ?? "SECTION"] - KIND_ORDER[b.holding[0]?.assignment_type ?? "SECTION"] ||
        personName(a.user).localeCompare(personName(b.user)),
    );
}

/** Ended assignments of the field, most recent end first. */
export function endedAssignments(coverage: CoordinationFieldCoverage): CoordinationAssignment[] {
  return coverage.assignments
    .filter((a) => !holdsSlot(a))
    .sort((a, b) => (b.end_date ?? "").localeCompare(a.end_date ?? ""));
}

/**
 * Sections that lose their near coordinator when this assignment ends: for
 * «Todo el campo», those only it sees; otherwise those only it covers.
 */
export function sectionsLostOnEnd(coverage: CoordinationFieldCoverage, assignment: CoordinationAssignment): number {
  if (assignment.status !== "current") return 0;
  if (assignment.assignment_type === "GENERAL") return coverage.summary.general_only;
  return coverage.sections.filter(
    (s) => s.covered_by.length === 1 && s.covered_by[0] === assignment.assignment_id,
  ).length;
}

export type TerritoryTotals = {
  fields: number;
  sections: number;
  with: number;
  onlyAll: number;
  none: number;
  withoutGeneral: number;
  withoutZones: number;
};

export function territoryTotals(fields: readonly CoordinationFieldRollup[]): TerritoryTotals {
  const totals: TerritoryTotals = { fields: 0, sections: 0, with: 0, onlyAll: 0, none: 0, withoutGeneral: 0, withoutZones: 0 };
  for (const field of fields) {
    totals.fields += 1;
    totals.sections += field.sections;
    totals.with += field.with_coordinator;
    totals.onlyAll += field.general_only;
    totals.none += field.without;
    if (!field.general) totals.withoutGeneral += 1;
    if (field.zones_active === 0) totals.withoutZones += 1;
  }
  return totals;
}

/** Fields that ask for attention, the ones with more sections without coordinator first. */
export function fieldsNeedingAttention(fields: readonly CoordinationFieldRollup[]): CoordinationFieldRollup[] {
  return fields
    .filter((f) => f.without > 0 || !f.general || f.zones_active === 0)
    .sort((a, b) => b.without - a.without || a.name.localeCompare(b.name));
}

/** `YYYY-MM-DD` of today in UTC (the backend's «today»). */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
