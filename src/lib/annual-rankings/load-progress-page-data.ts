import { cache } from "react";

import {
  fetchTerritoryProgressSummary,
  type TerritoryProgressSummary,
} from "@/lib/api/annual-progress-summary";
import {
  getAnnualRankingSectionProgress,
  listAnnualRankings,
  type AnnualRankingLeaderboard,
  type AnnualRankingSectionProgress,
} from "@/lib/api/annual-rankings";
import {
  listClubTypes,
  listEcclesiasticalYears,
  type ClubType,
  type EcclesiasticalYear,
} from "@/lib/api/catalogs";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import { listDivisions, listLocalFields, listUnions } from "@/lib/api/geography";
import {
  listSectionRankings,
  type SectionRankingsResult,
  type SectionRankingsSort,
} from "@/lib/api/section-rankings";

/**
 * Loaders of «Progreso anual». Each block resolves on its own so one failing
 * call shows its error in its block and the rest of the screen still renders.
 * Memoized per request with React `cache` (primitive arguments only).
 */

export type Block<T> = { ok: true; data: T } | { ok: false; error: ErrorStateFromError };

async function settle<T>(run: () => Promise<T>): Promise<Block<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    return { ok: false, error: errorStateFromError(error) };
  }
}

function asArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)) {
    return (payload as { data: T[] }).data;
  }
  return [];
}

export type ProgressCatalogs = {
  clubTypes: ClubType[];
  years: EcclesiasticalYear[];
};

export const loadProgressCatalogs = cache(
  (): Promise<Block<ProgressCatalogs>> =>
    settle(async () => {
      const [clubTypes, years] = await Promise.all([listClubTypes(), listEcclesiasticalYears()]);
      return { clubTypes: asArray<ClubType>(clubTypes), years: asArray<EcclesiasticalYear>(years) };
    }),
);

/** Year of the screen: the one in the URL when it exists, else the active one. */
export function resolveYear(years: readonly EcclesiasticalYear[], requested?: number): EcclesiasticalYear | null {
  return (
    years.find((year) => year.ecclesiastical_year_id === requested) ??
    years.find((year) => year.active) ??
    years[0] ??
    null
  );
}

export function resolveClubType(types: readonly ClubType[], requested?: number): ClubType | null {
  return types.find((type) => type.club_type_id === requested) ?? types[0] ?? null;
}

export const loadTerritorySummary = cache(
  (
    clubTypeId: number,
    yearId: number,
    unionId: number | undefined,
    localFieldId: number | undefined,
    scopeAll: boolean,
  ): Promise<Block<TerritoryProgressSummary>> =>
    settle(() => fetchTerritoryProgressSummary({ clubTypeId, yearId, unionId, localFieldId, scopeAll })),
);

export const loadFieldLeaderboard = cache(
  (localFieldId: number, clubTypeId: number, yearId: number): Promise<Block<AnnualRankingLeaderboard>> =>
    settle(() => listAnnualRankings({ localFieldId, clubTypeId, ecclesiasticalYearId: yearId })),
);

export const loadSections = cache(
  (
    yearId: number,
    clubTypeId: number | undefined,
    unionId: number | undefined,
    localFieldId: number | undefined,
    clubId: number | undefined,
    sort: SectionRankingsSort,
    page: number,
    limit: number,
  ): Promise<Block<SectionRankingsResult>> =>
    settle(() =>
      listSectionRankings({
        yearId,
        clubTypeId,
        // The backend refuses a field combined with its union: send the deepest only.
        unionId: localFieldId ? undefined : unionId,
        localFieldId,
        clubId,
        sort,
        page,
        limit,
      }),
    ),
);

export const loadClubProgress = cache(
  (sectionId: number, yearId: number): Promise<Block<AnnualRankingSectionProgress>> =>
    settle(() => getAnnualRankingSectionProgress(sectionId, yearId)),
);

export type TerritoryNames = {
  division?: string;
  union?: string;
  field?: string;
};

/**
 * Names for the breadcrumbs. Catalog lookups that fail only cost a name; the
 * page falls back to the actor's own scope names.
 */
export const loadTerritoryNames = cache(
  async (
    divisionId: number | undefined,
    unionId: number | undefined,
    localFieldId: number | undefined,
  ): Promise<TerritoryNames> => {
    const [divisions, unions, fields] = await Promise.all([
      divisionId ? listDivisions().catch(() => []) : Promise.resolve([]),
      unionId ? listUnions(divisionId ? { divisionId } : undefined).catch(() => []) : Promise.resolve([]),
      localFieldId && unionId ? listLocalFields(unionId).catch(() => []) : Promise.resolve([]),
    ]);
    return {
      division: asArray<{ division_id: number; name: string }>(divisions).find((d) => d.division_id === divisionId)?.name,
      union: asArray<{ union_id: number; name: string }>(unions).find((u) => u.union_id === unionId)?.name,
      field: asArray<{ local_field_id: number; name: string }>(fields).find((f) => f.local_field_id === localFieldId)
        ?.name,
    };
  },
);
