"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getActionErrorMessage } from "@/lib/api/action-error";
import { ApiError } from "@/lib/api/client";
import { apiErrorCode } from "@/lib/api/error-code";
import {
  createClassCounselorAssignment,
  createClubRoleAssignment,
  createClubSection,
  listClubSections,
  revokeClassCounselorAssignment,
  revokeClubRoleAssignment,
  updateClubSection,
  type ClassCounselorResponsibilityType,
  type ClubSection,
} from "@/lib/api/clubs";
import { requireCapability } from "@/lib/auth/require-capability";
import { unwrapApiData } from "@/lib/api/unwrap";
import { isMasterGuidesClubType } from "@/lib/clubs/club-type";
import { todayInDisplayZone } from "@/lib/format-locale";

export type DetailActionState = {
  ok?: boolean;
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

function readString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function buildClubPath(clubId: number, tab?: string) {
  const base = `/dashboard/clubs/${clubId}`;
  return tab ? `${base}?tab=${tab}` : base;
}

export async function assignClubRoleAction(
  _prev: DetailActionState,
  formData: FormData,
): Promise<DetailActionState> {
  const t = await getTranslations("clubs.detail.actions");
  try {
    const gate = await requireCapability("clubs", "manage_roles");
    if (!gate.ok) return { error: gate.error };
    const clubId = Number(readString(formData, "club_id"));
    const sectionId = Number(readString(formData, "section_id"));
    const userId = readString(formData, "user_id");
    const roleId = readString(formData, "role_id");
    const yearId = Number(readString(formData, "ecclesiastical_year_id"));
    const startDate = readString(formData, "start_date") || todayInDisplayZone();

    if (!clubId || !sectionId || !userId || !roleId || !yearId) {
      return { error: t("missingFields") };
    }

    await createClubRoleAssignment(clubId, sectionId, {
      user_id: userId,
      role_id: roleId,
      ecclesiastical_year_id: yearId,
      start_date: startDate,
    });

    revalidatePath(buildClubPath(clubId, "roles"));
    return { ok: true, success: t("roleAssigned") };
  } catch (error) {
    return { error: getActionErrorMessage(error, t("roleAssignFailed")) };
  }
}

export async function revokeClubRoleAction(
  _prev: DetailActionState,
  formData: FormData,
): Promise<DetailActionState> {
  const t = await getTranslations("clubs.detail.actions");
  try {
    const gate = await requireCapability("clubs", "revoke_roles");
    if (!gate.ok) return { error: gate.error };
    const clubId = Number(readString(formData, "club_id"));
    const assignmentId = readString(formData, "assignment_id");
    if (!assignmentId) return { error: t("missingFields") };

    await revokeClubRoleAssignment(assignmentId);
    revalidatePath(buildClubPath(clubId, "roles"));
    return { ok: true, success: t("roleRevoked") };
  } catch (error) {
    return { error: getActionErrorMessage(error, t("roleRevokeFailed")) };
  }
}

/** The person has no role in the section yet, or one that cannot take a class. */
const COUNSELOR_ROLE_MISSING_CODES = new Set([
  "CLASS_COUNSELOR_ROLE_ASSIGNMENT_REQUIRED",
  "CLASS_COUNSELOR_ROLE_NOT_ASSIGNABLE",
]);

/**
 * Gives a class to a counselor. A class can only go to someone who already is
 * counselor (or secretary) of the section, so whoever is not gets the role
 * first. The class is tried first: a retry after a class error does not ask
 * for the role twice.
 */
export async function assignClassCounselorAction(
  _prev: DetailActionState,
  formData: FormData,
): Promise<DetailActionState> {
  const t = await getTranslations("clubs.detail.actions");
  try {
    const gate = await requireCapability("clubs", "manage_roles");
    if (!gate.ok) return { error: gate.error };
    const clubId = Number(readString(formData, "club_id"));
    const sectionId = Number(readString(formData, "section_id"));
    const userId = readString(formData, "user_id");
    const classId = Number(readString(formData, "class_id"));
    const yearId = Number(readString(formData, "ecclesiastical_year_id"));
    const responsibility = readString(formData, "responsibility_type") as ClassCounselorResponsibilityType;

    if (!clubId || !sectionId || !userId || !classId) {
      return { error: t("missingFields") };
    }

    const giveClass = () =>
      createClassCounselorAssignment(clubId, sectionId, {
        user_id: userId,
        class_id: classId,
        ecclesiastical_year_id: yearId || undefined,
        responsibility_type: responsibility || "primary",
      });
    const roleId = readString(formData, "role_id");
    try {
      await giveClass();
    } catch (error) {
      const code = error instanceof ApiError ? apiErrorCode(error) : undefined;
      if (!roleId || !yearId || !code || !COUNSELOR_ROLE_MISSING_CODES.has(code)) throw error;
      await createClubRoleAssignment(clubId, sectionId, {
        user_id: userId,
        role_id: roleId,
        ecclesiastical_year_id: yearId,
        start_date: readString(formData, "start_date") || todayInDisplayZone(),
      });
      await giveClass();
    }

    revalidatePath(buildClubPath(clubId, "roles"));
    return { ok: true, success: t("counselorAssigned") };
  } catch (error) {
    return { error: getActionErrorMessage(error, t("counselorAssignFailed")) };
  }
}

export async function createClubSectionAction(
  clubId: number,
  _prev: DetailActionState,
  formData: FormData,
): Promise<DetailActionState> {
  const t = await getTranslations("clubs.detail.actions");
  try {
    const gate = await requireCapability("clubs", "sections.create");
    if (!gate.ok) return { error: gate.error };

    const clubTypeId = Number(readString(formData, "club_type_id"));
    const soulsTarget = Number(readString(formData, "souls_target") || "0");
    const fee = Number(readString(formData, "fee") || "0");

    const fieldErrors: Record<string, string> = {};
    if (!Number.isFinite(clubTypeId) || clubTypeId <= 0) {
      fieldErrors.club_type_id = t("invalidClubType");
    }
    if (!Number.isInteger(soulsTarget) || soulsTarget < 0) {
      fieldErrors.souls_target = t("invalidSoulsTarget");
    }
    if (!Number.isInteger(fee) || fee < 0) {
      fieldErrors.fee = t("invalidFee");
    }
    if (Object.keys(fieldErrors).length > 0) {
      return { fieldErrors };
    }

    await createClubSection(clubId, {
      club_type_id: clubTypeId,
      souls_target: soulsTarget,
      fee,
    });

    revalidatePath(buildClubPath(clubId, "sections"));
    revalidatePath(buildClubPath(clubId, "general"));
    return { ok: true, success: t("sectionCreated") };
  } catch (error) {
    return { error: getActionErrorMessage(error, t("sectionCreateFailed")) };
  }
}

export async function toggleClubSectionActiveAction(
  clubId: number,
  sectionId: number,
  _prev: DetailActionState,
  formData: FormData,
): Promise<DetailActionState> {
  const t = await getTranslations("clubs.detail.actions");
  try {
    const gate = await requireCapability("clubs", "sections.update");
    if (!gate.ok) return { error: gate.error };
    const activeRaw = readString(formData, "active");
    if (activeRaw !== "true" && activeRaw !== "false") {
      return { error: t("invalidSectionStatus") };
    }

    if (activeRaw === "false") {
      try {
        const sections = unwrapApiData<unknown>(
          await listClubSections(clubId, { includeInactive: true }),
        );
        const list = Array.isArray(sections) ? sections : [];
        const section = list.find((row): row is ClubSection => {
          if (!row || typeof row !== "object") return false;
          return Number((row as ClubSection).club_section_id) === sectionId;
        });
        if (
          section &&
          isMasterGuidesClubType({
            name: section.club_types?.name ?? section.club_type?.name ?? section.name,
            slug: section.club_type?.slug,
          })
        ) {
          return { error: t("masterGuidesLocked") };
        }
      } catch {
        // If the catalog lookup fails, still send the PATCH; backend must reject GM off.
      }
    }

    await updateClubSection(clubId, sectionId, {
      active: activeRaw === "true",
    });

    revalidatePath(buildClubPath(clubId, "sections"));
    revalidatePath(buildClubPath(clubId, "general"));
    return { ok: true, success: t("sectionUpdated") };
  } catch (error) {
    return { error: getActionErrorMessage(error, t("sectionUpdateFailed")) };
  }
}

export async function revokeClassCounselorAction(
  _prev: DetailActionState,
  formData: FormData,
): Promise<DetailActionState> {
  const t = await getTranslations("clubs.detail.actions");
  try {
    const gate = await requireCapability("clubs", "revoke_roles");
    if (!gate.ok) return { error: gate.error };
    const clubId = Number(readString(formData, "club_id"));
    const assignmentId = readString(formData, "assignment_id");
    if (!assignmentId) return { error: t("missingFields") };

    await revokeClassCounselorAssignment(assignmentId);
    revalidatePath(buildClubPath(clubId, "roles"));
    return { ok: true, success: t("counselorRevoked") };
  } catch (error) {
    return { error: getActionErrorMessage(error, t("counselorRevokeFailed")) };
  }
}
