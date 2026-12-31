import { apiRequestFromClient } from "@/lib/api/client";

// ─── Types ────────────────────────────────────────────────────────────────────

export type InsuranceType =
  | "GENERAL_ACTIVITIES"
  | "CAMPOREE"
  | "HIGH_RISK";

export type InsuranceRecord = {
  insurance_id: number;
  insurance_type: InsuranceType | null;
  policy_number: string | null;
  provider: string | null;
  start_date: string | null;
  end_date: string | null;
  coverage_amount: number | null;
  active: boolean | null;
  evidence_file_url: string | null;
  evidence_file_name: string | null;
  created_at: string | null;
  modified_at: string | null;
  created_by_name: string | null;
  modified_by_name: string | null;
};

// ─── People of the annual model ──────────────────────────────────────────

export type InsurancePersonStatus =
  | "covered"
  | "in_order"
  | "in_review"
  | "proof_rejected"
  | "uninsured";

export type InsuranceCoverageSource =
  | "paid_here"
  | "paid_elsewhere"
  | "reassigned";

export type InsuranceOverviewCoverage = {
  source: InsuranceCoverageSource;
  paid_in_section_name: string | null;
  paid_in_club_name: string | null;
  order_folio: string | null;
  approved_at: string | null;
  valid_until: string | null;
  reassigned_from_name: string | null;
  reassigned_by_name: string | null;
  reassigned_at: string | null;
  /** Of the confirmed purchase; null for legacy coverages. Absent on older API builds. */
  classification?: "ORDINARY" | "EXTRAORDINARY" | null;
};

export type InsuranceOverviewActiveOrder = {
  order_id: string;
  folio: string;
  status: string;
  expires_at: string | null;
  /** When the proof was uploaded. Absent on older API builds. */
  proof_submitted_at?: string | null;
};

export type InsuranceOverviewPerson = {
  user_id: string;
  name: string | null;
  picture: string | null;
  role_label: string | null;
  is_staff: boolean;
  status: InsurancePersonStatus;
  coverage: InsuranceOverviewCoverage | null;
  active_order: InsuranceOverviewActiveOrder | null;
};

// ─── Member insurance record (camporee registration auto-fill) ────────────────

export async function getMemberInsuranceFromClient(
  memberId: string,
): Promise<InsuranceRecord | null> {
  const payload = await apiRequestFromClient<{
    status: string;
    data: InsuranceRecord | null;
  }>(`/users/${memberId}/insurance`);
  return payload?.data ?? null;
}
