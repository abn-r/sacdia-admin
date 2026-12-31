import type { ComponentProps } from "react";
import { ActivitiesBoard } from "@/components/activities/activities-board";
import { rowsOfSections } from "@/lib/activities/board";
import { addDaysKey, extractArray, normalizeActivities, parseSectionMembers } from "@/lib/activities/helpers";
import type { Period } from "@/lib/activities/period";
import { listActivities, type Activity, type ActivitySectionMembers } from "@/lib/api/activities";
import { errorStateFromError } from "@/lib/api/error-state";

/** The API caps a page at 100; a club has a few hundred activities a year at most. */
const PAGE_LIMIT = 100;
const MAX_PAGES = 10;
/** «Próximas» looks a year ahead. */
const UPCOMING_DAYS = 365;

/**
 * Every activity of the period with each section's roll (`include=section_attendance`),
 * plus the current members of each visible section (top-level `section_members`).
 */
async function loadPeriodActivities(
  clubId: number,
  period: Period,
): Promise<{ rows: Activity[]; members: ActivitySectionMembers[] }> {
  const all: Activity[] = [];
  let members: ActivitySectionMembers[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const payload = await listActivities(clubId, {
      page,
      limit: PAGE_LIMIT,
      active: true,
      from: period.from,
      to: period.to,
      include: "section_attendance",
    });
    all.push(...normalizeActivities(payload));
    if (page === 1) members = parseSectionMembers(payload);
    const meta = (payload as { meta?: { hasNextPage?: boolean } } | null)?.meta;
    if (!meta?.hasNextPage || extractArray(payload).length < PAGE_LIMIT) break;
  }
  return { rows: all, members };
}

/** «Próximas»: from today on, whatever the period. One page is plenty for three or five per section. */
async function loadUpcoming(clubId: number, today: string): Promise<Activity[]> {
  const payload = await listActivities(clubId, {
    limit: PAGE_LIMIT,
    active: true,
    from: today,
    to: addDaysKey(today, UPCOMING_DAYS),
  });
  return normalizeActivities(payload);
}

/** Whether the club has any activity at all (the «todavía no tiene actividades» state). */
async function clubHasActivities(clubId: number): Promise<boolean> {
  const payload = await listActivities(clubId, { limit: 1, active: true });
  return extractArray(payload).length > 0;
}

/** Loads the rows of the board inside the page's Suspense boundary. */
export async function BoardData({
  clubId,
  clubName,
  sections,
  sectionId,
  defaultView,
  period,
  today,
  capabilities,
  contextBar,
}: ComponentProps<typeof ActivitiesBoard>) {
  const common = { clubId, clubName, sections, sectionId, defaultView, period, today, capabilities, contextBar };
  if (sections.length === 0) return <ActivitiesBoard state="data" {...common} />;
  let loaded: { rows: Activity[]; upcoming: Activity[]; members: ActivitySectionMembers[]; hasAny: boolean };
  try {
    const [periodData, upcoming] = await Promise.all([loadPeriodActivities(clubId, period), loadUpcoming(clubId, today)]);
    const ids = sections.map((section) => section.id);
    const rows = rowsOfSections(periodData.rows, ids);
    const next = rowsOfSections(upcoming, ids);
    const hasAny = rows.length > 0 || next.length > 0 || (await clubHasActivities(clubId));
    loaded = { rows, upcoming: next, members: periodData.members, hasAny };
  } catch (error) {
    return <ActivitiesBoard state="error" error={errorStateFromError(error)} {...common} />;
  }
  if (!loaded.hasAny) return <ActivitiesBoard state="empty" {...common} />;
  return (
    <ActivitiesBoard
      state="data"
      rows={loaded.rows}
      upcoming={loaded.upcoming}
      sectionMembers={loaded.members}
      {...common}
    />
  );
}
