"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getActionErrorMessage, getApiErrorCode } from "@/lib/api/action-error";
import { ApiError } from "@/lib/api/client";
import {
  patchNotificationCategory,
  sendNotificationToAll,
  sendNotificationToTerritory,
  sendNotificationToUser,
  type NotificationAudience,
  type NotificationCategoryField,
  type NotificationTerritoryLevel,
} from "@/lib/api/notifications";
import { requireCapability } from "@/lib/auth/require-capability";
import { isNotificationCategory } from "@/lib/notifications/categories";
import { BODY_MAX, TITLE_MAX } from "@/lib/notifications/compose";

export type SendNotificationInput = {
  title: string;
  body: string;
  clientRequestId: string;
} & (
  | { kind: "user"; userId: string }
  | {
      kind: "territory_role";
      level: NotificationTerritoryLevel;
      id: number;
      clubTypeId: number | null;
      audience: NotificationAudience;
    }
  | { kind: "all" }
);

export type SendNotificationResult =
  | { ok: true; logId: number; people: number; queued: boolean }
  | { ok: false; error: string; code?: string };

const CAPABILITY: Record<SendNotificationInput["kind"], string> = {
  user: "send_direct",
  territory_role: "send_territory",
  all: "broadcast",
};

/** API codes with their own words in the sheet (contract §3.1). */
const SEND_ERROR_CODES = [
  "NOTIF_AUDIENCE_EMPTY",
  "NOTIF_TARGET_OUT_OF_SCOPE",
  "NOTIF_TARGET_NOT_FOUND",
  "NOTIF_RECIPIENT_INACTIVE",
  "NOTIF_BROADCAST_QUEUE_UNAVAILABLE",
  "NOTIF_SEND_FORBIDDEN",
  "ADMIN_USER_SCOPE_MISSING",
] as const;

/** B1: these answer with their own message; the sheet shows it as is in an error toast. */
const BACKEND_MESSAGE_CODES: readonly string[] = ["NOTIF_BROADCAST_QUEUE_UNAVAILABLE", "NOTIF_SEND_FORBIDDEN"];

type SendErrorCode = (typeof SEND_ERROR_CODES)[number];

function isSendErrorCode(code: string | undefined): code is SendErrorCode {
  return (SEND_ERROR_CODES as readonly string[]).includes(code ?? "");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEVELS: readonly NotificationTerritoryLevel[] = ["division", "union", "local_field", "club", "club_section"];
const AUDIENCES: readonly NotificationAudience[] = ["membership", "board", "counselors", "parents"];

export async function sendNotificationAction(
  input: SendNotificationInput,
): Promise<SendNotificationResult> {
  const gate = await requireCapability("notifications-hub", CAPABILITY[input.kind] ?? "send_direct");
  if (!gate.ok) return { ok: false, error: gate.error };
  const t = await getTranslations("notifications.compose.errors");

  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body || title.length > TITLE_MAX || body.length > BODY_MAX) {
    return { ok: false, error: t("invalid") };
  }
  const base = {
    title,
    body,
    ...(UUID_RE.test(input.clientRequestId) ? { client_request_id: input.clientRequestId } : {}),
  };

  try {
    let result;
    if (input.kind === "user") {
      if (!UUID_RE.test(input.userId)) return { ok: false, error: t("invalid") };
      result = await sendNotificationToUser({ ...base, user_id: input.userId });
    } else if (input.kind === "territory_role") {
      if (
        !LEVELS.includes(input.level) ||
        !Number.isInteger(input.id) ||
        input.id < 1 ||
        !AUDIENCES.includes(input.audience)
      ) {
        return { ok: false, error: t("invalid") };
      }
      result = await sendNotificationToTerritory({
        ...base,
        level: input.level,
        id: input.id,
        audience: input.audience,
        ...(input.clubTypeId && input.clubTypeId > 0 ? { club_type_id: input.clubTypeId } : {}),
      });
    } else {
      result = await sendNotificationToAll(base);
    }
    revalidatePath("/dashboard/notifications");
    return { ok: true, logId: result.log_id, people: result.people, queued: result.queued };
  } catch (error) {
    const code = getApiErrorCode(error);
    if (code && BACKEND_MESSAGE_CODES.includes(code)) {
      const message = error instanceof ApiError && error.message.trim() ? error.message : t(code as SendErrorCode);
      return { ok: false, error: message, code };
    }
    if (isSendErrorCode(code)) return { ok: false, error: t(code), code };
    return { ok: false, error: getActionErrorMessage(error, t("failed")), code };
  }
}

export type UpdateCategoryResult = { ok: true } | { ok: false; error: string };

/** One switch of an automatic notice; the backend audits it (S4). */
export async function updateNotificationCategoryAction(input: {
  category: string;
  field: NotificationCategoryField;
  value: boolean;
}): Promise<UpdateCategoryResult> {
  const gate = await requireCapability("notifications-categories", "update");
  if (!gate.ok) return { ok: false, error: gate.error };
  const t = await getTranslations("notifications.notices.errors");

  if (
    !isNotificationCategory(input.category) ||
    (input.field !== "mobileEnabled" && input.field !== "defaultEnabled") ||
    typeof input.value !== "boolean"
  ) {
    return { ok: false, error: t("save") };
  }

  try {
    await patchNotificationCategory({ category: input.category, [input.field]: input.value });
    revalidatePath("/dashboard/notifications");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: getActionErrorMessage(error, t("save")) };
  }
}
