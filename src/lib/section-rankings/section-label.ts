/**
 * "Club · Sección" when the club is known, otherwise only the section.
 * The club is omitted when it repeats the section name.
 */
export function buildSectionRankingLabel(
  sectionName: string | null | undefined,
  clubName: string | null | undefined,
  fallback: string,
): string {
  const section = sectionName?.trim() || "";
  const club = clubName?.trim() || "";
  if (!section) return club || fallback;
  if (!club || club.toLowerCase() === section.toLowerCase()) return section;
  return `${club} · ${section}`;
}
