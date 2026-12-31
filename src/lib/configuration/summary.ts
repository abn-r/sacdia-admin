import { cache } from "react";

import { listAchievementsAdmin } from "@/lib/api/achievements";
import { getActiveEcclesiasticalYearId } from "@/lib/api/catalogs";
import { ApiError } from "@/lib/api/client";
import { listDistricts } from "@/lib/api/geography";
import { getInvestitureWindow, listDistrictPastors } from "@/lib/api/investiture-field-config";
import { getSystemConfigs } from "@/lib/api/system-config";
import {
  summarizeAchievements,
  toAchievementRows,
  type AchievementsSummary,
} from "@/lib/achievements/admin-list";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";
import { todayCivil } from "@/lib/investiture/window-state";
import { summarizeVariables, type VariablesSummary } from "@/lib/system-config/variables";

import {
  MAX_SUMMARY_FIELDS,
  summarizeInvestiture,
  type DistrictPastorsData,
  type FieldInvestitureData,
  type InvestitureSummary,
} from "./summary-model";

/** One area of the Resumen: either its numbers, or the fact that they could not be read. */
export type AreaSummary<T> = { status: "ok"; data: T } | { status: "error" };

export interface ConfigurationSummary {
  /** Null when the user cannot open that screen: the Resumen shows no line for it. */
  investiture: AreaSummary<InvestitureSummary> | null;
  achievements: AreaSummary<AchievementsSummary> | null;
  variables: AreaSummary<VariablesSummary> | null;
  /** Screens that live elsewhere and get a link in the quiet line. */
  links: { evidenceTemplates: boolean; scoringCategories: boolean; roleRequirements: boolean };
  /** Today in the display zone, for the sentence and the window phase. */
  today: string;
}

async function settle<T>(load: () => Promise<T>): Promise<AreaSummary<T>> {
  try {
    return { status: "ok", data: await load() };
  } catch {
    return { status: "error" };
  }
}

async function loadFieldData(
  fieldId: number,
  fieldName: string,
  yearId: number | null,
  withPastors: boolean,
): Promise<FieldInvestitureData> {
  const [window, districts] = await Promise.all([
    yearId === null
      ? Promise.resolve({ status: "error" as const })
      : settle(() => getInvestitureWindow(fieldId, yearId)),
    withPastors
      ? settle(() => listDistricts(fieldId))
      : Promise.resolve({ status: "ok" as const, data: [] }),
  ]);

  const districtRows =
    districts.status === "ok"
      ? districts.data.filter((district) => district.active !== false && district.local_field_id === fieldId)
      : [];

  const pastors: DistrictPastorsData[] = await Promise.all(
    districtRows.map(async (district) => {
      const id = Number(
        (district as { districlub_type_id?: number }).districlub_type_id ?? district.district_id,
      );
      try {
        return { districtName: district.name, list: await listDistrictPastors(id), forbidden: false };
      } catch (error) {
        // 403: the pastors are the Field's to see, not an error for this user.
        return {
          districtName: district.name,
          list: null,
          forbidden: error instanceof ApiError && error.status === 403,
        };
      }
    }),
  );

  return {
    fieldId,
    fieldName,
    window: window.status === "ok" ? window.data : null,
    windowFailed: window.status === "error",
    districts: pastors,
  };
}

async function loadInvestiture(user: Awaited<ReturnType<typeof requireAdminUser>>, today: string) {
  return settle(async (): Promise<InvestitureSummary> => {
    const fields = await listLocalFieldsForTerritory(user);
    if (fields.length === 0) return { kind: "none" };
    if (fields.length > MAX_SUMMARY_FIELDS) return { kind: "many", fieldCount: fields.length };
    const yearId = await getActiveEcclesiasticalYearId();
    const data = await Promise.all(
      fields.map((field) => loadFieldData(field.local_field_id, field.name, yearId, true)),
    );
    return summarizeInvestiture(data, today);
  });
}

/**
 * Everything the Resumen and the rail counts read, for the signed-in user.
 * Memoised per request: the frame (rail) and the Resumen page share one load.
 * Each area fails on its own; an area the user cannot open is not read at all.
 */
export const getConfigurationSummary = cache(async (): Promise<ConfigurationSummary> => {
  const user = await requireAdminUser();
  const today = todayCivil();
  const can = (url: string) => canAccessDashboardPath(user, url);

  const [investiture, achievements, variables] = await Promise.all([
    can("/dashboard/configuration/investiture") ? loadInvestiture(user, today) : null,
    can("/dashboard/configuration/achievements")
      ? settle(async () => summarizeAchievements(toAchievementRows(await listAchievementsAdmin({ limit: 500 }))))
      : null,
    can("/dashboard/configuration/variables")
      ? settle(async () => summarizeVariables(await getSystemConfigs()))
      : null,
  ]);

  return {
    investiture,
    achievements,
    variables,
    links: {
      evidenceTemplates: can("/dashboard/clubs/evidence-folders/templates"),
      scoringCategories: can("/dashboard/settings/scoring-categories"),
      roleRequirements: can("/dashboard/role-requirements"),
    },
    today,
  };
});
