"use client";

import { useTranslations } from "next-intl";

import { getActionErrorMessage } from "@/lib/api/action-error";
import { extractCoordinationConflictReason } from "@/lib/api/coordination";

/** Every `reason` the coordination API sends, with its own words. */
export const COORDINATION_ERROR_REASONS = [
  "zone_name_taken",
  "zone_inactive",
  "general_slot_taken",
  "zone_type_slot_taken",
  "section_slot_taken",
  "user_local_field_mismatch",
  "assignment_already_ended",
  "district_local_field_mismatch",
  "zone_local_field_mismatch",
  "section_local_field_mismatch",
  "invalid_date_range",
  "district_already_in_active_zone",
  "director_coordinator_same_section_conflict",
  "user_missing_coordinator_role",
  "invalid_coordinator_assignment_shape",
] as const;

export type CoordinationErrorReason = (typeof COORDINATION_ERROR_REASONS)[number];

export function isKnownCoordinationReason(reason: string | null): reason is CoordinationErrorReason {
  return reason !== null && (COORDINATION_ERROR_REASONS as readonly string[]).includes(reason);
}

/** A slot-taken 409: the dialog reloads the field so the holder and «Reemplazar» show up. */
export function isSlotTakenReason(reason: string | null): boolean {
  return reason === "general_slot_taken" || reason === "zone_type_slot_taken" || reason === "section_slot_taken";
}

/** Message of a failed write: the reason's own words; only the unexpected falls back to the API text or the generic one. */
export function useCoordinationErrorMessage() {
  const t = useTranslations("coordination.errors");
  return (error: unknown): string => {
    const reason = extractCoordinationConflictReason(error);
    if (isKnownCoordinationReason(reason)) return t(reason);
    return getActionErrorMessage(error, t("generic"));
  };
}
