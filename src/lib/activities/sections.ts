import type { BoardSection } from "@/components/activities/activity-row-parts";
import type { ClubContextClub } from "@/lib/club-context/types";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { fetchClubById } from "@/lib/clubs/fetch-detail";
import { getClubSections } from "@/lib/clubs/types";
import { getFinanceSectionLabel } from "@/lib/finances/club-sections";

/**
 * Sections the reader sees. A coordinator reads only the sections they cover:
 * the club detail says so (`sections_scope: "covered"`); the club picker lists
 * every section. Only read-only readers need the extra request.
 */
export async function visibleSections(club: ClubContextClub, readOnly: boolean): Promise<BoardSection[]> {
  const all = club.sections.map((section) => ({
    id: section.club_section_id,
    name: getFinanceSectionLabel(section),
    logoSrc: resolveClubTypeLogoSrc({ name: section.club_type?.name ?? section.name, slug: section.club_type?.slug }),
  }));
  if (!readOnly) return all;
  const detail = await fetchClubById(club.club_id).catch(() => null);
  if (detail?.sections_scope !== "covered") return all;
  const covered = new Set(getClubSections(detail).map((section) => Number(section.club_section_id)));
  return all.filter((section) => covered.has(section.id));
}
