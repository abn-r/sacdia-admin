import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ClubsListClient } from "@/components/clubs/clubs-list-client";
import { isPastorOnlyUser } from "@/lib/auth/permission-utils";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { isClubSignalKey } from "@/lib/api/clubs";
import { resolveClubsListAccess } from "@/lib/clubs/list-access";
import { loadClubsList, loadClubsListDroppingScopeFilters } from "@/lib/clubs/list-load";
import { resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";
import {
  readParam,
  readPositiveNumberParam,
} from "@/lib/phase-e-catalogs/fetch-helpers";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("clubs.pages.list");
  return { title: t("title") };
}

export default async function ClubsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const raw = await searchParams;

  const page = readPositiveNumberParam(raw, "page") ?? 1;
  const limit = Math.min(readPositiveNumberParam(raw, "limit") ?? 20, 100);
  const activeRaw = readParam(raw, "active");
  const localFieldRaw = readParam(raw, "localFieldId");
  // `name` and `q` are older aliases the list client still accepts.
  const search =
    (readParam(raw, "search") ?? readParam(raw, "name") ?? readParam(raw, "q"))
      ?.trim()
      .slice(0, 100) || undefined;

  // The list is about what each active club needs; `?active=false` still lists the inactive ones.
  const active = activeRaw !== "false";
  const signalRaw = readParam(raw, "signal");
  const signal = isClubSignalKey(signalRaw) ? signalRaw : "all";
  const districtId = readPositiveNumberParam(raw, "districtId");
  const requestedLocalFieldId = Number(localFieldRaw);
  const territory = resolveAdminTerritoryScope(user);
  const query = {
    page,
    limit,
    active,
    localFieldId:
      Number.isFinite(requestedLocalFieldId) && requestedLocalFieldId > 0
        ? requestedLocalFieldId
        : undefined,
    districtId,
    search,
  };

  const first = await loadClubsListDroppingScopeFilters({ ...query, signal });
  let result = first.result;
  // A field or district outside the viewer's scope (a shared link) is ignored, not a restriction.
  let staleFilters = first.dropped;
  if (first.dropped) {
    query.localFieldId = undefined;
    query.districtId = undefined;
  }
  // «Sin director para {año}» does not exist while the next year does not: show every club.
  if (
    result.ok &&
    result.signals &&
    signal === "no_director_next_year" &&
    !result.signals.nextYear
  ) {
    result = await loadClubsList({ ...query, signal: "all" });
  }

  // `?localFieldId` counts only if the API lists that field in the viewer's scope.
  if (
    result.ok &&
    result.signals &&
    query.localFieldId &&
    !result.signals.localFields.some((field) => field.value === query.localFieldId)
  ) {
    query.localFieldId = undefined;
    staleFilters = true;
    result = await loadClubsList({ ...query, signal });
  }
  // Without access to club reports there is no «Sin informe» tab: show every club.
  if (result.ok && result.signals && signal === "late_report" && !result.signals.reportsVisible) {
    result = await loadClubsList({ ...query, signal: "all" });
  }
  if (
    result.ok &&
    result.signals &&
    query.districtId &&
    !result.signals.districts.some((district) => district.value === query.districtId)
  ) {
    query.districtId = undefined;
    staleFilters = true;
    result = await loadClubsList({ ...query, signal });
  }
  const selectedFieldName = query.localFieldId
    ? (result.ok
        ? result.signals?.localFields.find((field) => field.value === query.localFieldId)?.label
        : null) ?? null
    : null;
  const territoryName =
    territory.level === "local_field"
      ? territory.localFieldName
      : territory.level === "union"
        ? territory.unionName
        : territory.level === "division"
          ? territory.divisionName
          : null;

  const access = resolveClubsListAccess({
    canCreate: canCapability(user, "clubs", "create"),
    canBulkImport: canCapability(user, "clubs", "bulk_create"),
    territoryLevel: territory.level,
    coveredSections: result.ok && result.signals?.sectionsScope === "covered",
    pastorOnly: isPastorOnlyUser(user),
  });

  // A failed load keeps the header and filters; only the card changes.
  return (
    <ClubsListClient
      items={result.ok ? result.items : []}
      meta={result.ok ? result.meta : { page, limit, total: 0, totalPages: 1 }}
      signals={result.ok ? result.signals : null}
      signal={signal}
      fieldName={selectedFieldName ?? territoryName ?? null}
      activeOnly={active}
      staleFilters={staleFilters}
      canEdit={canCapability(user, "clubs", "update")}
      create={access.create}
      bulkImport={access.bulkImport}
      readOnly={access.readOnly}
      loadError={result.ok ? undefined : result.error}
    />
  );
}
