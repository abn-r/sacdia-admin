import {
  CLASSES_READ,
  CLASSES_SUBMIT_PROGRESS,
  CLUBS_UPDATE,
  MATERIALS_CREATE,
  MATERIALS_UPLOAD_RECEIPT,
  UNITS_READ,
  CLUB_ROLES_READ,
  USERS_READ_DETAIL,
} from "@/lib/auth/permissions";

import type { ScreenDefinition } from "../types";
import { capabilityAccess } from "./_helpers";

/**
 * App-only screens (Flutter). Admin screens that the app also shows keep
 * `surfaces: ["admin", "app"]` in their family file; this file is the rest.
 *
 * Paths are Flutter routes (`RouteNames`), not `/dashboard/*`.
 */
export const appScreens: ScreenDefinition[] = [
  {
    id: "coordinator-hub",
    path: "/coordinator",
    surfaces: ["app"],
    // analytics.controller.ts L63-64 GET sla-dashboard
    // class @SkipPermissions + method @GlobalRoles('admin','coordinator').
    // Distinct from admin `coordination` (`/admin/coordination` =
    // coordination:manage + users.manage_in_scope). The backend publishes the
    // alias-expanded rule as `coordination.hub_view`.
    viewAny: capabilityAccess("coordination.hub_view"),
    capabilities: [],
  },
  {
    id: "app-members",
    path: "/home/members",
    surfaces: ["app"],
    // GET club members is club_roles:read: an instructor consults the list
    // without users:read_detail and gets the basic profile.
    viewAny: { permissions: [USERS_READ_DETAIL, CLUB_ROLES_READ] },
    capabilities: [],
  },
  {
    id: "app-club",
    path: "/home/club",
    surfaces: ["app"],
    // Management shortcut. GET club info is clubs:read; tile stays clubs:update
    // so members with read-only do not see it.
    viewAny: { permissions: [CLUBS_UPDATE] },
    capabilities: [],
  },
  {
    id: "app-units",
    path: "/home/units",
    surfaces: ["app"],
    // GET clubs/:clubId/units is units:read, the only one unit leaders hold.
    // The home tile is narrower and decided in the app (`canSeeSectionUnits`).
    viewAny: { permissions: [UNITS_READ] },
    capabilities: [],
  },
  {
    id: "app-grouped-class",
    path: "/home/grouped-class",
    surfaces: ["app"],
    // UserClassesController writes: classes.controller.ts L179+.
    viewAny: { permissions: [CLASSES_SUBMIT_PROGRESS] },
    capabilities: [],
  },
  {
    id: "app-materials",
    path: "/home/materials",
    surfaces: ["app"],
    // Orders of the section: whoever orders, and the treasury that pays them.
    // Not materiales:read, which territorial roles hold (admin materials-inbox).
    viewAny: { permissions: [MATERIALS_CREATE, MATERIALS_UPLOAD_RECEIPT] },
    capabilities: [],
  },
  {
    id: "app-materials-new",
    path: "/home/materials/catalog",
    surfaces: ["app"],
    // POST /materials/orders — orders.controller.ts. Catalog and cart.
    viewAny: { permissions: [MATERIALS_CREATE] },
    capabilities: [],
  },
  {
    id: "app-classes",
    path: "/home/classes",
    surfaces: ["app"],
    // GET user classes — classes.controller.ts L157.
    viewAny: { permissions: [CLASSES_READ] },
    capabilities: [],
  },
  {
    id: "app-section-investiture",
    path: "/home/investiture",
    surfaces: ["app"],
    // Present/add/remove/change dates — investiture-authorization-requests
    // controller; the service checks the board role of the ACTIVE assignment.
    viewAny: capabilityAccess("investiture.board"),
    capabilities: [],
  },
  {
    id: "app-investiture-authorizer",
    path: "/investiture/authorize",
    surfaces: ["app"],
    // GET/POST investiture-requests for authorizers (pastor / Campo, compared
    // literally by the service and published as one capability).
    viewAny: capabilityAccess("investiture.authorize_requests"),
    capabilities: [],
  },
  // Territorial supervision (Unión / División) in the app. Each function has its
  // own capability; the persona key only opens the hub. Services stay the
  // authority on scope. Routes nest under `/supervision`.
  {
    id: "supervision-hub",
    path: "/supervision",
    surfaces: ["app"],
    // Persona: Unión and División roles, even with an unconfigured territory
    // (the hub then shows only «Territorio sin configurar»).
    viewAny: capabilityAccess("supervision.app_view"),
    capabilities: [],
  },
  {
    id: "supervision-enrollments",
    path: "/supervision/enrollments",
    surfaces: ["app"],
    viewAny: capabilityAccess("club_enrollments.validate"),
    capabilities: [],
  },
  {
    id: "supervision-folders",
    // Also serves `/supervision/folders/:folderId`.
    path: "/supervision/folders",
    surfaces: ["app"],
    viewAny: capabilityAccess("folders.view"),
    capabilities: [],
  },
  {
    id: "supervision-requests",
    path: "/supervision/requests",
    surfaces: ["app"],
    viewAny: capabilityAccess("requests.review_territory"),
    capabilities: [],
  },
  {
    id: "supervision-operations",
    path: "/supervision/operations",
    surfaces: ["app"],
    viewAny: capabilityAccess("analytics.operations_dashboard"),
    capabilities: [],
  },
  {
    id: "supervision-clubs",
    // Also serves `/supervision/clubs/:clubId`.
    path: "/supervision/clubs",
    surfaces: ["app"],
    viewAny: capabilityAccess("clubs.view_territory"),
    capabilities: [],
  },
  {
    id: "supervision-reports",
    path: "/supervision/reports",
    surfaces: ["app"],
    viewAny: capabilityAccess("reports.view_territory"),
    capabilities: [],
  },
  {
    id: "supervision-annual-progress",
    path: "/supervision/annual-progress",
    surfaces: ["app"],
    viewAny: capabilityAccess("annual_progress.view_territory"),
    capabilities: [],
  },
  {
    id: "supervision-union-camporees",
    path: "/supervision/union-camporees",
    surfaces: ["app"],
    // Unión only (and super-admin): División never sees the camporee entry.
    viewAny: capabilityAccess("union_camporees.approve_registrations"),
    capabilities: [],
  },
  {
    id: "supervision-union-camporee-approvals",
    path: "/supervision/union-camporees/:camporeeId/approvals",
    surfaces: ["app"],
    viewAny: capabilityAccess("union_camporees.approve_registrations"),
    capabilities: [],
  },
  {
    id: "supervision-union-camporee-orders",
    path: "/supervision/union-camporees/:camporeeId/orders",
    surfaces: ["app"],
    viewAny: capabilityAccess("camporee_orders.configure_offering"),
    capabilities: [],
  },
];
