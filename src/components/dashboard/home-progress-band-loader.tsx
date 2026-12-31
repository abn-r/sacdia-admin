import { HomeProgressBand } from "@/components/dashboard/home-progress-band";
import {
  loadProgressCatalogs,
  loadTerritorySummary,
  resolveClubType,
  resolveYear,
} from "@/lib/annual-rankings/load-progress-page-data";
import {
  nodeHrefState,
  progressHref,
  summaryQueryForNode,
  type ProgressLevel,
  type ProgressNode,
} from "@/lib/annual-rankings/progress-scope";
import { progressFiguresForNode } from "@/lib/dashboard/home-progress";

/**
 * Reads the band on its own (inside a Suspense boundary): catalogs, then the
 * territory summary of the first club type for the dashboard's year. Always
 * sends `club_type_id` (R11). A failed catalog read hides the band; a failed
 * summary shows the band with its own message.
 */
export async function HomeProgressBandLoader({
  node,
  root,
  yearId,
}: {
  node: ProgressNode;
  root: ProgressLevel;
  yearId: number;
}) {
  const catalogs = await loadProgressCatalogs();
  if (!catalogs.ok) return null;
  const clubType = resolveClubType(catalogs.data.clubTypes);
  if (!clubType) return null;
  const year = resolveYear(catalogs.data.years, yearId);
  const yearIdUsed = year?.ecclesiastical_year_id ?? yearId;

  const query = summaryQueryForNode(node, root, { clubTypeId: clubType.club_type_id, yearId: yearIdUsed });
  const summary = await loadTerritorySummary(
    query.clubTypeId,
    yearIdUsed,
    query.unionId,
    query.localFieldId,
    query.scopeAll === true,
  );

  return (
    <HomeProgressBand
      yearLabel={year?.name ?? String(yearIdUsed)}
      clubTypeName={clubType.name}
      href={progressHref(nodeHrefState(node, { clubTypeId: clubType.club_type_id, yearId: yearIdUsed }))}
      figures={summary.ok ? progressFiguresForNode(summary.data, node, root) : null}
    />
  );
}
