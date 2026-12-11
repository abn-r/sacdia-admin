import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { requireAdminUser } from "@/lib/auth/session";
import {
  filterLocalFieldsByTerritory,
  localFieldOptionFromTerritory,
  resolveAdminTerritoryScope,
} from "@/lib/auth/territory-scope";
import { listClubTypes, listEcclesiasticalYears } from "@/lib/api/catalogs";
import type { ClubType, EcclesiasticalYear } from "@/lib/api/catalogs";
import { listLocalFields, listUnions } from "@/lib/api/geography";
import type { LocalField, Union } from "@/lib/api/geography";
import {
  listAnnualRankingConfigs,
  listRankingTiers,
  type AnnualRankingConfig,
  type RankingTier,
} from "@/lib/api/annual-rankings";
import { ApiError } from "@/lib/api/client";
import {
  findRankingConfigCreateGap,
  type AnnualFolderGap,
} from "@/lib/prerequisites/annual-folder-gaps";

export type RankingConfigPageData = {
  loadError: string | null;
  configs: AnnualRankingConfig[];
  tiers: RankingTier[];
  unions: Union[];
  localFields: LocalField[];
  clubTypes: ClubType[];
  ecclesiasticalYears: EcclesiasticalYear[];
  createGap: AnnualFolderGap | null;
};

async function listRankingConfigLocalFieldsForScope(
  user: Awaited<ReturnType<typeof requireAdminUser>>,
) {
  const territoryScope = resolveAdminTerritoryScope(user);

  if (territoryScope.level === "local_field") {
    const option = localFieldOptionFromTerritory(territoryScope);
    return option ? [option] : [];
  }

  if (territoryScope.level === "union") {
    return filterLocalFieldsByTerritory(
      await listLocalFields(territoryScope.unionId),
      territoryScope,
    );
  }

  if (territoryScope.level === "division") {
    const unions = await listUnions({ divisionId: territoryScope.divisionId });
    return (
      await Promise.all(unions.map((union) => listLocalFields(union.union_id)))
    ).flat();
  }

  return listLocalFields();
}

async function listRankingConfigUnionsForScope(
  user: Awaited<ReturnType<typeof requireAdminUser>>,
) {
  const territoryScope = resolveAdminTerritoryScope(user);

  if (territoryScope.level === "union") {
    const t = await getTranslations("evaluation.progress.annual.config");
    return [
      {
        union_id: territoryScope.unionId,
        name: territoryScope.unionName ?? t("unionFallback", { id: territoryScope.unionId }),
        division_id: territoryScope.divisionId ?? undefined,
        country_id: 0,
        active: true,
      },
    ];
  }

  if (territoryScope.level === "division") {
    return listUnions({ divisionId: territoryScope.divisionId });
  }

  if (territoryScope.level === "all") {
    return listUnions();
  }

  return [];
}

/**
 * Memoized per request: on a direct load of `/ranking-config/new` both the list
 * underneath and the modal call it, and they share one round of API calls.
 */
export const loadRankingConfigPageData = cache(async function loadRankingConfigPageData(): Promise<RankingConfigPageData> {
  const user = await requireAdminUser();

  let loadError: string | null = null;
  let configs: AnnualRankingConfig[] = [];
  let tiers: RankingTier[] = [];
  let unions: Union[] = [];
  let localFields: LocalField[] = [];
  let clubTypes: ClubType[] = [];
  let ecclesiasticalYears: EcclesiasticalYear[] = [];

  const [
    configsResult,
    tiersResult,
    unionsResult,
    localFieldsResult,
    clubTypesResult,
    yearsResult,
  ] = await Promise.allSettled([
    listAnnualRankingConfigs(),
    listRankingTiers(),
    listRankingConfigUnionsForScope(user),
    listRankingConfigLocalFieldsForScope(user),
    listClubTypes(),
    listEcclesiasticalYears(),
  ]);

  if (configsResult.status === "fulfilled") configs = configsResult.value;
  if (tiersResult.status === "fulfilled") tiers = tiersResult.value;
  if (unionsResult.status === "fulfilled") unions = unionsResult.value;
  if (localFieldsResult.status === "fulfilled") localFields = localFieldsResult.value;
  if (clubTypesResult.status === "fulfilled") clubTypes = clubTypesResult.value;
  if (yearsResult.status === "fulfilled") ecclesiasticalYears = yearsResult.value;

  const firstRejected = [
    configsResult,
    tiersResult,
    unionsResult,
    localFieldsResult,
    clubTypesResult,
    yearsResult,
  ].find((result) => result.status === "rejected");

  if (firstRejected?.status === "rejected") {
    const t = await getTranslations("evaluation.progress.annual.config");
    loadError =
      firstRejected.reason instanceof ApiError
        ? firstRejected.reason.message
        : t("loadError");
  }

  const createGap = findRankingConfigCreateGap({
    unions,
    localFields,
    clubTypes,
    ecclesiasticalYears,
  });

  return {
    loadError,
    configs,
    tiers,
    unions,
    localFields,
    clubTypes,
    ecclesiasticalYears,
    createGap,
  };
});
