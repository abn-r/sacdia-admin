"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getActionErrorMessage } from "@/lib/api/action-error";
import { unwrapApiData } from "@/lib/api/unwrap";
import {
  listAchievementsAdmin,
  createAchievementCategory,
  updateAchievementCategory,
  deleteAchievementCategory,
  createAchievement,
  updateAchievement,
  deleteAchievement,
  triggerRetroactiveEvaluation,
  type AchievementCategoryPayload,
  type AchievementPayload,
  type AchievementType,
  type AchievementTier,
  type AchievementScope,
  type AchievementCriteria,
} from "@/lib/api/achievements";
import { requireCapability } from "@/lib/auth/require-capability";

type AchievementsTranslator = Awaited<
  ReturnType<typeof getTranslations<"achievements">>
>;

const ACHIEVEMENTS_PATH = "/dashboard/configuration/achievements";

export type AchievementActionState = {
  /** True when the mutation succeeded; the client shows the toast and closes the form. */
  ok?: boolean;
  /** Id of the achievement the mutation created or changed (the form uploads the badge image with it). */
  achievementId?: number;
  error?: string;
  /** HTML `name` of the form input the error belongs to. */
  field?: string;
};

/** Validation failure tied to a form input, so the form can jump to its step. */
class AchievementFieldError extends Error {
  constructor(
    message: string,
    readonly field: string,
  ) {
    super(message);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readString(formData: FormData, fieldName: string): string {
  return String(formData.get(fieldName) ?? "").trim();
}

function parseBool(formData: FormData, fieldName: string): boolean {
  const val = formData.get(fieldName);
  return val === "on" || val === "true";
}

function parsePositiveNumber(formData: FormData, fieldName: string): number | null {
  const raw = readString(formData, fieldName);
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.floor(parsed);
}

function parseNumber(formData: FormData, fieldName: string): number | null {
  const raw = readString(formData, fieldName);
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

function hasItems(payload: unknown): boolean {
  const data = unwrapApiData<unknown>(payload);
  if (Array.isArray(data)) return data.length > 0;
  if (data && typeof data === "object") {
    const inner = (data as { data?: unknown; items?: unknown }).data ?? (data as { items?: unknown }).items;
    if (Array.isArray(inner)) return inner.length > 0;
  }
  return false;
}

// ─── Category Actions ─────────────────────────────────────────────────────────

function buildCategoryPayload(
  t: AchievementsTranslator,
  formData: FormData,
): AchievementCategoryPayload {
  const name = readString(formData, "name");
  if (!name) throw new Error(t("validation.category_name_required"));

  const display_order = parseNumber(formData, "display_order");

  return {
    name,
    description: readString(formData, "description") || undefined,
    icon: readString(formData, "icon") || undefined,
    display_order: display_order !== null ? display_order : undefined,
    active: formData.has("active") ? parseBool(formData, "active") : true,
  };
}

export async function createAchievementCategoryAction(
  _: AchievementActionState,
  formData: FormData,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  try {
    const payload = buildCategoryPayload(t, formData);
    await createAchievementCategory(payload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.create_category_failed"), {
        endpointLabel: "/achievement-categories",
      }),
    };
  }

  revalidatePath(ACHIEVEMENTS_PATH);
  return { ok: true };
}

export async function updateAchievementCategoryAction(
  _: AchievementActionState,
  formData: FormData,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  const categoryId = parsePositiveNumber(formData, "id");
  if (!categoryId) return { error: t("validation.category_edit_not_identified") };

  try {
    const payload = buildCategoryPayload(t, formData);
    await updateAchievementCategory(categoryId, payload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.update_category_failed"), {
        endpointLabel: `/achievement-categories/${categoryId}`,
      }),
    };
  }

  revalidatePath(ACHIEVEMENTS_PATH);
  return { ok: true };
}

export async function deleteAchievementCategoryAction(
  _: AchievementActionState,
  formData: FormData,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  const categoryId = parsePositiveNumber(formData, "id");
  if (!categoryId) return { error: t("validation.category_delete_not_identified") };

  try {
    // A category with active achievements cannot go: its members would lose their group in the app.
    const active = await listAchievementsAdmin({ categoryId, active: true, limit: 1 });
    if (hasItems(active)) return { error: t("errors.category_has_active") };
    await deleteAchievementCategory(categoryId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.delete_category_failed"), {
        endpointLabel: `/achievement-categories/${categoryId}`,
      }),
    };
  }

  revalidatePath(ACHIEVEMENTS_PATH);
  return { ok: true };
}

// ─── Achievement Actions ──────────────────────────────────────────────────────

function buildAchievementPayload(
  t: AchievementsTranslator,
  formData: FormData,
): AchievementPayload {
  const name = readString(formData, "name");
  if (!name) throw new AchievementFieldError(t("validation.achievement_name_required"), "name");

  const type = readString(formData, "type") as AchievementType;
  if (!type) throw new AchievementFieldError(t("validation.type_required"), "type");

  const tier = readString(formData, "tier") as AchievementTier;
  if (!tier) throw new AchievementFieldError(t("validation.tier_required"), "tier");

  // The form no longer shows the scope (it had no effect); the API still requires one.
  const scope = (readString(formData, "scope") || "GLOBAL") as AchievementScope;

  const points = parsePositiveNumber(formData, "points");
  if (points === null) throw new AchievementFieldError(t("validation.points_positive"), "points");

  const criteriaRaw = readString(formData, "criteria");
  let criteria: AchievementCriteria;
  try {
    criteria = JSON.parse(criteriaRaw) as AchievementCriteria;
  } catch {
    throw new AchievementFieldError(t("validation.criteria_invalid"), "criteria");
  }

  const category_id = parsePositiveNumber(formData, "category_id");
  const prerequisite_id = parsePositiveNumber(formData, "prerequisite_id");
  const max_repeats = parsePositiveNumber(formData, "max_repeats");
  const repeatable = parseBool(formData, "repeatable");

  return {
    name,
    description: readString(formData, "description") || undefined,
    type,
    tier,
    scope,
    points,
    criteria,
    secret: parseBool(formData, "secret"),
    repeatable,
    max_repeats: repeatable && max_repeats ? max_repeats : undefined,
    category_id: category_id ?? undefined,
    // The form always posts the field; empty means «Nada antes», so the API must clear it.
    prerequisite_id: formData.has("prerequisite_id") ? (prerequisite_id ?? null) : undefined,
    active: formData.has("active") ? parseBool(formData, "active") : true,
  };
}

export async function createAchievementAction(
  _: AchievementActionState,
  formData: FormData,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  const categoryId = parsePositiveNumber(formData, "category_id");

  let createdId: number | undefined;
  try {
    const payload = buildAchievementPayload(t, formData);
    const created = unwrapApiData<{ achievement_id?: number } | null>(
      await createAchievement(payload),
    );
    createdId = created?.achievement_id;
  } catch (error) {
    return {
      ...(error instanceof AchievementFieldError ? { field: error.field } : {}),
      error: getActionErrorMessage(error, t("errors.create_achievement_failed"), {
        endpointLabel: "/achievements",
      }),
    };
  }

  const redirectPath = categoryId
    ? `${ACHIEVEMENTS_PATH}/${categoryId}`
    : ACHIEVEMENTS_PATH;

  revalidatePath(redirectPath);
  return { ok: true, ...(createdId ? { achievementId: createdId } : {}) };
}

export async function updateAchievementAction(
  _: AchievementActionState,
  formData: FormData,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  const achievementId = parsePositiveNumber(formData, "id");
  if (!achievementId) return { error: t("validation.achievement_edit_not_identified") };

  const categoryId = parsePositiveNumber(formData, "category_id");

  try {
    const payload = buildAchievementPayload(t, formData);
    await updateAchievement(achievementId, payload);
  } catch (error) {
    return {
      ...(error instanceof AchievementFieldError ? { field: error.field } : {}),
      error: getActionErrorMessage(error, t("errors.update_achievement_failed"), {
        endpointLabel: `/achievements/${achievementId}`,
      }),
    };
  }

  const redirectPath = categoryId
    ? `${ACHIEVEMENTS_PATH}/${categoryId}`
    : ACHIEVEMENTS_PATH;

  revalidatePath(redirectPath);
  return { ok: true, achievementId };
}

export async function deleteAchievementAction(
  _: AchievementActionState,
  formData: FormData,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  const achievementId = parsePositiveNumber(formData, "id");
  if (!achievementId) return { error: t("validation.achievement_delete_not_identified") };

  const categoryId = parsePositiveNumber(formData, "category_id");

  try {
    await deleteAchievement(achievementId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.delete_achievement_failed"), {
        endpointLabel: `/achievements/${achievementId}`,
      }),
    };
  }

  const redirectPath = categoryId
    ? `${ACHIEVEMENTS_PATH}/${categoryId}`
    : ACHIEVEMENTS_PATH;

  revalidatePath(redirectPath);
  return { ok: true };
}

// ─── Turn on / off and reorder (Logros V2) ────────────────────────────────────

/** Turn an achievement on or off. Off: nobody can earn it and its points stop counting. */
export async function setAchievementActiveAction(
  achievementId: number,
  active: boolean,
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  if (!Number.isInteger(achievementId) || achievementId <= 0) {
    return { error: t("validation.achievement_edit_not_identified") };
  }

  try {
    await updateAchievement(achievementId, { active });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.update_achievement_failed"), {
        endpointLabel: `/achievements/${achievementId}`,
      }),
    };
  }

  revalidatePath(ACHIEVEMENTS_PATH);
  return { ok: true, achievementId };
}

/** Queue the evaluation of the active members who may already meet the rule (no notification). */
export async function retroactiveAchievementAction(
  achievementId: number,
): Promise<{ ok?: boolean; usersQueued?: number; error?: string }> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  if (!Number.isInteger(achievementId) || achievementId <= 0) {
    return { error: t("validation.achievement_edit_not_identified") };
  }

  let usersQueued: number;
  try {
    usersQueued = (await triggerRetroactiveEvaluation(achievementId)).users_queued;
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.retroactive_failed"), {
        endpointLabel: `/admin/achievements/retroactive/${achievementId}`,
      }),
    };
  }

  // The server answers 0 when it has no Redis queue: nothing was started.
  if (usersQueued === 0) return { error: t("errors.retroactive_no_queue") };

  revalidatePath(ACHIEVEMENTS_PATH);
  return { ok: true, usersQueued };
}

/**
 * Save the order of the categories: `orderedIds` is the new order; only the
 * categories whose position changed are written.
 */
export async function reorderAchievementCategoriesAction(
  orderedIds: number[],
  previousIds: number[],
): Promise<AchievementActionState> {
  const gate = await requireCapability("admin-system-achievements", "manage");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("achievements");

  const moved = orderedIds.filter((id, index) => previousIds[index] !== id);
  try {
    await Promise.all(
      moved.map((id) =>
        updateAchievementCategory(id, { display_order: orderedIds.indexOf(id) + 1 }),
      ),
    );
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.update_category_failed"), {
        endpointLabel: "/achievement-categories",
      }),
    };
  }

  revalidatePath(ACHIEVEMENTS_PATH);
  return { ok: true };
}
