"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getActionErrorMessage } from "@/lib/api/action-error";
import {
  createClub,
  createClubSection,
  createClubRoleAssignment,
  deleteClub,
  reactivateClub,
  revokeClubRoleAssignment,
  succeedClubSectionDirector,
  designateClubSectionDirector,
  replaceClubSectionDirectorDesignation,
  updateClub,
  updateClubSection,
  updateClubRoleAssignment,
  type ClubPayload,
} from "@/lib/api/clubs";
import { unwrapObject } from "@/lib/api/response";
import { requireCapability } from "@/lib/auth/require-capability";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";
import type { AuthUser } from "@/lib/auth/types";
import { unwrapApiData } from "@/lib/api/unwrap";
import { listClubTypes } from "@/lib/api/catalogs";
import {
  collectSelectedClubSections,
  toClubTypeOptions,
  type SelectOption,
} from "@/lib/clubs/create-form-options";

type ClubsTranslator = Awaited<ReturnType<typeof getTranslations<"clubs">>>;

export type ClubSectionSyncResult = {
  action: "created" | "updated" | "deactivated" | "unchanged" | "failed";
  ok: boolean;
  message: string;
  sectionId?: number;
};

export type ClubActionState = {
  error?: string;
  success?: string;
  createdClubId?: number;
  sectionResults?: ClubSectionSyncResult[];
  fieldErrors?: Record<string, string>;
};

function readString(formData: FormData, fieldName: string) {
  return String(formData.get(fieldName) ?? "").trim();
}

function buildClubSectionPath(clubId: number, sectionId: number) {
  return `/dashboard/clubs/${clubId}/sections/${sectionId}`;
}

function parseRequiredNumber(
  t: ClubsTranslator,
  formData: FormData,
  fieldName: string,
  label: string,
) {
  const value = readString(formData, fieldName);
  if (!value) {
    throw new Error(t("validation.field_required", { field: label }));
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(t("validation.field_invalid", { field: label }));
  }

  return parsed;
}

function parseCoordinates(t: ClubsTranslator, formData: FormData) {
  const latRaw = readString(formData, "coordinates_lat");
  const lngRaw = readString(formData, "coordinates_lng");

  if (!latRaw && !lngRaw) {
    return undefined;
  }

  if (!latRaw || !lngRaw) {
    throw new Error(t("validation.coordinates_incomplete"));
  }

  const lat = Number(latRaw);
  const lng = Number(lngRaw);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error(t("validation.coordinates_invalid"));
  }

  return { lat, lng };
}

function parseOptionalPositiveNumber(
  t: ClubsTranslator,
  formData: FormData,
  fieldName: string,
) {
  const value = readString(formData, fieldName);
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(t("validation.field_invalid", { field: fieldName }));
  }

  return parsed;
}

function buildCreatePayload(
  t: ClubsTranslator,
  formData: FormData,
  clubTypes: SelectOption[] = [],
): ClubPayload {
  const name = readString(formData, "name");
  if (!name) {
    throw new Error(t("validation.club_name_required"));
  }

  return {
    name,
    description: readString(formData, "description") || undefined,
    local_field_id: parseRequiredNumber(
      t,
      formData,
      "local_field_id",
      t("fields.local_field"),
    ),
    districlub_type_id: parseRequiredNumber(
      t,
      formData,
      "district_id",
      t("fields.district"),
    ),
    church_id: parseRequiredNumber(
      t,
      formData,
      "church_id",
      t("fields.church"),
    ),
    address: readString(formData, "address") || undefined,
    coordinates: parseCoordinates(t, formData),
    enabled_club_type_ids: collectSelectedClubSections(formData, clubTypes).map(
      (section) => section.clubTypeId,
    ),
  };
}

function collectFieldErrors(
  t: ClubsTranslator,
  formData: FormData,
  clubTypes: SelectOption[] = [],
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!readString(formData, "name")) {
    errors.name = t("validation.club_name_required");
  }

  for (const [field, label] of [
    ["local_field_id", t("fields.local_field")],
    ["district_id", t("fields.district")],
    ["church_id", t("fields.church")],
  ] as const) {
    const value = readString(formData, field);
    if (!value) {
      errors[field] = t("validation.field_required", { field: label });
    } else if (!Number.isFinite(Number(value))) {
      errors[field] = t("validation.field_invalid", { field: label });
    }
  }

  const latRaw = readString(formData, "coordinates_lat");
  const lngRaw = readString(formData, "coordinates_lng");
  if ((latRaw || lngRaw) && (!latRaw || !lngRaw)) {
    errors.coordinates = t("validation.coordinates_incomplete");
  } else if (
    latRaw &&
    lngRaw &&
    (!Number.isFinite(Number(latRaw)) || !Number.isFinite(Number(lngRaw)))
  ) {
    errors.coordinates = t("validation.coordinates_invalid");
  }

  if (collectSelectedClubSections(formData, clubTypes).length === 0) {
    errors.sections = t("validation.sections_required");
  }

  return errors;
}

async function loadCreateClubTypeOptions(): Promise<SelectOption[]> {
  try {
    const items = unwrapApiData<unknown>(await listClubTypes());
    if (!Array.isArray(items)) return [];
    return toClubTypeOptions(
      items.map((item) =>
        item && typeof item === "object"
          ? { ...(item as Record<string, unknown>), active: true }
          : {},
      ),
    );
  } catch {
    return [];
  }
}

/**
 * PATCH /clubs/:clubId body (`UpdateClubDto`): name, description, address,
 * coordinates. Church, district and local field are not editable, so they are
 * never sent. A present text field is always sent, even when empty, so an edit
 * form can clear description/address. `active` is not part of it: the API
 * rejects it (deactivate and reactivate are `setClubActive`, clubs:delete).
 */
function buildUpdatePayload(t: ClubsTranslator, formData: FormData) {
  const payload: Record<string, unknown> = {};

  if (formData.has("name")) {
    const name = readString(formData, "name");
    if (!name) {
      throw new Error(t("validation.club_name_required"));
    }
    payload.name = name;
  }

  if (formData.has("description")) {
    payload.description = readString(formData, "description");
  }

  if (formData.has("address")) {
    payload.address = readString(formData, "address");
  }

  // The API cannot clear coordinates, so an empty pair is omitted (kept as is).
  const coordinates = parseCoordinates(t, formData);
  if (coordinates) {
    payload.coordinates = coordinates;
  }

  if (Object.keys(payload).length === 0) {
    throw new Error(t("validation.no_changes"));
  }

  return payload;
}


async function ensureLocalFieldInActorScope(
  user: AuthUser,
  localFieldId: number | undefined,
) {
  if (!localFieldId) return;

  const allowedLocalFields = await listLocalFieldsForTerritory(user);
  if (allowedLocalFields.length === 0) {
    return;
  }

  if (!allowedLocalFields.some((field) => field.local_field_id === localFieldId)) {
    throw new Error("El campo local seleccionado está fuera de tu alcance.");
  }
}

async function ensureClubPayloadInActorScope(
  user: AuthUser,
  payload: { local_field_id?: unknown },
) {
  const localFieldId =
    typeof payload.local_field_id === "number" && Number.isFinite(payload.local_field_id)
      ? payload.local_field_id
      : undefined;
  await ensureLocalFieldInActorScope(user, localFieldId);
}

function normalizeCreatedClubId(payload: unknown) {
  const createdClub = unwrapObject<Record<string, unknown>>(payload);
  const candidateIds = [createdClub?.club_id, createdClub?.id];
  for (const candidateId of candidateIds) {
    const parsed = Number(candidateId);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  return null;
}

export async function createClubAction(
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "create");
  if (!gate.ok) return { error: gate.error };
  const user = gate.user;
  const t = await getTranslations("clubs");

  const clubTypes = await loadCreateClubTypeOptions();
  const fieldErrors = collectFieldErrors(t, formData, clubTypes);
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  try {
    const payload = buildCreatePayload(t, formData, clubTypes);
    await ensureClubPayloadInActorScope(user, payload);
    await createClub(payload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.create_club_failed"), {
        endpointLabel: "/clubs",
      }),
    };
  }

  revalidatePath("/dashboard/clubs");
  redirect("/dashboard/clubs");
}

export async function createClubWithSectionsAction(
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "create");
  if (!gate.ok) return { error: gate.error };
  const user = gate.user;
  const t = await getTranslations("clubs");

  const clubTypes = await loadCreateClubTypeOptions();
  const fieldErrors = collectFieldErrors(t, formData, clubTypes);
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  let clubId: number | null = null;

  try {
    const payload = buildCreatePayload(t, formData, clubTypes);
    await ensureClubPayloadInActorScope(user, payload);
    const createdPayload = await createClub(payload);
    clubId = normalizeCreatedClubId(createdPayload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.create_club_failed"), {
        endpointLabel: "/clubs",
      }),
    };
  }

  if (!clubId) {
    return {
      error: t("errors.club_created_no_id"),
    };
  }

  revalidatePath("/dashboard/clubs");
  revalidatePath(`/dashboard/clubs/${clubId}`);
  redirect(`/dashboard/clubs/${clubId}`);
}

function collectUpdateFieldErrors(
  t: ClubsTranslator,
  formData: FormData,
): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = readString(formData, "name");
  if (formData.has("name") && !name) {
    errors.name = t("validation.club_name_required");
  }

  const latRaw = readString(formData, "coordinates_lat");
  const lngRaw = readString(formData, "coordinates_lng");
  if ((latRaw || lngRaw) && (!latRaw || !lngRaw)) {
    errors.coordinates = t("validation.coordinates_incomplete");
  } else if (
    latRaw &&
    lngRaw &&
    (!Number.isFinite(Number(latRaw)) || !Number.isFinite(Number(lngRaw)))
  ) {
    errors.coordinates = t("validation.coordinates_invalid");
  }

  return errors;
}

export async function updateClubAction(
  clubId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "update");
  if (!gate.ok) return { error: gate.error };
  const user = gate.user;
  const t = await getTranslations("clubs");

  const fieldErrors = collectUpdateFieldErrors(t, formData);
  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  try {
    const payload = buildUpdatePayload(t, formData);
    await ensureClubPayloadInActorScope(user, payload);
    await updateClub(clubId, payload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.update_club_failed"), {
        endpointLabel: `/clubs/${clubId}`,
      }),
    };
  }

  revalidatePath("/dashboard/clubs");
  revalidatePath(`/dashboard/clubs/${clubId}`);
  // No redirect: the form closes itself (`useFormModal().complete()`), which
  // returns to the page the user opened it from (list or detail).
  return { success: t("success.club_updated") };
}

export async function syncClubSectionsAction(
  clubId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const sectionIdRaw = readString(formData, "section_id");
  const gate = await requireCapability(
    "clubs",
    sectionIdRaw ? "sections.update" : "sections.create",
  );
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");

  const clubTypeIdRaw = readString(formData, "club_type_id");
  const activeRaw = readString(formData, "active");

  const sectionId = sectionIdRaw ? Number(sectionIdRaw) : null;
  const clubTypeId = clubTypeIdRaw ? Number(clubTypeIdRaw) : null;

  if (!clubTypeId || !Number.isFinite(clubTypeId)) {
    return { error: t("validation.club_type_required") };
  }

  try {
    if (sectionId && Number.isFinite(sectionId)) {
      // Update existing section
      const payload: Record<string, unknown> = {};
      if (clubTypeId) payload.club_type_id = clubTypeId;
      if (activeRaw) payload.active = activeRaw === "true";

      await updateClubSection(clubId, sectionId, payload);
      revalidatePath(`/dashboard/clubs/${clubId}`);
      return { success: t("success.section_updated") };
    } else {
      // Create new section
      await createClubSection(clubId, {
        club_type_id: clubTypeId,
      });
      revalidatePath(`/dashboard/clubs/${clubId}`);
      return { success: t("success.section_created") };
    }
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.sync_section_failed"), {
        endpointLabel: `/clubs/${clubId}/sections`,
      }),
    };
  }
}

/**
 * DELETE /clubs/:clubId and POST /clubs/:clubId/reactivate (`clubs:delete`):
 * super-admin and the local field, inside its territory. The club board edits
 * the club but never changes `active`.
 */
async function setClubActive(clubId: number, active: boolean): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "delete");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");
  const failed = t(active ? "errors.reactivate_club_failed" : "errors.deactivate_club_failed");

  if (!Number.isInteger(clubId) || clubId <= 0) {
    return { error: failed };
  }

  try {
    if (active) {
      await reactivateClub(clubId);
    } else {
      await deleteClub(clubId);
    }
  } catch (error) {
    return {
      error: getActionErrorMessage(error, failed, {
        endpointLabel: active ? `/clubs/${clubId}/reactivate` : `/clubs/${clubId}`,
      }),
    };
  }

  revalidatePath("/dashboard/clubs");
  revalidatePath(`/dashboard/clubs/${clubId}`);
  return { success: t(active ? "success.club_reactivated" : "success.club_deactivated") };
}

export async function deactivateClubAction(clubId: number): Promise<ClubActionState> {
  return setClubActive(clubId, false);
}

export async function reactivateClubAction(clubId: number): Promise<ClubActionState> {
  return setClubActive(clubId, true);
}

export async function createClubSectionAction(
  clubId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "sections.create");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");

  const clubTypeIdRaw = readString(formData, "club_type_id");
  const clubTypeId = Number(clubTypeIdRaw);
  const soulsTarget = Number(readString(formData, "souls_target") || "0");
  const fee = Number(readString(formData, "fee") || "0");

  const sectionFieldErrors: Record<string, string> = {};
  if (!Number.isFinite(clubTypeId) || clubTypeId <= 0) {
    sectionFieldErrors.club_type_id = t("validation.club_type_invalid");
  }
  if (!Number.isFinite(soulsTarget) || soulsTarget < 0) {
    sectionFieldErrors.souls_target = t("validation.souls_target_positive");
  }
  if (!Number.isFinite(fee) || fee < 0) {
    sectionFieldErrors.fee = t("validation.fee_positive");
  }
  if (Object.keys(sectionFieldErrors).length > 0) {
    return { fieldErrors: sectionFieldErrors };
  }

  const meetingDayRaw = readString(formData, "meeting_day");
  const meetingTimeRaw = readString(formData, "meeting_time").slice(0, 5) || "09:00";

  const payload: Parameters<typeof createClubSection>[1] = {
    club_type_id: clubTypeId,
  };

  payload.souls_target = soulsTarget;
  payload.fee = fee;
  if (meetingDayRaw) payload.meeting_day = [{ day: meetingDayRaw }];
  payload.meeting_time = [{ time: meetingTimeRaw }];

  try {
    await createClubSection(clubId, payload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.create_section_failed"), {
        endpointLabel: `/clubs/${clubId}/sections`,
      }),
    };
  }

  revalidatePath(`/dashboard/clubs/${clubId}`);
  return { success: t("success.section_created") };
}

export async function updateClubSectionAction(
  clubId: number,
  sectionId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "sections.update");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");

  const payload: { active?: boolean; club_type_id?: number } = {};

  const activeRaw = readString(formData, "active");
  if (activeRaw) {
    if (activeRaw !== "true" && activeRaw !== "false") {
      return { error: t("validation.section_status_invalid") };
    }
    payload.active = activeRaw === "true";
  }

  const clubTypeId = parseOptionalPositiveNumber(t, formData, "club_type_id");
  if (clubTypeId !== undefined) {
    payload.club_type_id = clubTypeId;
  }

  if (Object.keys(payload).length === 0) {
    return { error: t("validation.no_changes_section") };
  }

  try {
    await updateClubSection(clubId, sectionId, payload);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.update_section_failed"), {
        endpointLabel: `/clubs/${clubId}/sections/${sectionId}`,
      }),
    };
  }

  revalidatePath(`/dashboard/clubs/${clubId}`);
  revalidatePath(buildClubSectionPath(clubId, sectionId));
  return { success: t("success.section_updated") };
}

export async function addClubSectionMemberAction(
  clubId: number,
  sectionId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "manage_roles");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");

  const userId = readString(formData, "user_id");
  if (!userId) {
    return { error: t("validation.user_id_required") };
  }

  const roleId = readString(formData, "role_id");
  if (!roleId) {
    return { error: t("validation.role_required") };
  }

  let ecclesiasticalYearId = 0;
  try {
    ecclesiasticalYearId = parseRequiredNumber(
      t,
      formData,
      "ecclesiastical_year_id",
      t("fields.ecclesiastical_year"),
    );
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : t("validation.ecclesiastical_year_invalid"),
    };
  }

  const startDate = readString(formData, "start_date") || new Date().toISOString();
  const endDate = readString(formData, "end_date") || undefined;

  try {
    await createClubRoleAssignment(clubId, sectionId, {
      user_id: userId,
      role_id: roleId,
      ecclesiastical_year_id: ecclesiasticalYearId,
      start_date: startDate,
      ...(endDate ? { end_date: endDate } : {}),
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.create_role_assignment_failed"), {
        endpointLabel: `/clubs/${clubId}/sections/${sectionId}/roles`,
      }),
    };
  }

  revalidatePath(`/dashboard/clubs/${clubId}`);
  revalidatePath(buildClubSectionPath(clubId, sectionId));
  return { success: t("success.assignment_created") };
}

export async function updateClubSectionMemberRoleAction(
  clubId: number,
  sectionId: number,
  userId: string,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "manage_roles");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");

  if (!userId) {
    return { error: t("validation.member_not_identified") };
  }

  const assignmentId = readString(formData, "assignment_id");
  if (!assignmentId) {
    return { error: t("validation.assignment_not_identified") };
  }

  const roleId = readString(formData, "role_id");
  if (!roleId) {
    return { error: t("validation.role_required") };
  }

  let ecclesiasticalYearId = 0;
  try {
    ecclesiasticalYearId = parseRequiredNumber(
      t,
      formData,
      "ecclesiastical_year_id",
      t("fields.ecclesiastical_year"),
    );
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : t("validation.ecclesiastical_year_invalid"),
    };
  }

  const startDate = readString(formData, "start_date") || new Date().toISOString();

  try {
    await updateClubRoleAssignment(assignmentId, {
      role_id: roleId,
      ecclesiastical_year_id: ecclesiasticalYearId,
      start_date: startDate,
      status: "active",
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.update_role_failed"), {
        endpointLabel: `/club-roles/${assignmentId}`,
      }),
    };
  }

  revalidatePath(buildClubSectionPath(clubId, sectionId));
  return { success: t("success.role_updated") };
}

export async function removeClubSectionMemberAction(
  clubId: number,
  sectionId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  const gate = await requireCapability("clubs", "revoke_roles");
  if (!gate.ok) return { error: gate.error };
  const t = await getTranslations("clubs");

  const assignmentId = readString(formData, "assignment_id");
  if (!assignmentId) {
    return { error: t("validation.assignment_remove_not_identified") };
  }

  try {
    await revokeClubRoleAssignment(assignmentId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, t("errors.remove_assignment_failed"), {
        endpointLabel: `/club-roles/${assignmentId}`,
      }),
    };
  }

  revalidatePath(`/dashboard/clubs/${clubId}`);
  revalidatePath(buildClubSectionPath(clubId, sectionId));
  return { success: t("success.assignment_removed") };
}

export async function succeedClubSectionDirectorAction(
  clubId: number,
  sectionId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  // Mirrors POST /clubs/:clubId/sections/:sectionId/director-succession:
  // club_roles:assign + club_roles:revoke + `club_roles.succeed_director`
  // (the literal super-admin/admin/lf rule lives in the backend service).
  const gate = await requireCapability("clubs", "succeed_director");
  if (!gate.ok) return { error: gate.error };

  const t = await getTranslations("clubs");
  const currentAssignmentId = readString(formData, "current_assignment_id");
  if (!currentAssignmentId) {
    return { error: "No se pudo identificar al director actual." };
  }

  const successorUserId = readString(formData, "successor_user_id");
  if (!successorUserId) {
    return { error: t("validation.user_id_required") };
  }

  let ecclesiasticalYearId = 0;
  try {
    ecclesiasticalYearId = parseRequiredNumber(
      t,
      formData,
      "ecclesiastical_year_id",
      t("fields.ecclesiastical_year"),
    );
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : t("validation.ecclesiastical_year_invalid"),
    };
  }

  const startDate = readString(formData, "start_date") || undefined;

  try {
    await succeedClubSectionDirector(clubId, sectionId, {
      current_assignment_id: currentAssignmentId,
      successor_user_id: successorUserId,
      ecclesiastical_year_id: ecclesiasticalYearId,
      ...(startDate ? { start_date: startDate } : {}),
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo cambiar el director de la sección", {
        endpointLabel: `/clubs/${clubId}/sections/${sectionId}/director-succession`,
      }),
    };
  }

  revalidatePath(`/dashboard/clubs/${clubId}`);
  revalidatePath(buildClubSectionPath(clubId, sectionId));
  return { success: "Director actualizado correctamente" };
}

// ─── Director Designation (future year) ──────────────────────────────────────

export async function designateClubSectionDirectorAction(
  clubId: number,
  sectionId: number,
  _: ClubActionState,
  formData: FormData,
): Promise<ClubActionState> {
  // Mirrors POST /clubs/:clubId/sections/:sectionId/director-designation:
  // club_roles:assign + `club_roles.designate_director` (service rule).
  const gate = await requireCapability("clubs", "designate_director");
  if (!gate.ok) return { error: gate.error };

  const t = await getTranslations("clubs");

  const userId = readString(formData, "user_id");
  if (!userId) {
    return { error: t("validation.user_id_required") };
  }

  let ecclesiasticalYearId = 0;
  try {
    ecclesiasticalYearId = parseRequiredNumber(
      t,
      formData,
      "ecclesiastical_year_id",
      t("fields.ecclesiastical_year"),
    );
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : t("validation.ecclesiastical_year_invalid"),
    };
  }

  const isReplace = readString(formData, "replace") === "true";

  try {
    if (isReplace) {
      const successionId = readString(formData, "succession_id");
      let version = 0;
      try {
        version = parseRequiredNumber(
          t,
          formData,
          "version",
          t("fields.version"),
        );
      } catch (error) {
        return {
          error:
            error instanceof Error
              ? error.message
              : t("validation.field_required", { field: "version" }),
        };
      }
      if (!successionId || !Number.isInteger(version)) {
        return {
          error: t("validation.field_required", { field: "succession_id" }),
        };
      }
      await replaceClubSectionDirectorDesignation(clubId, sectionId, {
        succession_id: successionId,
        version,
        successor_user_id: userId,
      });
    } else {
      await designateClubSectionDirector(
        clubId,
        sectionId,
        {
          user_id: userId,
          ecclesiastical_year_id: ecclesiasticalYearId,
        },
        { headers: { "Idempotency-Key": crypto.randomUUID() } },
      );
    }
  } catch (error) {
    return {
      error: getActionErrorMessage(
        error,
        "No se pudo designar al director para el próximo año",
        {
          endpointLabel: `/clubs/${clubId}/sections/${sectionId}/director-designation`,
        },
      ),
    };
  }

  revalidatePath(`/dashboard/clubs/${clubId}`);
  revalidatePath(buildClubSectionPath(clubId, sectionId));
  return { success: "Director designado correctamente para el próximo año." };
}
