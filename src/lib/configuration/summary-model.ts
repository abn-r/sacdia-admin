import type {
  DistrictPastorList,
  InvestitureWindow,
} from "@/lib/api/investiture-field-config";
import { civilDay, windowPhase, type WindowPhase } from "@/lib/investiture/window-state";

/**
 * What the Resumen says about the investiture window and the pastors, from
 * data already loaded. Pure: the loader fetches, this decides.
 */

/** More fields than this and the Resumen does not read each one (cost): it points to the screen. */
export const MAX_SUMMARY_FIELDS = 6;

export interface DistrictPastorsData {
  districtName: string;
  list: DistrictPastorList | null;
  /** The pastor endpoint answered 403 for this user: not an error, just not theirs to see. */
  forbidden: boolean;
}

export interface FieldInvestitureData {
  fieldId: number;
  fieldName: string;
  window: InvestitureWindow | null;
  windowFailed: boolean;
  districts: DistrictPastorsData[];
}

/** A district needs a pastor when nobody in its list can authorize. */
export function districtNeedsPastor(list: DistrictPastorList | null): boolean {
  return list !== null && !list.pastors.some((pastor) => pastor.can_authorize);
}

export interface FieldWindowLine {
  fieldId: number;
  fieldName: string;
  phase: WindowPhase;
  /** False when the field has not set dates: the year default applies. */
  configured: boolean;
  failed: boolean;
}

export interface PastorsLine {
  /** Names of districts without a pastor that authorizes. */
  withoutPastor: string[];
  /** Pastors whose account lost the role or is inactive. */
  stale: number;
}

export type InvestitureSummary =
  | { kind: "fields"; lines: FieldWindowLine[]; pastors: PastorsLine | null }
  | { kind: "many"; fieldCount: number }
  | { kind: "none" };

export function summarizeInvestiture(
  fields: readonly FieldInvestitureData[],
  today: string,
): InvestitureSummary {
  if (fields.length === 0) return { kind: "none" };

  const lines: FieldWindowLine[] = fields.map((field) => ({
    fieldId: field.fieldId,
    fieldName: field.fieldName,
    phase: windowPhase(civilDay(field.window?.start_date), civilDay(field.window?.end_date), today),
    configured: field.window?.configured === true,
    failed: field.windowFailed,
  }));

  const districts = fields.flatMap((field) => field.districts);
  const readable = districts.filter((district) => district.list !== null);
  // Nothing readable (403 everywhere, or no districts): say nothing about pastors.
  const pastors: PastorsLine | null =
    readable.length === 0
      ? null
      : {
          withoutPastor: readable
            .filter((district) => districtNeedsPastor(district.list))
            .map((district) => district.districtName),
          stale: readable.reduce(
            (total, district) =>
              total + (district.list?.pastors.filter((pastor) => !pastor.can_authorize).length ?? 0),
            0,
          ),
        };

  return { kind: "fields", lines, pastors };
}

/** Rail warn count for «Ventana y pastores»: districts without a pastor, or null when unknown / none. */
export function pastorWarnCount(summary: InvestitureSummary | null): number | null {
  if (!summary || summary.kind !== "fields" || !summary.pastors) return null;
  return summary.pastors.withoutPastor.length || null;
}
