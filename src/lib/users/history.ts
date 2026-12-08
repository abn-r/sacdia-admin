import type { AdminUserHistoryItem } from "@/lib/api/admin-users";
import { historyDayKey } from "@/lib/clubs/detail-history";

/** Keys under `people.userDetail.history.events`. */
export type UserHistoryMessageKey =
  | "accountActivated"
  | "accountDeactivated"
  | "updatedFields"
  | "updated"
  | "approved"
  | "rejected"
  | "sessionRevoked"
  | "sessionsRevokedAll"
  | "mfaReset"
  | "passwordSet"
  | "roleAssigned"
  | "roleRevoked"
  | "familyAdultClaimIssued"
  | "familyAdultClaimRedeemed"
  | "familyMajorityFrozen"
  | "familyMajorityReleased"
  | "familyMajorityBackfillReleased"
  | "familyPendingGuardianThawed"
  | "familyReleaseCompleted"
  | "familyReleaseEmailSet"
  | "familyReleaseThawed"
  | "familyOther"
  | "generic";

const MESSAGE_BY_KIND: Record<string, UserHistoryMessageKey> = {
  USER_APPROVED: "approved",
  USER_REJECTED: "rejected",
  USER_SESSION_REVOKED: "sessionRevoked",
  USER_SESSIONS_REVOKED_ALL: "sessionsRevokedAll",
  USER_MFA_RESET: "mfaReset",
  USER_PASSWORD_SET: "passwordSet",
  RBAC_GLOBAL_ROLE_ASSIGNED: "roleAssigned",
  RBAC_GLOBAL_ROLE_REVOKED: "roleRevoked",
  "family.adult_claim.issued": "familyAdultClaimIssued",
  "family.adult_claim.redeemed": "familyAdultClaimRedeemed",
  "family.majority.frozen": "familyMajorityFrozen",
  "family.majority.released": "familyMajorityReleased",
  "family.majority.backfill_released": "familyMajorityBackfillReleased",
  "family.pending_guardian.thawed": "familyPendingGuardianThawed",
  "family.release.completed": "familyReleaseCompleted",
  "family.release.email_set": "familyReleaseEmailSet",
  "family.release.thawed": "familyReleaseThawed",
};

/** Columns the backend may name in `details.fields` (a whitelist; names, never values). */
export const USER_HISTORY_FIELDS = [
  "active",
  "access_app",
  "access_panel",
  "approval_status",
] as const;
export type UserHistoryField = (typeof USER_HISTORY_FIELDS)[number];

export type UserHistoryMessage = {
  key: UserHistoryMessageKey;
  /** Known columns of `USER_UPDATED`, in the backend's order. */
  fields: UserHistoryField[];
  /** Columns outside the whitelist (kept raw so a newer backend never hides a change). */
  unknownFields: string[];
  count: number | null;
  roleName: string | null;
};

/** `details.fields` is a comma-joined string of column names, or null. */
export function parseHistoryFields(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
}

function isKnownField(name: string): name is UserHistoryField {
  return (USER_HISTORY_FIELDS as readonly string[]).includes(name);
}

function detailInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function detailString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** What to say about an event: a message key plus the facts the sentence needs. */
export function userHistoryMessage(
  item: Pick<AdminUserHistoryItem, "kind" | "details">,
): UserHistoryMessage {
  const details = item.details ?? {};
  const names = parseHistoryFields(details.fields);
  const base = {
    fields: names.filter(isKnownField),
    unknownFields: names.filter((name) => !isKnownField(name)),
    count: detailInt(details.count),
    roleName: detailString(details.role_name),
  };

  if (item.kind === "USER_UPDATED") {
    if (details.active === true) return { ...base, key: "accountActivated" };
    if (details.active === false) return { ...base, key: "accountDeactivated" };
    if (names.length > 0) return { ...base, key: "updatedFields" };
    return { ...base, key: "updated" };
  }

  const mapped = MESSAGE_BY_KIND[item.kind];
  if (mapped) return { ...base, key: mapped };
  if (item.kind.startsWith("family.")) return { ...base, key: "familyOther" };
  return { ...base, key: "generic" };
}

/** Visual family of an event, for the icon. */
export type UserHistoryGroup = "account" | "security" | "roles" | "family" | "other";

export function userHistoryGroup(kind: string): UserHistoryGroup {
  if (kind === "USER_UPDATED" || kind === "USER_APPROVED" || kind === "USER_REJECTED") return "account";
  if (
    kind === "USER_SESSION_REVOKED" ||
    kind === "USER_SESSIONS_REVOKED_ALL" ||
    kind === "USER_MFA_RESET" ||
    kind === "USER_PASSWORD_SET"
  ) {
    return "security";
  }
  if (kind.startsWith("RBAC_GLOBAL_ROLE_")) return "roles";
  if (kind.startsWith("family.")) return "family";
  return "other";
}

/** Events grouped by day in the display zone, keeping the server order (newest first). */
export function groupUserHistoryByDay(
  items: AdminUserHistoryItem[],
): { day: string; items: AdminUserHistoryItem[] }[] {
  const groups: { day: string; items: AdminUserHistoryItem[] }[] = [];
  for (const item of items) {
    const day = historyDayKey(item.created_at);
    const last = groups.at(-1);
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
