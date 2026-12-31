import type { AdminCurrentEnrollment } from "@/lib/api/admin-users";
import type { UserClassEnrollment } from "@/lib/api/user-formative-progress";

export type CurrentClass = {
  enrollmentId: number | null;
  className: string | null;
  assetCode: string | null;
  /** Raw ecclesiastical year (the label is formatted where the locale is known). */
  year: { start_date: string; end_date: string } | null;
  /** Investiture status code (one of the states of the sheet). */
  status: string;
};

/**
 * The class the summary cell shows. The detail's `current_operational_enrollment`
 * decides; the enrollments list only adds the logo code and the year. Without
 * it, the latest active enrollment stands in. `null` = "Sin clase".
 */
export function pickCurrentClass(
  current: AdminCurrentEnrollment | null | undefined,
  enrollments: readonly UserClassEnrollment[] | null | undefined,
): CurrentClass | null {
  const rows = enrollments ?? [];
  if (current) {
    const match = rows.find((row) => row.enrollment_id === current.enrollment_id);
    return {
      enrollmentId: current.enrollment_id,
      className: current.class_name ?? match?.classes?.name ?? null,
      assetCode: match?.classes?.asset_code ?? null,
      year: match?.ecclesiastical_year ?? null,
      status: current.investiture_status,
    };
  }

  const latest = [...rows]
    .filter((row) => row.active)
    .sort((a, b) => b.enrollment_date.localeCompare(a.enrollment_date))[0];
  if (!latest) return null;
  return {
    enrollmentId: latest.enrollment_id,
    className: latest.classes?.name ?? null,
    assetCode: latest.classes?.asset_code ?? null,
    year: latest.ecclesiastical_year,
    status: latest.investiture_status,
  };
}

/** States an investiture can be in, in the order of the sheet. */
export const INVESTITURE_STATE_ORDER = [
  "IN_PROGRESS",
  "SUBMITTED_FOR_VALIDATION",
  "CLUB_APPROVED",
  "COORDINATOR_APPROVED",
  "FIELD_APPROVED",
  "INVESTIDO",
] as const;

/**
 * The states the sheet lists: the usual path, or up to the submission plus
 * "Rechazada" when the current one is a rejection. `EXPIRED` and `APPROVED`
 * are listed only when they are the current state, so the list stays honest.
 */
export function investitureSheetStates(current: string): string[] {
  if (current === "REJECTED") return ["IN_PROGRESS", "SUBMITTED_FOR_VALIDATION", "REJECTED"];
  const base: string[] = [...INVESTITURE_STATE_ORDER];
  if (current === "EXPIRED" || current === "APPROVED") base.push(current);
  return base;
}
