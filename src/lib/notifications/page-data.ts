import type { AuthUser } from "@/lib/auth/types";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";
import {
  getNotificationDestinations,
  getNotificationSend,
  type NotificationDestinations,
} from "@/lib/api/notifications";
import {
  allowedComposeKinds,
  prefillFromSend,
  type ComposeKind,
  type ComposePermissions,
  type ComposePrefill,
} from "@/lib/notifications/compose";
import { parseSendParam } from "@/lib/notifications/sends-view";

/** Who may do what on Notificaciones (screen catalog, contract §5.2). */
export function notificationsAccess(user: AuthUser) {
  const compose: ComposePermissions = {
    user: canCapability(user, "notifications-hub", "send_direct"),
    territory_role: canCapability(user, "notifications-hub", "send_territory"),
    all: canCapability(user, "notifications-hub", "broadcast"),
  };
  return {
    sent: canViewScreen(user, "notifications-history"),
    notices: canViewScreen(user, "notifications-categories"),
    editNotices: canCapability(user, "notifications-categories", "update"),
    compose,
  };
}

/** Viewer's territory in words, before any API answer: «Sistema» or the node name. */
export function viewerPlace(user: AuthUser): { isSystem: boolean; name: string | null } {
  const scope = resolveAdminTerritoryScope(user);
  switch (scope.level) {
    case "all":
      return { isSystem: true, name: null };
    case "division":
      return { isSystem: false, name: scope.divisionName ?? null };
    case "union":
      return { isSystem: false, name: scope.unionName ?? null };
    default:
      return { isSystem: false, name: scope.localFieldName ?? null };
  }
}

export function actorName(user: AuthUser): string {
  return [user.name, user.paternal_last_name].filter(Boolean).join(" ").trim() || user.email;
}

export type ComposeSheetData = {
  kinds: ComposeKind[];
  anchor: NotificationDestinations | null;
  place: string | null;
  isSystem: boolean;
  prefill: ComposePrefill | null;
};

/**
 * Data of «Nueva notificación»: allowed destinations, the viewer's node for
 * the cascading selects and, for «Duplicar como nueva» (`?from=`), the
 * original send. Null when the viewer may not send at all.
 */
export async function loadComposeSheet(
  user: AuthUser,
  from: string | string[] | undefined,
): Promise<ComposeSheetData | null> {
  const kinds = allowedComposeKinds(notificationsAccess(user).compose);
  if (kinds.length === 0) return null;
  const logId = parseSendParam(Array.isArray(from) ? from[0] : from);
  const [anchor, original] = await Promise.all([
    kinds.includes("territory_role") ? getNotificationDestinations().catch(() => null) : Promise.resolve(null),
    logId !== null ? getNotificationSend(logId).catch(() => null) : Promise.resolve(null),
  ]);
  const place = viewerPlace(user);
  return {
    kinds,
    anchor,
    place: anchor && anchor.node.level !== "system" ? anchor.node.name : place.name,
    isSystem: anchor ? anchor.node.level === "system" : place.isSystem,
    prefill: original ? prefillFromSend(original) : null,
  };
}
