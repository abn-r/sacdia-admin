import {
  ACTIVITIES_CREATE,
  ACTIVITIES_DELETE,
  ACTIVITIES_READ,
  ACTIVITIES_UPDATE,
  ATTENDANCE_MANAGE,
  AWARD_CATEGORIES_READ,
  CLUB_MEMBERS_APPROVE,
  CLUB_ROLES_ASSIGN,
  CLUB_ROLES_REVOKE,
  CLUB_SECTIONS_CREATE,
  CLUB_SECTIONS_UPDATE,
  CLUBS_CREATE,
  CLUBS_DELETE,
  CLUBS_READ,
  CLUBS_UPDATE,
  CONSENT_VERIFY,
  COORDINATION_MANAGE,
  ECCLESIASTICAL_YEARS_READ,
  MEMBER_RANKING_WEIGHTS_READ,
  MOM_SUPERVISE,
  RANKING_WEIGHTS_READ,
  RANKING_WEIGHTS_WRITE,
  RANKINGS_READ,
  RANKINGS_RECALCULATE,
  REPORTS_DOWNLOAD,
  REPORTS_READ,
  REPORTS_UPDATE,
  REQUESTS_READ,
  REQUESTS_REVIEW,
  SECTION_RANKINGS_READ_CLUB,
  SECTION_RANKINGS_READ_DIVISION,
  SECTION_RANKINGS_READ_GLOBAL,
  SECTION_RANKINGS_READ_LF,
  SECTION_RANKINGS_READ_UNION,
  VALIDATION_READ,
} from "@/lib/auth/permissions";

import type { ScreenDefinition } from "../types";
import { capabilityAccess, catalogEditorAccess, viewOnlyScreen } from "./_helpers";

const EVIDENCE_FOLDERS_READ = "evidence_folders:read";
const ANNUAL_FOLDERS_EVALUATE = "annual_folders:evaluate";
const ANNUAL_FOLDERS_READ = "annual_folders:read";
const ANNUAL_FOLDER_TEMPLATES_READ = "annual_folder_templates:read";
const ANNUAL_FOLDER_TEMPLATES_DELETE = "annual_folder_templates:delete";

/**
 * Quarterly / annual reports are computed from the monthly ones: nobody fills
 * or finalizes them. `reports.view_periodic` is the server capability that
 * hides them from coordinators (403 PERIODIC_REPORTS_FORBIDDEN).
 */
function reportsPeriodicScreen(id: string, path: string): ScreenDefinition {
  return {
    id,
    surfaces: ["admin"],
    path,
    viewAny: capabilityAccess("reports.view_periodic", [REPORTS_READ]),
    capabilities: [
      { id: "generate", kind: "button", gate: { permissions: [REPORTS_UPDATE] } },
      // POST .../:id/regenerate: @ExactGlobalRoles(super-admin, admin) + reports:update.
      {
        id: "regenerate",
        kind: "button",
        gate: capabilityAccess("reports.regenerate_periodic", [REPORTS_UPDATE]),
      },
      { id: "download", kind: "button", gate: { permissions: [REPORTS_DOWNLOAD] } },
    ],
  };
}

export const clubsScreens: ScreenDefinition[] = [
  {
    id: "clubs",
    surfaces: ["admin"],
    viewAny: { permissions: [CLUBS_READ] },
    capabilities: [
      // POST /clubs — clubs.controller.ts @RequirePermissions('clubs:create')
      {
        id: "create",
        kind: "route",
        href: "/dashboard/clubs/new",
        gate: { permissions: [CLUBS_CREATE] },
      },
      {
        id: "bulk_create",
        kind: "route",
        href: "/dashboard/clubs/import",
        gate: { permissions: [CLUBS_CREATE] },
      },
      // PATCH /clubs/:clubId — clubs:update
      { id: "update", kind: "button", gate: { permissions: [CLUBS_UPDATE] } },
      // DELETE /clubs/:clubId — clubs:delete
      { id: "delete", kind: "button", gate: { permissions: [CLUBS_DELETE] } },
      // POST /clubs/:clubId/sections — club_sections:create
      {
        id: "sections.create",
        kind: "button",
        gate: { permissions: [CLUB_SECTIONS_CREATE] },
      },
      // PATCH /clubs/:clubId/sections/:sectionId — club_sections:update. Union
      // and division hold the permission (copied from assistant-lf) but only
      // read: the server capability leaves them out.
      {
        id: "sections.update",
        kind: "button",
        gate: capabilityAccess("club_sections.manage", [CLUB_SECTIONS_UPDATE]),
      },
      // POST /clubs/:clubId/sections/:sectionId/roles* and class counselors.
      // SectionRoleMutationPolicy admits only super-admin, admin, the local
      // field and the section director: the capability mirrors it, so
      // assistant-admin, union and division never see a button the API refuses.
      {
        id: "manage_roles",
        kind: "button",
        gate: capabilityAccess("club_roles.assign_section", [CLUB_ROLES_ASSIGN]),
      },
      // DELETE /clubs/:clubId/sections/:sectionId/roles/:assignmentId
      {
        id: "revoke_roles",
        kind: "button",
        gate: capabilityAccess("club_roles.assign_section", [CLUB_ROLES_REVOKE]),
      },
      // GET/POST /club-sections/:sectionId/annual-continuations from the club
      // detail. Union and division hold club_members:approve for other flows
      // (membership requests) but do not enroll: the capability leaves them out.
      {
        id: "annual_enroll",
        kind: "button",
        gate: capabilityAccess("club_members.annual_continuations", [CLUB_MEMBERS_APPROVE]),
      },
      // Reports tab of the club detail: GET clubs/:clubId/{quarterly,annual}-reports
      // (reports:read). The capability adds the district pastor (pastorDistrict
      // club routes) to everyone who reads the global report screens.
      {
        id: "reports",
        kind: "section",
        gate: capabilityAccess("reports.view_club_periodic", [REPORTS_READ]),
      },
      // GET clubs/:clubId/{quarterly,annual}-reports/:id/pdf (reports:download):
      // the PDF from the tab row, for those who cannot open the report screens.
      {
        id: "reports_download",
        kind: "button",
        gate: capabilityAccess("reports.view_club_periodic", [REPORTS_DOWNLOAD]),
      },
      {
        // POST /clubs/:clubId/sections/:sectionId/director-designation
        // `ALLOWED_DESIGNATION_ROLES` (service, literal) → backend capability.
        id: "designate_director",
        kind: "button",
        gate: capabilityAccess("club_roles.designate_director", [CLUB_ROLES_ASSIGN]),
      },
      {
        // POST /clubs/:clubId/sections/:sectionId/director-succession
        // @RequirePermissions assign+revoke + literal role list (service).
        id: "succeed_director",
        kind: "button",
        gate: capabilityAccess(
          "club_roles.succeed_director",
          [CLUB_ROLES_ASSIGN, CLUB_ROLES_REVOKE],
          { requireAll: true },
        ),
      },
    ],
  },
  {
    id: "annual_continuations",
    // Embedded in club detail (sections tab). Dedicated catalog path so
    // resolvePathEntry('/dashboard/clubs') stays clubs:read.
    path: "/dashboard/clubs/annual-continuations",
    titleKey: "enrollments",
    surfaces: ["admin", "app"],
    // Union/division roles hold club_members:approve but the API answers 403
    // for them: read the backend capability, with the permission as fallback.
    viewAny: capabilityAccess("club_members.annual_continuations", [CLUB_MEMBERS_APPROVE]),
    capabilities: [
      {
        id: "enroll",
        kind: "button",
        gate: capabilityAccess("club_members.annual_continuations", [CLUB_MEMBERS_APPROVE]),
      },
    ],
  },
  {
    id: "coordination",
    surfaces: ["admin"],
    // coordination.controller.ts:44-55 class-level
    // @RequirePermissions('coordination:manage') + @GlobalRoles matching
    // USER_MANAGEMENT_ROLES (admin/super-admin + lf/union/dia) →
    // `users.manage_in_scope`.
    viewAny: capabilityAccess("users.manage_in_scope", [COORDINATION_MANAGE]),
    // Writes (zones, zone districts, coordinator assignments, backfill) mirror
    // coordination.controller.ts: @ExactGlobalRoles(admin, assistant-admin,
    // super-admin, director-lf, assistant-lf), published as
    // `coordination.manage`. Reads keep the class-level @GlobalRoles, so union
    // and division still view the screen (viewAny above) without writing.
    capabilities: [
      { id: "manage", kind: "button", gate: capabilityAccess("coordination.manage") },
    ],
  },
  {
    id: "activities",
    surfaces: ["admin", "app"],
    // GET clubs/:clubId/activities — activities.controller.ts:65. No @GlobalRoles.
    // ClubRoles on writes is club-assignment scoped, stays API-side.
    viewAny: { permissions: [ACTIVITIES_READ] },
    capabilities: [
      { id: "create", kind: "button", gate: { permissions: [ACTIVITIES_CREATE] } },
      { id: "update", kind: "button", gate: { permissions: [ACTIVITIES_UPDATE] } },
      // Admin-only: the app mirror does not gate these yet.
      { id: "delete", kind: "button", surfaces: ["admin"], gate: { permissions: [ACTIVITIES_DELETE] } },
      {
        id: "attendance",
        kind: "button",
        surfaces: ["admin"],
        gate: { permissions: [ATTENDANCE_MANAGE, ACTIVITIES_UPDATE], requireAll: true },
      },
    ],
  },

  // Approve / reject: POST requests/transfers|assignments/:id/review needs
  // requests:review. Coordinators and pastors read the list without it.
  {
    ...viewOnlyScreen("requests-transfers", { permissions: [REQUESTS_READ] }),
    capabilities: [
      { id: "review", kind: "button", gate: { permissions: [REQUESTS_REVIEW] } },
    ],
  },
  {
    ...viewOnlyScreen("requests-assignments", { permissions: [REQUESTS_READ] }),
    capabilities: [
      { id: "review", kind: "button", gate: { permissions: [REQUESTS_REVIEW] } },
    ],
  },
  // Two reviewer profiles share the page (see membership-review-mode.ts):
  // club_members:approve reviews everything; consent:verify alone reviews only
  // minors' consent forms (coordinators). Backend: the list, consent-evidence
  // and verify-consent routes are any-of; approve/reject stay approve-only.
  {
    id: "requests-membership",
    surfaces: ["admin"],
    viewAny: { permissions: [CLUB_MEMBERS_APPROVE, CONSENT_VERIFY] },
    capabilities: [
      {
        id: "approve",
        kind: "button",
        gate: { permissions: [CLUB_MEMBERS_APPROVE] },
      },
      {
        id: "verify_consent",
        kind: "button",
        gate: { permissions: [CONSENT_VERIFY, CLUB_MEMBERS_APPROVE] },
      },
    ],
  },

  // Especialidades y clases: GET /evidence-review/* is guarded by
  // `validation:review` and the same set of roles that holds
  // `coordination.hub_view` (admins, coordinators and the local field). Union
  // and division hold the permission but never reach the queue.
  viewOnlyScreen(
    "validations-investitures",
    capabilityAccess("coordination.hub_view", [VALIDATION_READ]),
  ),

  {
    id: "clubs-evidence-folders-templates",
    surfaces: ["admin"],
    // GET /annual-folders/templates needs annual_folder_templates:read;
    // evidence_folders:read alone (coordinators) gets a 403.
    viewAny: { permissions: [ANNUAL_FOLDER_TEMPLATES_READ] },
    capabilities: [
      // DELETE /annual-folders/templates/:templateId (draft only) —
      // annual-folders.controller.ts @RequirePermissions('annual_folder_templates:delete')
      {
        id: "delete_draft",
        kind: "button",
        gate: { permissions: [ANNUAL_FOLDER_TEMPLATES_DELETE] },
      },
      // DELETE /annual-folders/templates/sections/:sectionId — same permission
      {
        id: "delete_section",
        kind: "button",
        gate: { permissions: [ANNUAL_FOLDER_TEMPLATES_DELETE] },
      },
    ],
  },
  {
    // The queue and the folder review. `annual_folders:evaluate` (field, union,
    // platform admins) works them; `annual_folders:read` (division) only
    // consults. Coordinators hold neither, so they no longer see the screen.
    // GET /annual-folders/evaluation/queue accepts either permission.
    // The app's screen of the same id is the club's OWN evidence folder
    // (evidence_folders:read): `appViewAny` keeps the Flutter mirror as it was.
    ...viewOnlyScreen(
      "clubs-evidence-folders-list",
      { permissions: [ANNUAL_FOLDERS_EVALUATE, ANNUAL_FOLDERS_READ] },
      { surfaces: ["admin", "app"] },
    ),
    appViewAny: { permissions: [EVIDENCE_FOLDERS_READ] },
    capabilities: [
      {
        // The old /dashboard/annual-folders and /evaluate pages only redirect
        // to the queue; they keep the queue's gate.
        id: "legacy_redirect",
        kind: "route",
        surfaces: ["admin"],
        href: "/dashboard/annual-folders",
        gate: { permissions: [ANNUAL_FOLDERS_EVALUATE, ANNUAL_FOLDERS_READ] },
      },
    ],
  },
  {
    ...viewOnlyScreen("annual-folders-rankings", { permissions: [RANKINGS_READ] }, { surfaces: ["admin", "app"] }),
    capabilities: [
      {
        // POST annual-folders/rankings/recalculate is @GlobalRoles(admin,
        // super_admin): a whole-system job. Admin surface only, so the app
        // dump does not change.
        id: "recalculate",
        kind: "button",
        surfaces: ["admin"],
        gate: { permissions: [RANKINGS_RECALCULATE], roles: ["admin"] },
      },
    ],
  },
  // Redirect routes, no longer sidebar leaves.
  viewOnlyScreen(
    "annual-folders-templates",
    { permissions: [ANNUAL_FOLDER_TEMPLATES_READ] },
    { path: "/dashboard/annual-folders/templates" },
  ),
  {
    // Tab of «Progreso anual», no sidebar leaf: the path keeps the redirect,
    // /new, /[id] and /tiers reachable.
    ...viewOnlyScreen(
      "annual-folders-ranking-config",
      { permissions: [RANKING_WEIGHTS_READ, MEMBER_RANKING_WEIGHTS_READ] },
      { path: "/dashboard/annual-folders/ranking-config" },
    ),
    capabilities: [
      {
        // POST/PATCH/DELETE annual-ranking-configs: ranking_weights:write. The
        // backend also requires the budget's union or field to be inside the
        // actor's territory; the page only lists unions and fields in scope.
        id: "manage_budgets",
        kind: "button",
        gate: { permissions: [RANKING_WEIGHTS_WRITE] },
      },
      {
        // PATCH ranking-tiers: the tiers are national, so only platform
        // admins edit them (@ExactGlobalRoles admin, assistant-admin).
        id: "edit_recognitions",
        kind: "button",
        gate: capabilityAccess("annual_progress.configure_national", [RANKING_WEIGHTS_WRITE]),
      },
    ],
  },
  viewOnlyScreen(
    "annual-folders-categories",
    { permissions: [AWARD_CATEGORIES_READ] },
    { path: "/dashboard/annual-folders/categories" },
  ),

  // Tab «Secciones» of «Progreso anual»; the old path only redirects there.
  viewOnlyScreen(
    "section-rankings",
    {
      permissions: [
        SECTION_RANKINGS_READ_CLUB,
        SECTION_RANKINGS_READ_LF,
        SECTION_RANKINGS_READ_UNION,
        SECTION_RANKINGS_READ_DIVISION,
        SECTION_RANKINGS_READ_GLOBAL,
      ],
    },
    { path: "/dashboard/section-rankings" },
  ),
  viewOnlyScreen("member-of-month", { permissions: [MOM_SUPERVISE] }),

  {
    id: "reports-list",
    surfaces: ["admin", "app"],
    viewAny: { permissions: [REPORTS_READ] },
    capabilities: [
      // POST /monthly-reports/sections/:id/:year/:month/deliver — reports:update;
      // the server refuses coordinators and club roles (the board hides it for them).
      { id: "deliver_late", kind: "button", surfaces: ["admin"], gate: { permissions: [REPORTS_UPDATE] } },
    ],
  },
  // Tabs and views of /reports; the old routes redirect there.
  viewOnlyScreen("reports-supervision", { permissions: [REPORTS_READ] }, { path: "/dashboard/reports/supervision" }),
  // Quarterly and annual club reports. quarterly-reports.controller.ts /
  // annual-reports.controller.ts: GET admin/* is reports:read, PATCH / regenerate /
  // finalize / generate are reports:update, GET :id/pdf is reports:download.
  // Admin-only: the app never shows these screens, so the Flutter fixture stays as is.
  reportsPeriodicScreen("reports-quarterly", "/dashboard/reports/quarterly"),
  reportsPeriodicScreen("reports-annual", "/dashboard/reports/annual"),

  // Read-only: the year closes by itself (year-end.controller.ts has only the
  // GET overview and closures, admin roles + ecclesiastical_years:read).
  viewOnlyScreen(
    "year-end",
    catalogEditorAccess([ECCLESIASTICAL_YEARS_READ]),
  ),
];
