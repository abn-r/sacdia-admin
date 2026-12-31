"use server";

import { catalogActionText, catalogValidationText } from "@/lib/catalogs/action-messages";

import { revalidatePath } from "next/cache";
import { getActionErrorMessage } from "@/lib/api/action-error";
import {
  createAdminHonorCategory,
  deleteAdminHonorCategory,
  updateAdminHonorCategory,
} from "@/lib/api/admin-honor-categories";
import { honorCategoryFormSchema } from "@/lib/catalogs/honor-categories/schema";
import { canCapability } from "@/lib/auth/screen-catalog";
import { extractCatalogConflict, type CatalogConflict } from "@/lib/catalogs/conflict";
import { requireAdminUser } from "@/lib/auth/session";
import { readFormTranslations } from "@/lib/catalogs/translations";

const REVALIDATE_PATH = "/dashboard/catalogs/honor-categories";

export type HonorCategoryActionState = {
  ok?: boolean;
  error?: string;
  /** Set when the API refused a status change with an in-use guard (409), with the dependants count. */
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
  const description = readString(formData, "description");
  const parsed = honorCategoryFormSchema.safeParse({
    name: readString(formData, "name"),
    description: description || undefined,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    throw new Error(await catalogValidationText(firstIssue));
  }

  return parsed.data;
}

export async function createHonorCategoryAction(
  _prev: HonorCategoryActionState,
  formData: FormData,
): Promise<HonorCategoryActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-honor-categories", "create")) {
      return { error: await catalogActionText("honor-categories", "noPermissionCreate") };
    }

    const values = await parseFormData(formData);
    const translations = readFormTranslations(formData, ["name", "description"], "create");
    await createAdminHonorCategory({ ...values, ...(translations?.length ? { translations } : {}) });

    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    return {
      error: getActionErrorMessage(error, await catalogActionText("honor-categories", "createFailed"), {
        endpointLabel: "POST /admin/honor-categories",
      }),
    };
  }
}

export async function updateHonorCategoryAction(
  _prev: HonorCategoryActionState,
  formData: FormData,
): Promise<HonorCategoryActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-honor-categories", "update")) {
      return { error: await catalogActionText("honor-categories", "noPermissionUpdate") };
    }

    const honorCategoryId = readPositiveInt(formData, "honor_category_id");
    if (!honorCategoryId) {
      return { error: await catalogActionText("honor-categories", "invalidId") };
    }

    const values = await parseFormData(formData);
    const translations = readFormTranslations(formData, ["name", "description"], "update");
    await updateAdminHonorCategory(honorCategoryId, { ...values, ...(translations ? { translations } : {}) });

    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    return {
      error: getActionErrorMessage(error, await catalogActionText("honor-categories", "updateFailed"), {
        endpointLabel: "PATCH /admin/honor-categories/:id",
      }),
    };
  }
}

export async function deleteHonorCategoryAction(
  honorCategoryId: number,
): Promise<HonorCategoryActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-honor-categories", "delete")) {
      return { error: await catalogActionText("honor-categories", "noPermissionDelete") };
    }

    if (!Number.isFinite(honorCategoryId) || honorCategoryId <= 0) {
      return { error: await catalogActionText("honor-categories", "invalidId") };
    }

    await deleteAdminHonorCategory(honorCategoryId);
    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    const conflict = extractCatalogConflict(error);
    return {
      error: getActionErrorMessage(error, await catalogActionText("honor-categories", "deleteFailed"), {
        endpointLabel: "DELETE /admin/honor-categories/:id",
      }),
      ...(conflict ? { conflict } : {}),
    };
  }
}

/** Reactivates a row (`PATCH { active: true }`); only the delete capability can change the status. */
export async function reactivateHonorCategoryAction(honorCategoryId: number): Promise<HonorCategoryActionState> {
  try {
    const user = await requireAdminUser();
    if (!canCapability(user, "catalogs-honor-categories", "delete")) {
      return { error: await catalogActionText("honor-categories", "noPermissionDelete") };
    }

    if (!Number.isFinite(honorCategoryId) || honorCategoryId <= 0) {
      return { error: await catalogActionText("honor-categories", "invalidId") };
    }

    await updateAdminHonorCategory(honorCategoryId, { active: true });
    revalidatePath(REVALIDATE_PATH);
    return { ok: true };
  } catch (error) {
    const conflict = extractCatalogConflict(error);
    return {
      error: getActionErrorMessage(error, await catalogActionText("honor-categories", "updateFailed"), {
        endpointLabel: "PATCH /admin/honor-categories/:id",
      }),
      ...(conflict ? { conflict } : {}),
    };
  }
}
