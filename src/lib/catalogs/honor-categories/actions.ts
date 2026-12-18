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
import {
  CATALOG_LOCALES,
  type CatalogTranslation,
} from "@/lib/types/catalog-translation";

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

function parseTranslations(formData: FormData): CatalogTranslation[] {
  const result: CatalogTranslation[] = [];

  for (const locale of CATALOG_LOCALES) {
    const name = readString(formData, `translation_${locale}_name`);
    const description = readString(formData, `translation_${locale}_description`);
    if (name || description) {
      result.push({
        locale,
        ...(name ? { name } : {}),
        ...(description ? { description } : {}),
      });
    }
  }

  return result;
}

async function parseFormData(formData: FormData) {
  const description = readString(formData, "description");
  const parsed = honorCategoryFormSchema.safeParse({
    name: readString(formData, "name"),
    description: description || undefined,
    translations: parseTranslations(formData),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    throw new Error(await catalogValidationText(firstIssue));
  }

  // Existing translations are not loaded into the form: only send them when the
  // admin edited a language tab, so saving the Spanish fields never wipes them.
  const { translations, ...rest } = parsed.data;
  return formData.get("translations_dirty") === "1" ? { ...rest, translations } : rest;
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
    await createAdminHonorCategory(values);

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
    await updateAdminHonorCategory(honorCategoryId, values);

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
