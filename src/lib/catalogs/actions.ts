"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getEntityConfig, type EntityKey } from "@/lib/catalogs/entities";
import {
  APP_ALERT_PARAM_DESCRIPTION,
  APP_ALERT_PARAM_TITLE,
  APP_ALERT_PARAM_TYPE,
  type AppAlertType,
} from "@/lib/ui/app-alert-params";
import {
  buildPayloadFromForm,
  collectCatalogFieldErrors,
  createEntityItem,
  deleteEntityItem,
  updateEntityItem,
} from "@/lib/catalogs/service";
import { requireAdminUser } from "@/lib/auth/session";
import { extractCatalogConflict, type CatalogConflict } from "@/lib/catalogs/conflict";
import { canCapability } from "@/lib/auth/screen-catalog";

type CatalogsTranslator = Awaited<ReturnType<typeof getTranslations<"catalogs">>>;

export type CatalogActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Status actions: it went through. */
  ok?: boolean;
  /** Status actions: the API refused with an in-use guard (409) and the dependants count. */
  conflict?: CatalogConflict;
};

function buildFieldErrors(
  t: CatalogsTranslator,
  config: ReturnType<typeof getEntityConfig>,
  formData: FormData,
) {
  if (!config) return {};
  return collectCatalogFieldErrors(
    config,
    formData,
    (label) => t("validation.field_required", { field: label }),
    (label) => t("validation.field_invalid", { field: label }),
  );
}

type RedirectAlert = {
  type: AppAlertType;
  title: string;
  description?: string;
};

/**
 * Screen of the catalog each entity mutates in. Every entity is listed so the
 * action gate (`canCapability(screen, create|update|delete)`) is the same one
 * the page uses for its buttons; an unmapped entity fails closed.
 */
const ENTITY_MUTATION_SCREEN: Record<EntityKey, string> = {
  countries: "catalogs-countries",
  unions: "catalogs-unions",
  "local-fields": "catalogs-local-fields",
  districts: "catalogs-districts",
  churches: "catalogs-churches",
  "relationship-types": "catalogs-relationship-types",
  allergies: "catalogs-allergies",
  diseases: "catalogs-diseases",
  medicines: "catalogs-medicines",
  "ecclesiastical-years": "catalogs-ecclesiastical-years",
  "club-types": "catalogs-club-types",
  "club-ideals": "catalogs-club-ideals",
  "activity-types": "catalogs-activity-types",
};

function catalogMutationDenied(
  user: Awaited<ReturnType<typeof requireAdminUser>>,
  entityKey: EntityKey,
  capabilityId: "create" | "update" | "delete",
): boolean {
  const screenId: string | undefined = ENTITY_MUTATION_SCREEN[entityKey];
  if (!screenId) {
    return true;
  }
  return !canCapability(user, screenId, capabilityId);
}

function withAlertRedirect(path: string, alert: RedirectAlert) {
  if (!path.startsWith("/")) {
    return path;
  }

  const hashIndex = path.indexOf("#");
  const cleanPath = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const queryIndex = cleanPath.indexOf("?");
  const pathname = queryIndex >= 0 ? cleanPath.slice(0, queryIndex) : cleanPath;
  const rawQuery = queryIndex >= 0 ? cleanPath.slice(queryIndex + 1) : "";
  const params = new URLSearchParams(rawQuery);

  params.set(APP_ALERT_PARAM_TYPE, alert.type);
  params.set(APP_ALERT_PARAM_TITLE, alert.title);
  if (alert.description) {
    params.set(APP_ALERT_PARAM_DESCRIPTION, alert.description);
  } else {
    params.delete(APP_ALERT_PARAM_DESCRIPTION);
  }

  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}

type LooseTranslator = {
  (key: string, values?: Record<string, string | number>): string;
  has: (key: string) => boolean;
};

/** «Alergia creada» / «Año eclesiástico actualizado» from the catalog's words; the generic copy when it has none. */
async function savedAlert(
  entityKey: EntityKey,
  mode: "create" | "update",
  t: CatalogsTranslator,
): Promise<{ type: AppAlertType; title: string; description?: string }> {
  const words = (await getTranslations("catalogs.words")) as unknown as LooseTranslator;
  if (words.has(`${entityKey}.one`)) {
    const locale = await getLocale();
    const status = (await getTranslations("catalogs.status")) as unknown as LooseTranslator;
    const one = words(`${entityKey}.one`);
    return {
      type: "success",
      title: status(mode === "create" ? "createdToast" : "updatedToast", {
        name: one.charAt(0).toLocaleUpperCase(locale) + one.slice(1),
        gender: words.has(`${entityKey}.gender`) ? words(`${entityKey}.gender`) : "m",
      }),
    };
  }
  return {
    type: "success",
    title: t(mode === "create" ? "success.op_create_title" : "success.op_update_title"),
    description: t(mode === "create" ? "success.op_create_description" : "success.op_update_description"),
  };
}

function getErrorMessage(t: CatalogsTranslator, error: unknown, fallbackKey: Parameters<CatalogsTranslator>[0]) {
  return error instanceof Error ? error.message : t(fallbackKey);
}

export async function createCatalogItemAction(
  entityKey: EntityKey,
  redirectTo: string,
  _: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  const user = await requireAdminUser();
  const t = await getTranslations("catalogs");

  const config = getEntityConfig(entityKey);

  if (!config) {
    return { error: t("errors.entity_not_supported") };
  }

  if (config.allowMutations === false) {
    return { error: t("errors.read_only_catalog") };
  }

  if (catalogMutationDenied(user, entityKey, "create")) {
    return { error: t("errors.forbidden_mutation") };
  }

  const fieldErrors = buildFieldErrors(t, config, formData);
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  try {
    const payload = buildPayloadFromForm(config, formData);
    await createEntityItem(entityKey, payload);
  } catch (error) {
    return {
      error: getErrorMessage(t, error, "errors.op_create_failed"),
    };
  }

  revalidatePath(config.routeBase);
  redirect(withAlertRedirect(redirectTo, await savedAlert(entityKey, "create", t)));
}

export async function updateCatalogItemAction(
  entityKey: EntityKey,
  id: number | string,
  redirectTo: string,
  _: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  const user = await requireAdminUser();
  const t = await getTranslations("catalogs");

  const config = getEntityConfig(entityKey);

  if (!config) {
    return { error: t("errors.entity_not_supported") };
  }

  if (config.allowMutations === false) {
    return { error: t("errors.read_only_catalog") };
  }

  if (catalogMutationDenied(user, entityKey, "update")) {
    return { error: t("errors.forbidden_mutation") };
  }

  const fieldErrors = buildFieldErrors(t, config, formData);
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  try {
    const payload = buildPayloadFromForm(config, formData);
    await updateEntityItem(entityKey, id, payload);
  } catch (error) {
    return {
      error: getErrorMessage(t, error, "errors.op_update_failed"),
    };
  }

  revalidatePath(config.routeBase);
  redirect(withAlertRedirect(redirectTo, await savedAlert(entityKey, "update", t)));
}

/**
 * Deactivates a row (`DELETE`, soft). Answers instead of redirecting so the
 * list can show the «No se puede desactivar» dialog with the dependants count
 * when the API refuses (409).
 */
export async function deactivateCatalogItemAction(
  entityKey: EntityKey,
  id: number | string,
): Promise<CatalogActionState> {
  const user = await requireAdminUser();
  const t = await getTranslations("catalogs");

  const config = getEntityConfig(entityKey);
  if (!config || String(id).trim() === "") {
    return { error: t("validation.delete_target_not_identified") };
  }
  if (config.allowMutations === false) {
    return { error: t("errors.read_only_catalog") };
  }
  if (catalogMutationDenied(user, entityKey, "delete")) {
    return { error: t("errors.forbidden_mutation") };
  }

  try {
    await deleteEntityItem(entityKey, id);
  } catch (error) {
    const conflict = extractCatalogConflict(error);
    return {
      error: getErrorMessage(t, error, "errors.op_delete_failed"),
      ...(conflict ? { conflict } : {}),
    };
  }

  revalidatePath(config.routeBase);
  return { ok: true };
}

/** Reactivates a row (`PATCH { active: true }`); only the delete capability can change the status. */
export async function reactivateCatalogItemAction(
  entityKey: EntityKey,
  id: number | string,
): Promise<CatalogActionState> {
  const user = await requireAdminUser();
  const t = await getTranslations("catalogs");

  const config = getEntityConfig(entityKey);
  if (!config || String(id).trim() === "") {
    return { error: t("validation.delete_target_not_identified") };
  }
  if (config.allowMutations === false) {
    return { error: t("errors.read_only_catalog") };
  }
  if (catalogMutationDenied(user, entityKey, "delete")) {
    return { error: t("errors.forbidden_mutation") };
  }

  try {
    await updateEntityItem(entityKey, id, { active: true });
  } catch (error) {
    return { error: getErrorMessage(t, error, "errors.op_update_failed") };
  }

  revalidatePath(config.routeBase);
  return { ok: true };
}
