/**
 * Payloads of `PUT /users/:id/allergies|diseases|medicines`. The endpoints
 * REPLACE the active set, and each entry carries data the form does not edit
 * (severity, year since, dose), so an entry that stays selected must send its
 * stored value back or the save would wipe it. The legacy `{ allergy_ids: [] }`
 * form is rejected with 400.
 */

export const SEVERITY_LEVELS = ["leve", "media", "alta"] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];
/** Severity the backend requires for an allergy picked for the first time. */
export const DEFAULT_SEVERITY: SeverityLevel = "leve";

export type StoredAllergy = { allergy_id: number; severity: SeverityLevel };
export type StoredDisease = { disease_id: number; since_year: number | null };
export type StoredMedicine = { medicine_id: number; dose: string | null };

export type AllergyEntry = { id: number; severity: SeverityLevel };
export type DiseaseEntry = { id: number; since_year?: number };
export type MedicineEntry = { id: number; dose?: string };

export function isSeverityLevel(value: unknown): value is SeverityLevel {
  return typeof value === "string" && (SEVERITY_LEVELS as readonly string[]).includes(value);
}

/** Selected ids in order, one entry per id (the backend keeps the last duplicate). */
function uniqueIds(ids: readonly number[]): number[] {
  return [...new Set(ids)];
}

/**
 * `severityById` holds what the admin chose in this session; a stored value
 * wins over the default for an allergy that was already there.
 */
export function buildAllergiesPayload(
  selectedIds: readonly number[],
  stored: readonly StoredAllergy[],
  severityById: Readonly<Record<number, SeverityLevel>> = {},
): { allergies: AllergyEntry[] } {
  const current = new Map(stored.map((row) => [row.allergy_id, row.severity]));
  return {
    allergies: uniqueIds(selectedIds).map((id) => ({
      id,
      severity: severityById[id] ?? current.get(id) ?? DEFAULT_SEVERITY,
    })),
  };
}

export function buildDiseasesPayload(
  selectedIds: readonly number[],
  stored: readonly StoredDisease[],
): { diseases: DiseaseEntry[] } {
  const current = new Map(stored.map((row) => [row.disease_id, row.since_year]));
  return {
    diseases: uniqueIds(selectedIds).map((id) => {
      const since = current.get(id);
      return typeof since === "number" ? { id, since_year: since } : { id };
    }),
  };
}

export function buildMedicinesPayload(
  selectedIds: readonly number[],
  stored: readonly StoredMedicine[],
): { medicines: MedicineEntry[] } {
  const current = new Map(stored.map((row) => [row.medicine_id, row.dose]));
  return {
    medicines: uniqueIds(selectedIds).map((id) => {
      const dose = current.get(id);
      return typeof dose === "string" && dose.trim() !== "" ? { id, dose } : { id };
    }),
  };
}

/** Same entries, whatever the order: used to skip a PUT that would change nothing. */
export function sameEntries<T extends { id: number }>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  const byId = new Map(a.map((entry) => [entry.id, JSON.stringify(entry)]));
  return b.every((entry) => byId.get(entry.id) === JSON.stringify(entry));
}

/** `blood_type` enum of the backend, with the label the person knows. */
export const BLOOD_TYPES = [
  { value: "O_POSITIVE", label: "O+" },
  { value: "O_NEGATIVE", label: "O-" },
  { value: "A_POSITIVE", label: "A+" },
  { value: "A_NEGATIVE", label: "A-" },
  { value: "B_POSITIVE", label: "B+" },
  { value: "B_NEGATIVE", label: "B-" },
  { value: "AB_POSITIVE", label: "AB+" },
  { value: "AB_NEGATIVE", label: "AB-" },
] as const;

export type BloodTypeValue = (typeof BLOOD_TYPES)[number]["value"];

/** The stored blood type as an enum value, or "" when unset or unknown. */
export function normalizeBloodType(raw: string | null | undefined): BloodTypeValue | "" {
  if (!raw) return "";
  const hit = BLOOD_TYPES.find((blood) => blood.value === raw || blood.label === raw);
  return hit ? hit.value : "";
}
