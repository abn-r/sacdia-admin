/** Sections and their members share one tab; the club's own data has the second. */
export const CLUB_DETAIL_TABS = ["sections", "general", "reports", "history"] as const;

export type ClubDetailTabKey = (typeof CLUB_DETAIL_TABS)[number];

/** Old links (`?tab=roles`, `?tab=members`) land on the sections tab, where both now live. */
export function resolveClubDetailTab(value: string | undefined | null): ClubDetailTabKey {
  if (value === "roles" || value === "members") return "sections";
  if (value && (CLUB_DETAIL_TABS as readonly string[]).includes(value)) {
    return value as ClubDetailTabKey;
  }
  return "sections";
}

/**
 * Tabs the actor can see: coordinators have no periodic reports, and a
 * coordinator view (`sectionsLimited`) has no club-wide history.
 */
export function visibleClubDetailTabs(
  canViewPeriodicReports: boolean,
  sectionsLimited = false,
): ClubDetailTabKey[] {
  return CLUB_DETAIL_TABS.filter(
    (tab) =>
      (tab !== "reports" || canViewPeriodicReports) && (tab !== "history" || !sectionsLimited),
  );
}
