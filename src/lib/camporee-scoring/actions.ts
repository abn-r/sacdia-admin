"use server";

import { revalidatePath } from "next/cache";
import { getActionErrorMessage } from "@/lib/api/action-error";
import {
  addLocalCamporeeJudge,
  addUnionCamporeeJudge,
  assignCamporeeEventJudge,
  deactivateCamporeeJudge,
  deleteCamporeeEventJudgeAssignment,
  replaceCamporeeEventRubrics,
  submitCamporeeEventScore,
  updateCamporeeEventJudgeAssignment,
  updateCamporeeJudge,
  type CamporeeEventJudgeAssignment,
  type CamporeeJudgeRole,
  type CamporeeTemplateRubricInput,
} from "@/lib/api/camporee-scoring";
import { camporeeScreenId, canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export type CamporeeScoringActionState = {
  error?: string;
  success?: string;
  /**
   * Set by the score submission: `correction` when an active result was
   * replaced, `official` for a first score. Lets the client toast a localized
   * message instead of the Spanish `success` text.
   */
  scoreMode?: "official" | "correction";
  /**
   * Set by assign / replace judge assignment so the client can update its list
   * right away instead of waiting for a full page refresh.
   */
  assignment?: CamporeeEventJudgeAssignment;
};

function readAssignment(payload: unknown): CamporeeEventJudgeAssignment | undefined {
  const candidate =
    payload && typeof payload === "object" && "data" in payload
      ? (payload as { data: unknown }).data
      : payload;
  if (
    candidate &&
    typeof candidate === "object" &&
    "camporee_event_judge_assignment_id" in candidate
  ) {
    return candidate as CamporeeEventJudgeAssignment;
  }
  return undefined;
}

function readString(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function readPositiveNumber(formData: FormData, key: string): number | null {
  const value = Number(readString(formData, key));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function readBoolean(formData: FormData, key: string): boolean {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function readJson<T>(formData: FormData, key: string, fallback: T): T {
  const raw = readString(formData, key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getCamporeePath(camporeeId: number | null, isUnion: boolean) {
  if (!camporeeId) return "/dashboard/campamentos";
  return isUnion
    ? `/dashboard/campamentos/union/${camporeeId}`
    : `/dashboard/campamentos/${camporeeId}`;
}

async function assertCanUpdateScoring() {
  const user = await requireAdminUser();
  // Gates identical on campamentos-list-local and -union.
  if (!canCapability(user, camporeeScreenId("local"), "events.update")) {
    return "Sin permisos para gestionar puntajes de camporee.";
  }
  return null;
}

async function assertCanManageJudgeAssignments(isUnion: boolean) {
  const user = await requireAdminUser();
  if (
    !canCapability(
      user,
      camporeeScreenId(isUnion ? "union" : "local"),
      "events.update",
    )
  ) {
    return "Sin permisos para gestionar asignaciones de jueces.";
  }
  return null;
}

export async function replaceCamporeeEventRubricsAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const permissionError = await assertCanUpdateScoring();
  if (permissionError) return { error: permissionError };

  const eventId = readPositiveNumber(formData, "event_id");
  if (!eventId) return { error: "No se pudo identificar el evento." };

  const camporeeId = readPositiveNumber(formData, "camporee_id");
  const isUnion = readBoolean(formData, "is_union");
  const scoringEnabled = readBoolean(formData, "scoring_enabled");
  const rubrics = readJson<CamporeeTemplateRubricInput[]>(formData, "rubrics", []);

  try {
    await replaceCamporeeEventRubrics(eventId, {
      scoring_enabled: scoringEnabled,
      items: rubrics,
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudieron guardar las rúbricas.", {
        endpointLabel: `/camporee-events/${eventId}/rubrics`,
      }),
    };
  }

  revalidatePath(getCamporeePath(camporeeId, isUnion));
  return { success: "Rúbricas guardadas." };
}

export async function addCamporeeJudgeAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const permissionError = await assertCanUpdateScoring();
  if (permissionError) return { error: permissionError };

  const camporeeId = readPositiveNumber(formData, "camporee_id");
  if (!camporeeId) return { error: "No se pudo identificar el camporee." };

  const userId = readString(formData, "user_id");
  if (!userId) return { error: "El usuario juez es obligatorio." };

  const isUnion = readBoolean(formData, "is_union");
  const notes = readString(formData, "notes") || undefined;

  try {
    if (isUnion) await addUnionCamporeeJudge(camporeeId, { user_id: userId, notes });
    else await addLocalCamporeeJudge(camporeeId, { user_id: userId, notes });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo agregar el juez.", {
        endpointLabel: isUnion
          ? `/union-camporees/${camporeeId}/judges`
          : `/local-camporees/${camporeeId}/judges`,
      }),
    };
  }

  revalidatePath(getCamporeePath(camporeeId, isUnion));
  revalidatePath("/dashboard/campamentos/jueces");
  return { success: "Juez agregado." };
}

export async function updateCamporeeJudgeAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const permissionError = await assertCanUpdateScoring();
  if (permissionError) return { error: permissionError };

  const judgeId = readString(formData, "camporee_judge_id");
  if (!judgeId) return { error: "No se pudo identificar el juez." };

  const camporeeId = readPositiveNumber(formData, "camporee_id");
  const isUnion = readBoolean(formData, "is_union");
  const notes = readString(formData, "notes");

  try {
    await updateCamporeeJudge(judgeId, { notes: notes || null });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo actualizar el juez.", {
        endpointLabel: `/camporee-judges/${judgeId}`,
      }),
    };
  }

  revalidatePath(getCamporeePath(camporeeId, isUnion));
  revalidatePath("/dashboard/campamentos/jueces");
  return { success: "Juez actualizado." };
}

export async function removeCamporeeJudgeAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const permissionError = await assertCanUpdateScoring();
  if (permissionError) return { error: permissionError };

  const judgeId = readString(formData, "camporee_judge_id");
  if (!judgeId) return { error: "No se pudo identificar el juez." };

  const camporeeId = readPositiveNumber(formData, "camporee_id");
  const isUnion = readBoolean(formData, "is_union");

  try {
    await deactivateCamporeeJudge(judgeId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo quitar el juez.", {
        endpointLabel: `/camporee-judges/${judgeId}`,
      }),
    };
  }

  revalidatePath(getCamporeePath(camporeeId, isUnion));
  revalidatePath("/dashboard/campamentos/jueces");
  return { success: "Juez quitado de la plantilla." };
}

export async function assignCamporeeEventJudgeAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const isUnion = readBoolean(formData, "is_union");
  const permissionError = await assertCanManageJudgeAssignments(isUnion);
  if (permissionError) return { error: permissionError };

  const eventId = readPositiveNumber(formData, "event_id");
  const clubSectionId = readPositiveNumber(formData, "club_section_id");
  const judgeId = readString(formData, "camporee_judge_id");
  const judgeRole = readString(formData, "judge_role") as CamporeeJudgeRole;

  if (!eventId || !clubSectionId || !judgeId) {
    return { error: "Faltan datos para asignar juez." };
  }
  if (judgeRole !== "primary" && judgeRole !== "assistant") {
    return { error: "El rol de juez es inválido." };
  }

  let created: unknown;
  try {
    created = await assignCamporeeEventJudge(eventId, {
      camporee_judge_id: judgeId,
      club_section_id: clubSectionId,
      judge_role: judgeRole,
      camporee_club_id: readPositiveNumber(formData, "camporee_club_id"),
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo asignar el juez.", {
        endpointLabel: `/camporee-events/${eventId}/judge-assignments`,
      }),
    };
  }

  // No revalidatePath here: it would make this response wait for a full
  // server render of the camporee page. The client applies the returned
  // assignment immediately and refreshes the route in the background.
  return { success: "Asignación guardada.", assignment: readAssignment(created) };
}

export async function replaceCamporeeEventJudgeAssignmentAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const isUnion = readBoolean(formData, "is_union");
  const permissionError = await assertCanManageJudgeAssignments(isUnion);
  if (permissionError) return { error: permissionError };

  const assignmentId = readString(formData, "assignment_id");
  const eventId = readPositiveNumber(formData, "event_id");
  const clubSectionId = readPositiveNumber(formData, "club_section_id");
  const judgeId = readString(formData, "camporee_judge_id");
  const judgeRole = readString(formData, "judge_role") as CamporeeJudgeRole;

  if (!assignmentId || !eventId || !clubSectionId || !judgeId) {
    return { error: "Faltan datos para reemplazar la asignación." };
  }
  if (judgeRole !== "primary" && judgeRole !== "assistant") {
    return { error: "El rol de juez es inválido." };
  }

  let created: unknown;
  let removed = false;
  try {
    await deleteCamporeeEventJudgeAssignment(assignmentId);
    removed = true;
    created = await assignCamporeeEventJudge(eventId, {
      camporee_judge_id: judgeId,
      club_section_id: clubSectionId,
      judge_role: judgeRole,
      camporee_club_id: readPositiveNumber(formData, "camporee_club_id"),
    });
  } catch (error) {
    // The new judge was refused after the old one left: put the old one back so
    // the section does not end up without a judge. The first error is the one shown.
    if (removed) {
      await updateCamporeeEventJudgeAssignment(assignmentId, { active: true }).catch(
        () => undefined,
      );
    }
    return {
      error: getActionErrorMessage(error, "No se pudo reemplazar la asignación.", {
        endpointLabel: `/camporee-events/${eventId}/judge-assignments`,
      }),
    };
  }

  return { success: "Asignación actualizada.", assignment: readAssignment(created) };
}

export async function updateCamporeeEventJudgeAssignmentAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const isUnion = readBoolean(formData, "is_union");
  const permissionError = await assertCanManageJudgeAssignments(isUnion);
  if (permissionError) return { error: permissionError };

  const assignmentId = readString(formData, "assignment_id");
  if (!assignmentId) return { error: "No se pudo identificar la asignación." };

  const camporeeId = readPositiveNumber(formData, "camporee_id");
  const judgeRole = readString(formData, "judge_role") as CamporeeJudgeRole;

  try {
    await updateCamporeeEventJudgeAssignment(assignmentId, {
      ...(judgeRole === "primary" || judgeRole === "assistant"
        ? { judge_role: judgeRole }
        : {}),
      ...(formData.has("active") ? { active: readBoolean(formData, "active") } : {}),
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo actualizar la asignación.", {
        endpointLabel: `/camporee-event-judge-assignments/${assignmentId}`,
      }),
    };
  }

  revalidatePath(getCamporeePath(camporeeId, isUnion));
  return { success: "Asignación actualizada." };
}

export async function deleteCamporeeEventJudgeAssignmentAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const isUnion = readBoolean(formData, "is_union");
  const permissionError = await assertCanManageJudgeAssignments(isUnion);
  if (permissionError) return { error: permissionError };

  const assignmentId = readString(formData, "assignment_id");
  if (!assignmentId) return { error: "No se pudo identificar la asignación." };

  try {
    await deleteCamporeeEventJudgeAssignment(assignmentId);
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo eliminar la asignación.", {
        endpointLabel: `/camporee-event-judge-assignments/${assignmentId}`,
      }),
    };
  }

  return { success: "Asignación eliminada." };
}

export async function submitCamporeeEventScoreAction(
  _: CamporeeScoringActionState,
  formData: FormData,
): Promise<CamporeeScoringActionState> {
  const permissionError = await assertCanUpdateScoring();
  if (permissionError) return { error: permissionError };

  const eventId = readPositiveNumber(formData, "event_id");
  const clubSectionId = readPositiveNumber(formData, "club_section_id");
  if (!eventId || !clubSectionId) return { error: "Faltan datos del puntaje." };

  const camporeeId = readPositiveNumber(formData, "camporee_id");
  const isUnion = readBoolean(formData, "is_union");
  const source = readString(formData, "source") === "admin_override"
    ? "admin_override"
    : "manual_lf";
  const expectedActiveResultId = readString(formData, "expected_active_result_id");
  const notes = readString(formData, "notes");

  try {
    await submitCamporeeEventScore(eventId, clubSectionId, {
      source,
      notes: notes || undefined,
      items: readJson(formData, "items", []),
      ...(expectedActiveResultId
        ? { expected_active_result_id: expectedActiveResultId }
        : {}),
    });
  } catch (error) {
    return {
      error: getActionErrorMessage(error, "No se pudo guardar el puntaje.", {
        endpointLabel: `/camporee-events/${eventId}/sections/${clubSectionId}/scores`,
      }),
    };
  }

  revalidatePath(getCamporeePath(camporeeId, isUnion));
  return {
    success: expectedActiveResultId ? "Corrección guardada." : "Puntaje guardado.",
    scoreMode: expectedActiveResultId ? "correction" : "official",
  };
}

export async function assertCanReadCamporeeScoringAction() {
  const user = await requireAdminUser();
  // Gates identical on campamentos-list-local and -union.
  return canCapability(user, camporeeScreenId("local"), "scoring.read");
}
