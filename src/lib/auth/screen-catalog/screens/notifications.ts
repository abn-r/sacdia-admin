import {
  NOTIFICATIONS_BROADCAST,
  NOTIFICATIONS_READ_HISTORY,
  NOTIFICATIONS_SEND,
} from "@/lib/auth/permissions";

import type { ScreenDefinition } from "../types";
import { capabilityAccess, viewOnlyScreen } from "./_helpers";

export const notificationsScreens: ScreenDefinition[] = [
  {
    id: "notifications-hub",
    surfaces: ["admin"],
    // Compose is a sheet route of the notifications page.
    path: "/dashboard/notifications/new",
    // POST /admin/notifications/sends/user (`notifications:send`) and
    // /sends/territory, /sends/all (`notifications:broadcast`); the class keeps
    // @GlobalRoles(ADMIN, SUPER_ADMIN) (contract §2.2, §3.4).
    viewAny: { permissions: [NOTIFICATIONS_SEND, NOTIFICATIONS_BROADCAST] },
    capabilities: [
      {
        id: "send_direct",
        kind: "button",
        gate: { permissions: [NOTIFICATIONS_SEND] },
      },
      {
        id: "send_territory",
        kind: "button",
        gate: { permissions: [NOTIFICATIONS_BROADCAST] },
      },
      {
        id: "broadcast",
        kind: "button",
        gate: { permissions: [NOTIFICATIONS_BROADCAST] },
      },
    ],
  },
  // GET /admin/notifications/sends* and /auto/*: `notifications:read_history` (contract §3.3).
  viewOnlyScreen("notifications-history", {
    permissions: [NOTIFICATIONS_READ_HISTORY],
  }),
  {
    // Platform configuration (`system.config.read`); PATCH settings share it.
    id: "notifications-categories",
    surfaces: ["admin"],
    // Tab of the notifications page; the old route redirects there.
    path: "/dashboard/configuration/notifications/categories",
    viewAny: capabilityAccess("system.config.read"),
    capabilities: [
      { id: "update", kind: "button", gate: capabilityAccess("system.config.read") },
    ],
  },
];
