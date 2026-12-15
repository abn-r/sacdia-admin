import type {
  CertificationEnrollmentRow,
  CertificationEnrollmentsPage,
  EnrollmentCounts,
} from "@/lib/certifications/enrollments";
import { ENROLLMENT_STATUSES } from "@/lib/certifications/enrollment-status";

/** Fictional people for the certification tests (Club Orión, Campo Valle Alto). */
export function enrollmentRow(overrides: Partial<CertificationEnrollmentRow> = {}): CertificationEnrollmentRow {
  return {
    enrollment_id: 1,
    user_id: "u-1",
    name: "Mateo",
    paternal_last_name: "Herrera",
    maternal_last_name: null,
    club_name: "Club Orión",
    section_name: "Guías Mayores",
    club_type: "Guías Mayores",
    local_field: { local_field_id: 7, name: "Campo Valle Alto" },
    status: "IN_PROGRESS",
    progress_percent: 50,
    enrollment_date: "2026-03-29T00:00:00.000Z",
    version_number: 1,
    summary: { total: 19, approved: 11, submitted: 0, changes_requested: 0, draft: 1, not_started: 7 },
    submitted_requirements: [],
    changes_requested_requirements: [],
    next_requirement: { section_id: 31, name: "Plan adaptado", status: "NOT_STARTED", draft_saved_at: null },
    situation: "avanzando",
    waiting_since: "2026-12-10T15:00:00.000Z",
    last_activity_at: "2026-12-10T15:00:00.000Z",
    ready_at: null,
    submitted_at: null,
    approved_at: null,
    certified_at: null,
    expires_at: null,
    withdrawn_at: null,
    ...overrides,
  };
}

export function countsOf(rows: CertificationEnrollmentRow[]): EnrollmentCounts {
  const counts: EnrollmentCounts = {
    total: rows.length,
    by_situation: { revision: 0, participante: 0, parado: 0, avanzando: 0, cerrado: 0 },
    by_status: Object.fromEntries(ENROLLMENT_STATUSES.map((s) => [s, 0])) as EnrollmentCounts["by_status"],
  };
  for (const row of rows) {
    counts.by_situation[row.situation] += 1;
    counts.by_status[row.status] += 1;
  }
  return counts;
}

export function enrollmentsPage(
  rows: CertificationEnrollmentRow[],
  overrides: Partial<CertificationEnrollmentsPage> = {},
): CertificationEnrollmentsPage {
  return {
    items: rows,
    total: rows.length,
    page: 1,
    limit: 500,
    counts: countsOf(rows),
    scope: { type: "LOCAL_FIELD", local_fields: [{ local_field_id: 7, name: "Campo Valle Alto" }] },
    ...overrides,
  };
}
