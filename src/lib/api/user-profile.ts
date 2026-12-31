import { apiRequestFromClient } from "@/lib/api/client";
import {
  isSeverityLevel,
  DEFAULT_SEVERITY,
  type AllergyEntry,
  type BloodTypeValue,
  type DiseaseEntry,
  type MedicineEntry,
  type StoredAllergy,
  type StoredDisease,
  type StoredMedicine,
} from "@/lib/users/health-payload";
import type { PersonalPatch } from "@/lib/users/personal-form";

/** Client-side calls of the profile editors (`/users/:id`, health sets, catalogs). */

export type UpdateUserProfilePayload = PersonalPatch & { blood?: BloodTypeValue };

/** `isOther`: the entry whose text the person writes (allergies and medicines). */
export type HealthCatalogItem = { id: number; name: string; isOther?: boolean };
export type HealthCatalogs = {
  allergies: HealthCatalogItem[];
  diseases: HealthCatalogItem[];
  medicines: HealthCatalogItem[];
};

export type StoredHealth = {
  allergies: StoredAllergy[];
  diseases: StoredDisease[];
  medicines: StoredMedicine[];
};

function rowsOf(payload: unknown): Record<string, unknown>[] {
  const list =
    Array.isArray(payload)
      ? payload
      : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
        ? (payload as { data: unknown[] }).data
        : [];
  return list.filter(
    (row): row is Record<string, unknown> => Boolean(row) && typeof row === "object",
  );
}

function toId(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function toText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function toCatalog(payload: unknown, idKey: string): HealthCatalogItem[] {
  return rowsOf(payload).flatMap((row) => {
    const id = toId(row[idKey]);
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (id === null || !name) return [];
    return [row.is_other === true ? { id, name, isOther: true } : { id, name }];
  });
}

/**
 * PATCH /users/:userId (`UpdateUserDto`, `users:update_profile`). Blood type
 * travels here too (`blood`, enum `blood_type`).
 */
export async function updateUserProfileFromClient(
  userId: string,
  payload: UpdateUserProfilePayload,
): Promise<void> {
  await apiRequestFromClient<unknown>(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: payload,
  });
}

/** GET /catalogs/allergies|diseases|medicines: active entries for a picker. */
export async function listHealthCatalogsFromClient(): Promise<HealthCatalogs> {
  const [allergies, diseases, medicines] = await Promise.all([
    apiRequestFromClient<unknown>("/catalogs/allergies"),
    apiRequestFromClient<unknown>("/catalogs/diseases"),
    apiRequestFromClient<unknown>("/catalogs/medicines"),
  ]);
  return {
    allergies: toCatalog(allergies, "allergy_id"),
    diseases: toCatalog(diseases, "disease_id"),
    medicines: toCatalog(medicines, "medicine_id"),
  };
}

/**
 * GET /users/:userId/allergies|diseases|medicines: what is stored today, with
 * the severity, year and dose the editor does not show but must send back.
 */
export async function getUserHealthFromClient(userId: string): Promise<StoredHealth> {
  const base = `/users/${encodeURIComponent(userId)}`;
  const [allergies, diseases, medicines] = await Promise.all([
    apiRequestFromClient<unknown>(`${base}/allergies`),
    apiRequestFromClient<unknown>(`${base}/diseases`),
    apiRequestFromClient<unknown>(`${base}/medicines`),
  ]);
  return {
    allergies: rowsOf(allergies).flatMap((row) => {
      const id = toId(row.allergy_id);
      return id === null
        ? []
        : [{ allergy_id: id, severity: isSeverityLevel(row.severity) ? row.severity : DEFAULT_SEVERITY, other_text: toText(row.other_text) }];
    }),
    diseases: rowsOf(diseases).flatMap((row) => {
      const id = toId(row.disease_id);
      return id === null
        ? []
        : [{ disease_id: id, since_year: toId(row.since_year) }];
    }),
    medicines: rowsOf(medicines).flatMap((row) => {
      const id = toId(row.medicine_id);
      return id === null
        ? []
        : [{ medicine_id: id, dose: toText(row.dose), other_text: toText(row.other_text) }];
    }),
  };
}

/** PUT /users/:userId/allergies: replaces the active set (`{ allergies: [{ id, severity }] }`). */
export async function saveUserAllergiesFromClient(
  userId: string,
  body: { allergies: AllergyEntry[] },
): Promise<void> {
  await apiRequestFromClient<unknown>(`/users/${encodeURIComponent(userId)}/allergies`, {
    method: "PUT",
    body,
  });
}

/** PUT /users/:userId/diseases: replaces the active set (`{ diseases: [{ id, since_year? }] }`). */
export async function saveUserDiseasesFromClient(
  userId: string,
  body: { diseases: DiseaseEntry[] },
): Promise<void> {
  await apiRequestFromClient<unknown>(`/users/${encodeURIComponent(userId)}/diseases`, {
    method: "PUT",
    body,
  });
}

/** PUT /users/:userId/medicines: replaces the active set (`{ medicines: [{ id, dose? }] }`). */
export async function saveUserMedicinesFromClient(
  userId: string,
  body: { medicines: MedicineEntry[] },
): Promise<void> {
  await apiRequestFromClient<unknown>(`/users/${encodeURIComponent(userId)}/medicines`, {
    method: "PUT",
    body,
  });
}
