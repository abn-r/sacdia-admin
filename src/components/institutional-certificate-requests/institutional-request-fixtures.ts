import type {
  InstitutionalCertificateRequest,
  InstitutionalCertificateRequestCounts,
  InstitutionalCertificateRequestDetail,
} from "@/lib/api/institutional-certificate-requests";

/** Fictitious data for the tests of "Validación GM". */
const DAY = 86_400_000;
export const daysAgoIso = (days: number) => new Date(Date.now() - days * DAY).toISOString();

export const pendingRequest: InstitutionalCertificateRequest = {
  request_id: "11111111-1111-1111-1111-111111111111",
  user_id: "user-1",
  class_id: 9,
  asset_code: "GM-02",
  class_name: "Guía Mayor Avanzado",
  file_id: "file-1",
  batch_id: "batch-1",
  status: "PENDING_REVIEW",
  revision: 0,
  completed_at: "2018-11-24",
  applicant_name: "Mateo Herrera Solís",
  source: "OCR",
  submitted_at: daysAgoIso(9),
  applicant: { user_id: "user-1", name: "Mateo Herrera Solís", birthday: "1994-05-02" },
  club: { club_id: 1, name: "Club Orión", club_type_id: 3, club_type_name: "Guías Mayores" },
  local_field: { local_field_id: 1, name: "Campo Valle Alto" },
  year: { year_id: 12, name: "2018-2019", start_date: "2018-01-01" },
  minimum_age: 18,
  age_at_year_start: 23,
  attempt: 1,
  reviewed_by: null,
  can_decide: true,
  cannot_decide_reason: null,
};

export const secondPending: InstitutionalCertificateRequest = {
  ...pendingRequest,
  request_id: "33333333-3333-3333-3333-333333333333",
  user_id: "user-3",
  asset_code: "GM-03",
  class_name: "Guía Mayor Instructor",
  applicant_name: "Lucía Montoya Vega",
  applicant: { user_id: "user-3", name: "Lucía Montoya Vega", birthday: "1987-09-30" },
  club: { club_id: 2, name: "Club Halcones", club_type_id: 3, club_type_name: "Guías Mayores" },
  local_field: { local_field_id: 2, name: "Campo Río Claro" },
  completed_at: "2016-06-12",
  submitted_at: daysAgoIso(1),
  attempt: 2,
  age_at_year_start: 28,
  minimum_age: 21,
};

export const rejectedRequest: InstitutionalCertificateRequest = {
  ...pendingRequest,
  request_id: "22222222-2222-2222-2222-222222222222",
  user_id: "user-2",
  asset_code: "GM-03",
  class_name: "Guía Mayor Instructor",
  status: "REJECTED",
  applicant_name: "Gabriela Soto Rangel",
  applicant: { user_id: "user-2", name: "Gabriela Soto Rangel", birthday: "1988-06-30" },
  decision_reason: "La fecha registrada no coincide con la del certificado.",
  reviewed_at: "2026-12-09T10:40:00.000Z",
  reviewed_by: { user_id: "admin-1", name: "Iván Peña Ortiz" },
  can_decide: false,
  cannot_decide_reason: "DECIDED",
};

export const approvedRequest: InstitutionalCertificateRequest = {
  ...pendingRequest,
  request_id: "44444444-4444-4444-4444-444444444444",
  user_id: "user-4",
  status: "APPROVED",
  applicant_name: "Rodrigo Cano Lara",
  applicant: { user_id: "user-4", name: "Rodrigo Cano Lara", birthday: "1990-01-15" },
  reviewed_at: "2026-12-01T10:12:00.000Z",
  reviewed_by: { user_id: "admin-1", name: "Iván Peña Ortiz" },
  can_decide: false,
  cannot_decide_reason: "DECIDED",
};

export const counts = (overrides: Partial<InstitutionalCertificateRequestCounts> = {}): InstitutionalCertificateRequestCounts => ({
  PENDING_REVIEW: 5,
  APPROVED: 6,
  REJECTED: 3,
  ...overrides,
});

export const detailRequest: InstitutionalCertificateRequestDetail = {
  ...pendingRequest,
  file: { file_id: "file-1", file_name: "certificado-gm-avanzado.pdf", file_type: "application/pdf", page_count: 2, uploaded_at: daysAgoIso(10) },
  source_page: 2,
  guide_major: { investiture_year: 2014 },
  predecessor: null,
  events: [
    {
      event_id: "event-1",
      action: "REQUEST_SUBMITTED",
      revision: 0,
      created_at: "2026-12-08T09:14:00.000Z",
      performed_by_name: "Mateo Herrera Solís",
    },
  ],
};

export const detailWithPredecessor: InstitutionalCertificateRequestDetail = {
  ...detailRequest,
  attempt: 2,
  predecessor: {
    request_id: "55555555-5555-5555-5555-555555555555",
    completed_at: "2018-11-24",
    class_name: "Guía Mayor Avanzado",
    decision_reason: "La foto está cortada: no se ve la firma del Campo.",
    reviewed_at: "2026-10-30T09:05:00.000Z",
    reviewed_by_name: "Iván Peña Ortiz",
    file_id: "file-0",
    file_name: "IMG_4398.jpg",
    file_type: "image/jpeg",
    uploaded_at: "2026-10-28T15:00:00.000Z",
    batch_id: "batch-1",
  },
};
