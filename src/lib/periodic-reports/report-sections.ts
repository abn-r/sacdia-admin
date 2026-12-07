import type { PeriodicComputedBase, PeriodicReportSection } from "@/lib/api/reports";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";

/** One report of the same club and period, as an option of the section switcher. */
export type ReportSectionOption = {
  reportId: number;
  sectionId: number;
  name: string;
  logoSrc: string | null;
};

/** Section name of a report row: the relation first, then the computed snapshot. */
export function reportSectionName(report: {
  club_section?: PeriodicReportSection | null;
  computed_data?: Pick<PeriodicComputedBase, "section"> | null;
}): string | null {
  return (
    report.club_section?.club_type?.name?.trim() || report.computed_data?.section?.name?.trim() || null
  );
}

/** Name and logo of the section a report belongs to; null for rows without one. */
export function reportSectionIdentity(report: {
  club_section?: PeriodicReportSection | null;
  computed_data?: Pick<PeriodicComputedBase, "section"> | null;
}): { name: string; logoSrc: string | null } | null {
  const name = reportSectionName(report);
  return name ? { name, logoSrc: resolveClubTypeLogoSrc({ name }) } : null;
}

/** Sibling reports as switcher options, in section order. */
export function buildSectionOptions<T extends {
  club_section_id: number;
  club_section?: PeriodicReportSection | null;
  computed_data?: Pick<PeriodicComputedBase, "section"> | null;
}>(items: T[], idOf: (item: T) => number): ReportSectionOption[] {
  return items
    .map((item) => ({
      reportId: idOf(item),
      sectionId: item.club_section_id,
      name: reportSectionName(item) ?? "",
      logoSrc: resolveClubTypeLogoSrc({ name: reportSectionName(item) }),
    }))
    .sort((a, b) => a.sectionId - b.sectionId);
}
