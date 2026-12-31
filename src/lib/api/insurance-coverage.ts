/**
 * Admin API client for the annual insurance model by club («Seguros V2»).
 * Backend: GET /insurance/coverage, GET /clubs/:id/insurance/overview,
 * GET /insurance/coverage/people, GET|PUT /insurance/annual-config.
 * Every function goes through `apiRequest`, which runs on the server or in
 * the browser by itself.
 */
import { apiRequest } from "@/lib/api/client";
import type {
  InsuranceOverviewPerson,
  InsurancePersonStatus,
} from "@/lib/api/insurance";
import { unwrapApiData } from "@/lib/api/unwrap";

// ─── Shared types ─────────────────────────────────────────────────────────────

export type InsuranceCounts = {
  total: number;
  covered: number;
  uninsured: number;
  in_order: number;
  in_review: number;
  proof_rejected: number;
  free: number;
};

/** A person of a section: the section overview person (with the additive fields). */
export type InsurancePerson = InsuranceOverviewPerson;

export type InsuranceYear = {
  ecclesiastical_year_id: number;
  label: string;
  start_date: string;
  end_date: string;
};

// ─── B1 · GET /insurance/coverage ─────────────────────────────────────────────

export type InsuranceScopeLevel = "all" | "division" | "union" | "local_field";

export type InsuranceCoverageViewer = {
  scope: { level: InsuranceScopeLevel; id: number | null };
  can_configure: boolean;
  /** The actor's own field when anchored; null when a super-admin picks one. */
  config_local_field_id: number | null;
  /** Super-admin without a field of their own. */
  can_choose_config_field: boolean;
};

export type InsuranceCoverageFieldPrice = {
  club_type_id: number;
  club_type_name: string;
  clubs_count: number;
  insurance_cycle_config_id: number | null;
  unit_cost: string | null;
};

export type InsuranceCoverageField = {
  local_field_id: number;
  name: string;
  clubs_count: number;
  counts: InsuranceCounts;
  prices: InsuranceCoverageFieldPrice[];
  purchase_deadline: string | null;
  deadline_locked: boolean;
  has_payment_instructions: boolean;
};

export type InsuranceCoverageClubSection = {
  club_section_id: number;
  club_type_id: number;
  club_type_name: string;
  has_price: boolean;
};

export type InsuranceCoverageClub = {
  club_id: number;
  name: string;
  church_name: string | null;
  local_field_id: number;
  sections: InsuranceCoverageClubSection[];
  counts: InsuranceCounts;
};

export type InsuranceCoverage = {
  viewer: InsuranceCoverageViewer;
  year: InsuranceYear | null;
  totals: InsuranceCounts;
  local_fields: InsuranceCoverageField[];
  clubs: InsuranceCoverageClub[];
};

// ─── B2 · GET /clubs/:clubId/insurance/overview ───────────────────────────────

export type ClubInsuranceSection = {
  club_section_id: number;
  club_type_id: number;
  club_type_name: string;
  cycle: {
    insurance_cycle_config_id: number;
    unit_cost: string;
    purchase_deadline: string;
    currency: "MXN";
  } | null;
  counts: InsuranceCounts;
  people: InsurancePerson[];
};

export type ClubInsuranceFreeCoverage = {
  insurance_assignment_id: number;
  club_section_id: number;
  club_type_name: string;
  holder: { user_id: string; name: string };
  valid_until: string;
  order_id: string | null;
  order_folio: string | null;
  left_at: string | null;
};

export type ClubInsuranceReassignment = {
  insurance_reassignment_request_id: number;
  club_section_id: number;
  club_type_name: string;
  from_user_name: string;
  to_user_name: string;
  reason: string | null;
  performed_by_name: string | null;
  performed_at: string;
};

export type ClubInsuranceOverview = {
  club: {
    club_id: number;
    name: string;
    church_name: string | null;
    local_field: { local_field_id: number; name: string };
  };
  year: InsuranceYear | null;
  counts: InsuranceCounts;
  sections: ClubInsuranceSection[];
  free_coverages: ClubInsuranceFreeCoverage[];
  reassignments: ClubInsuranceReassignment[];
};

// ─── B3 · GET /insurance/coverage/people ──────────────────────────────────────

export type InsurancePersonSearchResult = {
  user_id: string;
  name: string;
  picture: string | null;
  role_label: string;
  is_staff: boolean;
  status: InsurancePersonStatus;
  club: { club_id: number; name: string };
  section: { club_section_id: number; club_type_name: string };
};

// ─── B4 · /insurance/annual-config ────────────────────────────────────────────

export type InsuranceAnnualConfigClubType = {
  club_type_id: number;
  club_type_name: string;
  clubs_count: number;
  insurance_cycle_config_id: number | null;
  unit_cost: string | null;
  /** People covered through approved orders of that cycle. */
  paid_people_count: number;
};

export type InsuranceAnnualConfig = {
  local_field: { local_field_id: number; name: string };
  year: InsuranceYear | null;
  purchase_deadline: string | null;
  deadline_locked: boolean;
  timezone: string;
  club_types: InsuranceAnnualConfigClubType[];
  has_payment_instructions: boolean;
  /** More than one active annual cycle for the same (year, club type). */
  multiple_products: boolean;
};

export type SaveInsuranceAnnualConfigInput = {
  /** `YYYY-MM-DD`. */
  purchase_deadline: string;
  prices: Array<{ club_type_id: number; unit_cost: number }>;
};

export const INSURANCE_DEADLINE_LOCKED_CODE = "INSURANCE_CYCLE_DEADLINE_LOCKED";
export const INSURANCE_NO_YEAR_CODE = "INSURANCE_ANNUAL_CONFIG_NO_YEAR";

// ─── Calls ────────────────────────────────────────────────────────────────────

function withLocalField(path: string, localFieldId?: number | null): string {
  return localFieldId == null
    ? path
    : `${path}?local_field_id=${encodeURIComponent(String(localFieldId))}`;
}

export async function getInsuranceCoverage(
  localFieldId?: number | null,
): Promise<InsuranceCoverage> {
  const payload = await apiRequest<unknown>(
    withLocalField("/insurance/coverage", localFieldId),
  );
  return unwrapApiData<InsuranceCoverage>(payload);
}

export async function getClubInsuranceOverview(
  clubId: number,
): Promise<ClubInsuranceOverview> {
  const payload = await apiRequest<unknown>(
    `/clubs/${clubId}/insurance/overview`,
  );
  return unwrapApiData<ClubInsuranceOverview>(payload);
}

export async function searchInsurancePeople(
  search: string,
  localFieldId?: number | null,
): Promise<InsurancePersonSearchResult[]> {
  const params: Record<string, string | number> = { search };
  if (localFieldId != null) params.local_field_id = localFieldId;
  const payload = await apiRequest<unknown>("/insurance/coverage/people", {
    params,
  });
  return unwrapApiData<InsurancePersonSearchResult[]>(payload);
}

export async function getInsuranceAnnualConfig(
  localFieldId?: number | null,
): Promise<InsuranceAnnualConfig> {
  const payload = await apiRequest<unknown>(
    withLocalField("/insurance/annual-config", localFieldId),
  );
  return unwrapApiData<InsuranceAnnualConfig>(payload);
}

export async function saveInsuranceAnnualConfig(
  input: SaveInsuranceAnnualConfigInput,
  localFieldId?: number | null,
): Promise<InsuranceAnnualConfig> {
  const payload = await apiRequest<unknown>(
    withLocalField("/insurance/annual-config", localFieldId),
    { method: "PUT", body: input },
  );
  return unwrapApiData<InsuranceAnnualConfig>(payload);
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────

/** People in an order that is not covered yet: waiting payment, in review or rejected. */
export function processCount(
  counts: Pick<InsuranceCounts, "in_order" | "in_review" | "proof_rejected">,
): number {
  return counts.in_order + counts.in_review + counts.proof_rejected;
}

/** Whole percent of covered people; 0 when nobody is registered. */
export function coveredPct(
  counts: Pick<InsuranceCounts, "total" | "covered">,
): number {
  return counts.total > 0 ? Math.round((counts.covered / counts.total) * 100) : 0;
}

/**
 * The one exception a club or a field asks for. The panel turns `kind` into
 * words and `tone` into the chip; `types` names the club types when only some
 * of them are involved.
 */
export type CoverageMarkKind =
  | "no_price"
  | "no_instructions"
  | "proof_rejected"
  | "nobody_covered"
  | "free_unused";

export type CoverageMark = {
  kind: CoverageMarkKind;
  tone: "warning" | "error" | "info";
  /** `no_price`: club types without price. Empty array means «all of them». */
  types: string[];
  /** `proof_rejected` / `free_unused`: how many. */
  count: number;
};

/** «Qué pide» of a club row. Priority: no price, proof rejected, nobody covered, free unused. */
export function clubMark(
  club: Pick<InsuranceCoverageClub, "sections" | "counts">,
): CoverageMark | null {
  const missing = club.sections.filter((section) => !section.has_price);
  if (missing.length > 0) {
    return {
      kind: "no_price",
      tone: "warning",
      types:
        missing.length === club.sections.length
          ? []
          : [...new Set(missing.map((section) => section.club_type_name))],
      count: missing.length,
    };
  }
  const { counts } = club;
  if (counts.proof_rejected > 0) {
    return { kind: "proof_rejected", tone: "error", types: [], count: counts.proof_rejected };
  }
  if (counts.total > 0 && counts.covered === 0) {
    return { kind: "nobody_covered", tone: "warning", types: [], count: counts.total };
  }
  if (counts.free > 0 && counts.uninsured > 0) {
    return { kind: "free_unused", tone: "info", types: [], count: counts.free };
  }
  return null;
}

/** «Qué pide» of a field row. Priority: no price, no instructions, proof rejected, nobody covered. */
export function fieldMark(
  field: Pick<
    InsuranceCoverageField,
    "prices" | "counts" | "has_payment_instructions"
  >,
): CoverageMark | null {
  const withClubs = field.prices.filter((price) => price.clubs_count > 0);
  const missing = withClubs.filter((price) => price.unit_cost === null);
  if (missing.length > 0) {
    return {
      kind: "no_price",
      tone: "warning",
      types:
        missing.length === withClubs.length
          ? []
          : missing.map((price) => price.club_type_name),
      count: missing.length,
    };
  }
  if (!field.has_payment_instructions) {
    return { kind: "no_instructions", tone: "warning", types: [], count: 0 };
  }
  const { counts } = field;
  if (counts.proof_rejected > 0) {
    return { kind: "proof_rejected", tone: "error", types: [], count: counts.proof_rejected };
  }
  if (counts.total > 0 && counts.covered === 0) {
    return { kind: "nobody_covered", tone: "warning", types: [], count: counts.total };
  }
  return null;
}
