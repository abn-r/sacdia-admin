"use server";

import { catalogActionText, catalogValidationText } from "@/lib/catalogs/action-messages";

import { revalidatePath } from "next/cache";
import { getActionErrorMessage } from "@/lib/api/action-error";
import {
  createAdminDistrict,
  deleteAdminDistrict,
  updateAdminDistrict,
} from "@/lib/api/admin-districts";
import { districtFormSchema } from "@/lib/catalogs/districts/schema";
import { readNameTranslations } from "@/lib/catalogs/territory/form-data";
import { extractCatalogConflict, type CatalogConflict } from "@/lib/catalogs/conflict";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

const REVALIDATE_PATH = "/dashboard/catalogs/territory";

export type DistrictActionState = {
  ok?: boolean;
  error?: string;
  /** Set when the API refused a status change with one of the territory guards. */
  conflict?: CatalogConflict;
};

function readString(formData: FormData, field: string) {
  return String(formData.get(field) ?? "").trim();
}

function readPositiveInt(formData: FormData, field: string) {
  const value = Number(readString(formData, field));
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : null;
}

async function parseFormData(formData: FormData) {
  const parsed = districtFormSchema.safeParse({
    name: readString(formData, "name"),
    local_field_id: readPositiveInt(formData, "local_field_id"),
    translations: readNameTranslations(formData),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    throw new Error(await catalogValidationText(firstIssue));
  }

  return parsed.data;
}

export async function createDistrictAction(
  _prev: DistrictActionState,
  formData: FormData,
): Promise<DistrictActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-districts", "create")) {
      return { error: await catalogActionText("districts", "noPermissionCreate") };
    }

    const values = await parseFormData(formData);
    await createAdminDistrict({ ...values, active: true });

    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    return {
      error: getActionErrorMessage(error, await catalogActionText("districts", "createFailed"), {
        endpointLabel: "POST /admin/districts",
      }),
    };
  }
}

export async function updateDistrictAction(
  _prev: DistrictActionState,
  formData: FormData,
): Promise<DistrictActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-districts", "update")) {
      return { error: await catalogActionText("districts", "noPermissionUpdate") };
    }

    const districtId = readPositiveInt(formData, "district_id");
    if (!districtId) {
      return { error: await catalogActionText("districts", "invalidId") };
    }

    const values = await parseFormData(formData);
    await updateAdminDistrict(districtId, values);

    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    return {
      error: getActionErrorMessage(error, await catalogActionText("districts", "updateFailed"), {
        endpointLabel: "PATCH /admin/districts/:id",
      }),
    };
  }
}

export async function deleteDistrictAction(districtId: number): Promise<DistrictActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-districts", "delete")) {
      return { error: await catalogActionText("districts", "noPermissionDelete") };
    }

    if (!Number.isFinite(districtId) || districtId <= 0) {
      return { error: await catalogActionText("districts", "invalidId") };
    }

    await deleteAdminDistrict(districtId);
    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    const conflict = extractCatalogConflict(error);
    return {
      error: getActionErrorMessage(error, await catalogActionText("districts", "deleteFailed"), {
        endpointLabel: "DELETE /admin/districts/:id",
      }),
      ...(conflict ? { conflict } : {}),
    };
  }
}

/** Reactivates a row: the API refuses (409) when its parent is still inactive. */
export async function reactivateDistrictAction(districtId: number): Promise<DistrictActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-districts", "delete")) {
      return { error: await catalogActionText("districts", "noPermissionDelete") };
    }

    if (!Number.isFinite(districtId) || districtId <= 0) {
      return { error: await catalogActionText("districts", "invalidId") };
    }

    await updateAdminDistrict(districtId, { active: true });
    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    const conflict = extractCatalogConflict(error);
    return {
      error: getActionErrorMessage(error, await catalogActionText("districts", "updateFailed"), {
        endpointLabel: "PATCH /admin/districts/:id",
      }),
      ...(conflict ? { conflict } : {}),
    };
  }
}
