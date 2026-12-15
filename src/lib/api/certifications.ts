import { apiRequest } from "@/lib/api/client";
import {
  normalizeCertificationEnrollmentsPage,
  normalizeRequirementStats,
  type CertificationEnrollmentsPage,
  type EnrollmentSituation,
  type RequirementStats,
} from "@/lib/certifications/enrollments";

// ─── Public catalog (B3) ─────────────────────────────────────────────────────
//
// GET /certifications/certifications and /certifications/certifications/:id
// only describe the PUBLISHED version (modules and sections active, by
// `sort_order`), plus `version` and `requirements_count`. Normalizers live in
// `src/lib/certifications/list.ts` and `program.ts`.
// See docs/api/ENDPOINTS-LIVE-REFERENCE.md (certifications) in the sacdia workspace.

export type CertificationListQuery = {
  page?: number;
  limit?: number;
};

export async function listCertifications(query: CertificationListQuery = {}) {
  const params: Record<string, string | number | boolean | undefined> = {};
  if (typeof query.page === "number" && query.page > 0) params.page = query.page;
  if (typeof query.limit === "number" && query.limit > 0) params.limit = query.limit;

  return apiRequest<unknown>("/certifications/certifications", { params });
}

export async function getCertificationById(certificationId: number) {
  return apiRequest<unknown>(`/certifications/certifications/${certificationId}`);
}

/** Read-only progress of one person (status, dates and last comment per requirement). */
export async function getUserCertificationProgress(userId: string, certificationId: number) {
  return apiRequest<unknown>(
    `/certifications/users/${encodeURIComponent(userId)}/certifications/${certificationId}/progress`,
  );
}

/**
 * Withdraws a person from a certification from the panel (B4). The reason is
 * trimmed and 3-500 characters long; the WITHDRAWN event keeps the actor.
 * 409 `CERT_ENROLLMENT_NOT_ABANDONABLE` when the state does not allow it.
 */
export async function withdrawUserFromCertification(
  userId: string,
  certificationId: number,
  reason: string,
) {
  return apiRequest<unknown>(
    `/certifications/users/${encodeURIComponent(userId)}/certifications/${certificationId}/withdraw`,
    { method: "POST", body: { reason: reason.trim() } },
  );
}

// ─── Enrollments by certification (B1) and requirement stats (B2) ────────────

export type CertificationEnrollmentsParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  situation?: EnrollmentSituation;
  localFieldId?: number | null;
};

/** The follow-up list loads the whole scope in one page (the backend caps it at 500). */
export const ENROLLMENTS_PAGE_LIMIT = 500;

export async function listCertificationEnrollments(
  certificationId: number,
  params: CertificationEnrollmentsParams = {},
): Promise<CertificationEnrollmentsPage> {
  const query: Record<string, string | number | boolean | undefined> = {};
  const page = typeof params.page === "number" && params.page > 0 ? params.page : 1;
  const limit =
    typeof params.limit === "number" && params.limit > 0
      ? Math.min(params.limit, ENROLLMENTS_PAGE_LIMIT)
      : ENROLLMENTS_PAGE_LIMIT;
  query.page = page;
  query.limit = limit;
  const search = params.search?.trim();
  if (search) query.search = search;
  if (params.status) query.status = params.status;
  if (params.situation) query.situation = params.situation;
  if (typeof params.localFieldId === "number" && params.localFieldId > 0) {
    query.local_field_id = params.localFieldId;
  }

  const payload = await apiRequest<unknown>(`/certifications/certifications/${certificationId}/enrollments`, {
    params: query,
  });
  return normalizeCertificationEnrollmentsPage(payload, { page, limit });
}

export async function getCertificationRequirementStats(
  certificationId: number,
  params: { localFieldId?: number | null } = {},
): Promise<RequirementStats> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (typeof params.localFieldId === "number" && params.localFieldId > 0) {
    query.local_field_id = params.localFieldId;
  }
  const payload = await apiRequest<unknown>(
    `/certifications/certifications/${certificationId}/enrollments/requirement-stats`,
    { params: query },
  );
  return normalizeRequirementStats(payload);
}

// ─── Admin engine types ──────────────────────────────────────────────────────
//
// Aligned to sacdia-backend `feat/configurable-certifications`,
// src/certifications/controllers/admin-certifications.controller.ts and DTOs
// under src/certifications/dto/admin/*. See the API reference for the full contract
// (endpoints, permissions, error codes, state machine, publish criteria):
// docs/api/ENDPOINTS-LIVE-REFERENCE.md (certifications) in the sacdia workspace

export type CertificationVersionStatus = "DRAFT" | "PUBLISHED" | "RETIRED";

export type CertificationComponentType =
  | "TEXT_RESPONSE"
  | "FILE_EVIDENCE"
  | "LINKED_HONOR"
  | "LINKED_ACTIVITY"
  | "ATTESTATION"
  | "AUTO_VALIDATION";

export const CERTIFICATION_COMPONENT_TYPES: CertificationComponentType[] = [
  "TEXT_RESPONSE",
  "FILE_EVIDENCE",
  "LINKED_HONOR",
  "LINKED_ACTIVITY",
  "ATTESTATION",
  "AUTO_VALIDATION",
];

export type CertificationEligibilityRuleType =
  | "MIN_AGE"
  | "BAPTIZED"
  | "INVESTED_CLASS"
  | "ACTIVE_CLUB_TYPE"
  | "ACTIVE_ROLE";

export const CERTIFICATION_ELIGIBILITY_RULE_TYPES: CertificationEligibilityRuleType[] = [
  "MIN_AGE",
  "BAPTIZED",
  "INVESTED_CLASS",
  "ACTIVE_CLUB_TYPE",
  "ACTIVE_ROLE",
];

export type AdminCertificationRequirementComponent = {
  component_id?: number;
  section_id?: number;
  component_type: CertificationComponentType;
  label: string;
  instructions?: string | null;
  configuration?: Record<string, unknown>;
  sort_order?: number;
  required?: boolean;
  honor_id?: number | null;
  activity_type_id?: number | null;
};

export type AdminCertificationSection = {
  section_id?: number;
  module_id?: number;
  name: string;
  description?: string | null;
  instructions?: string | null;
  sort_order?: number;
  required?: boolean;
  certification_requirement_components: AdminCertificationRequirementComponent[];
};

export type AdminCertificationModule = {
  module_id?: number;
  certification_id?: number;
  certification_version_id?: number;
  name: string;
  description?: string | null;
  sort_order?: number;
  certification_sections: AdminCertificationSection[];
};

export type AdminEligibilityRule = {
  eligibility_rule_id?: number;
  certification_version_id?: number;
  rule_type: CertificationEligibilityRuleType;
  configuration?: Record<string, unknown>;
  class_id?: number | null;
  club_type_id?: number | null;
  role_id?: string | null;
  sort_order?: number;
};

export type AdminCertificationVersion = {
  certification_version_id: number;
  certification_id: number;
  version_number: number;
  status: CertificationVersionStatus;
  title?: string | null;
  description?: string | null;
  min_duration_months?: number | null;
  max_duration_months?: number | null;
  published_at?: string | null;
  retired_at?: string | null;
  published_by_id?: string | null;
};

export type AdminCertification = {
  certification_id: number;
  name: string;
  description?: string | null;
  active?: boolean;
};

export type CreateCertificationResult = {
  certification: AdminCertification;
  version: AdminCertificationVersion;
};

/** Version summary returned by GET /admin/certifications. */
export type AdminCertificationVersionSummary = {
  certification_version_id: number;
  version_number: number;
  status: CertificationVersionStatus;
  title?: string | null;
  published_at?: string | null;
  retired_at?: string | null;
  created_at?: string;
  modified_at?: string;
};

export type AdminCertificationListItem = AdminCertification & {
  certification_versions: AdminCertificationVersionSummary[];
};

/**
 * Full version tree returned by
 * GET /admin/certifications/:certificationId/versions/:versionId —
 * version metadata plus ordered eligibility rules and modules → sections →
 * components (each component with its `configuration`).
 */
export type AdminCertificationVersionDetail = AdminCertificationVersion & {
  certification_eligibility_rules: AdminEligibilityRule[];
  certification_modules: AdminCertificationModule[];
};

export type UpsertEligibilityRuleInput = {
  rule_type: CertificationEligibilityRuleType;
  configuration?: Record<string, unknown>;
  class_id?: number | null;
  club_type_id?: number | null;
  role_id?: string | null;
  sort_order?: number;
};

export type UpsertComponentInput = {
  component_type: CertificationComponentType;
  label: string;
  instructions?: string | null;
  configuration?: Record<string, unknown>;
  sort_order?: number;
  required?: boolean;
  honor_id?: number | null;
  activity_type_id?: number | null;
};

export type UpsertSectionInput = {
  name: string;
  description?: string | null;
  instructions?: string | null;
  sort_order?: number;
  required?: boolean;
  components: UpsertComponentInput[];
};

export type UpsertModuleInput = {
  name: string;
  description?: string | null;
  sort_order?: number;
  sections: UpsertSectionInput[];
};

// ─── Admin engine API functions ─────────────────────────────────────────────

export async function listAdminCertifications() {
  return apiRequest<AdminCertificationListItem[]>("/admin/certifications");
}

export async function getCertificationVersionDetail(
  certificationId: number,
  versionId: number,
) {
  return apiRequest<AdminCertificationVersionDetail>(
    `/admin/certifications/${certificationId}/versions/${versionId}`,
  );
}

export async function createCertification(payload: {
  name: string;
  description?: string;
}) {
  return apiRequest<CreateCertificationResult>("/admin/certifications", {
    method: "POST",
    body: payload,
  });
}

export async function createDraftVersion(certificationId: number) {
  return apiRequest<AdminCertificationVersion>(
    `/admin/certifications/${certificationId}/versions`,
    { method: "POST" },
  );
}

export async function cloneCertificationVersion(
  certificationId: number,
  versionId: number,
) {
  return apiRequest<AdminCertificationVersion>(
    `/admin/certifications/${certificationId}/versions/${versionId}/clone`,
    { method: "POST" },
  );
}

export async function updateVersionMetadata(
  certificationId: number,
  versionId: number,
  payload: {
    title?: string;
    description?: string;
    min_duration_months?: number;
    max_duration_months?: number;
  },
) {
  return apiRequest<AdminCertificationVersion>(
    `/admin/certifications/${certificationId}/versions/${versionId}`,
    { method: "PATCH", body: payload },
  );
}

export async function replaceEligibilityRules(
  certificationId: number,
  versionId: number,
  rules: UpsertEligibilityRuleInput[],
) {
  return apiRequest<AdminEligibilityRule[]>(
    `/admin/certifications/${certificationId}/versions/${versionId}/eligibility-rules`,
    { method: "PATCH", body: { rules } },
  );
}

export async function replaceCertificationTree(
  certificationId: number,
  versionId: number,
  modules: UpsertModuleInput[],
) {
  return apiRequest<AdminCertificationModule[]>(
    `/admin/certifications/${certificationId}/versions/${versionId}/tree`,
    { method: "PATCH", body: { modules } },
  );
}

export async function publishCertificationVersion(
  certificationId: number,
  versionId: number,
) {
  return apiRequest<AdminCertificationVersion>(
    `/admin/certifications/${certificationId}/versions/${versionId}/publish`,
    { method: "POST" },
  );
}

export async function retireCertificationVersion(
  certificationId: number,
  versionId: number,
) {
  return apiRequest<AdminCertificationVersion>(
    `/admin/certifications/${certificationId}/versions/${versionId}/publish`,
    { method: "DELETE" },
  );
}
