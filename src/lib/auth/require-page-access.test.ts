import { describe, expect, it } from "vitest";

import {
  canAccessDashboardPath,
  resolveNavAccessForPath,
} from "./require-page-access";
import { buildUser } from "@/lib/auth/testing/auth-user-fixture";


describe("resolveNavAccessForPath", () => {
  it("maps /dashboard exactly to dashboard:read", () => {
    expect(resolveNavAccessForPath("/dashboard")?.permissions).toEqual([
      "dashboard:read",
    ]);
  });

  it("does not treat /dashboard as prefix of nested routes", () => {
    expect(resolveNavAccessForPath("/dashboard/finances")?.permissions).toEqual(
      ["finances:read"],
    );
  });

  it("matches the longest nested catalog path", () => {
    const access = resolveNavAccessForPath(
      "/dashboard/catalogs/finance-categories",
    );
    expect(access?.permissions).toContain("catalogs:read");
    expect(access?.capability).toBe("catalogs.edit");
  });
});

describe("canAccessDashboardPath", () => {
  it("lets super-admin through without the page permission", () => {
    expect(
      canAccessDashboardPath(buildUser(["super-admin"], []), "/dashboard/users"),
    ).toBe(true);
  });

  it("blocks a coordinator from finances without finances:read", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["coordinator"], ["dashboard:read", "users:read"]),
        "/dashboard/finances",
      ),
    ).toBe(false);
  });

  it("allows a director-lf with finances:read", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["finances:read"]),
        "/dashboard/finances/123",
      ),
    ).toBe(true);
  });

  it("blocks catalog CRUD when catalogs:read is present without admin role", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["catalogs:read", "countries:read"]),
        "/dashboard/catalogs/countries",
      ),
    ).toBe(false);
  });

  it("denies an empty pathname", () => {
    expect(
      canAccessDashboardPath(buildUser(["director-lf"], ["dashboard:read"]), ""),
    ).toBe(false);
  });

  it("denies an unmapped dashboard URL", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["dashboard:read"]),
        "/dashboard/unknown-shell",
      ),
    ).toBe(false);
  });

  it("gates materials request deep links with materiales:read", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["dashboard:read"]),
        "/dashboard/materials/request/FOLIO-1",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["materiales:read"]),
        "/dashboard/materials/request/FOLIO-1",
      ),
    ).toBe(true);
  });

  it("requires super-admin for the global audit viewer", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["admin"], ["audit:read", "roles:read"]),
        "/dashboard/configuration/audit",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["super-admin"], []),
        "/dashboard/configuration/audit",
      ),
    ).toBe(true);
  });

  it("requires super-admin for direct user-permissions", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["admin"], ["permissions:assign", "permissions:read"]),
        "/dashboard/rbac/user-permissions",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["super-admin"], []),
        "/dashboard/rbac/user-permissions",
      ),
    ).toBe(true);
  });

  it("no longer opens the retired enrollments queue", () => {
    expect(
      canAccessDashboardPath(buildUser(["admin"], ["investiture:read"]), "/dashboard/enrollments"),
    ).toBe(false);
  });

  it("requires ecclesiastical_years:read plus admin role for year-end (read-only screen)", () => {
    expect(
      canAccessDashboardPath(buildUser(["admin"], ["permissions:read"]), "/dashboard/year-end"),
    ).toBe(false);
    expect(
      canAccessDashboardPath(buildUser(["admin"], ["ecclesiastical_years:read"]), "/dashboard/year-end"),
    ).toBe(true);
    expect(
      canAccessDashboardPath(buildUser(["assistant-admin"], ["ecclesiastical_years:read"]), "/dashboard/year-end"),
    ).toBe(true);
    expect(
      canAccessDashboardPath(buildUser(["coordinator"], ["ecclesiastical_years:read"]), "/dashboard/year-end"),
    ).toBe(false);
  });

  it("lets admin open jobs without permissions:read", () => {
    expect(
      canAccessDashboardPath(buildUser(["admin"], []), "/dashboard/system/jobs"),
    ).toBe(true);
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["permissions:read"]),
        "/dashboard/system/jobs",
      ),
    ).toBe(false);
  });

  it("requires certifications:configure for the GM catalog editor", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["catalogs:read", "user_certifications:read"]),
        "/dashboard/catalogs/certifications",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["certifications:configure"]),
        "/dashboard/catalogs/certifications",
      ),
    ).toBe(true);
  });

  it("requires both roles:read and permissions:read for the RBAC matrix", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["admin"], ["roles:read"]),
        "/dashboard/configuration/matrix",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["admin"], ["roles:read", "permissions:read"]),
        "/dashboard/configuration/matrix",
      ),
    ).toBe(true);
  });

  it("requires clubs:create for club new and import, not director-lf", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["clubs:read"]),
        "/dashboard/clubs/new",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["clubs:read"]),
        "/dashboard/clubs/import",
      ),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["assistant-admin"], ["clubs:create"]),
        "/dashboard/clubs/new",
      ),
    ).toBe(true);
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["clubs:read"]),
        "/dashboard/clubs",
      ),
    ).toBe(true);
  });
});

describe("canAccessDashboardPath for pastor-only users", () => {
  // Pastor has several read permissions in the seed; none of them may open
  // anything besides the pastor's own queues.
  const pastorPermissions = [
    "dashboard:read",
    "clubs:read",
    "reports:read",
    "catalogs:read",
    "classes:read",
    "service_credentials:review",
    "club_enrollments:validate",
  ];
  const pastor = buildUser(["pastor"], pastorPermissions);

  it("opens the authorization list and its detail", () => {
    expect(canAccessDashboardPath(pastor, "/dashboard/investiture-requests")).toBe(true);
    expect(canAccessDashboardPath(pastor, "/dashboard/investiture-requests/9b0e")).toBe(true);
  });

  it("keeps /dashboard reachable so the home page can redirect", () => {
    expect(canAccessDashboardPath(pastor, "/dashboard")).toBe(true);
  });

  it("blocks every other dashboard page even with the permission", () => {
    expect(canAccessDashboardPath(pastor, "/dashboard/reports")).toBe(false);
    expect(canAccessDashboardPath(pastor, "/dashboard/investiture-settings")).toBe(false);
  });

  it("opens the clubs of their districts: the list and the detail, nothing else under clubs", () => {
    expect(canAccessDashboardPath(pastor, "/dashboard/clubs")).toBe(true);
    expect(canAccessDashboardPath(pastor, "/dashboard/clubs/42")).toBe(true);
    expect(canAccessDashboardPath(pastor, "/dashboard/clubs/evidence-folders")).toBe(false);
    expect(canAccessDashboardPath(pastor, "/dashboard/clubs/new")).toBe(false);
    expect(canAccessDashboardPath(pastor, "/dashboard/clubs/42/edit")).toBe(false);
  });

  it("opens the activities list and an activity, read only: never create or edit", () => {
    const reader = buildUser(["pastor"], [...pastorPermissions, "activities:read"]);
    expect(canAccessDashboardPath(reader, "/dashboard/clubs/activities")).toBe(true);
    expect(canAccessDashboardPath(reader, "/dashboard/clubs/activities/7")).toBe(true);
    expect(canAccessDashboardPath(reader, "/dashboard/clubs/activities/new")).toBe(false);
    expect(canAccessDashboardPath(reader, "/dashboard/clubs/activities/7/edit")).toBe(false);
    expect(canAccessDashboardPath(pastor, "/dashboard/clubs/activities")).toBe(false);
  });

  it("opens the credential review and enrollment validation queues the sidebar shows", () => {
    expect(canAccessDashboardPath(pastor, "/dashboard/service-credentials")).toBe(true);
    expect(canAccessDashboardPath(pastor, "/dashboard/club-enrollments")).toBe(true);
  });

  it("still applies each queue's own gate", () => {
    const authorizerOnly = buildUser(["pastor"], ["dashboard:read"]);
    expect(canAccessDashboardPath(authorizerOnly, "/dashboard/investiture-requests")).toBe(true);
    expect(canAccessDashboardPath(authorizerOnly, "/dashboard/service-credentials")).toBe(false);
    expect(canAccessDashboardPath(authorizerOnly, "/dashboard/club-enrollments")).toBe(false);
  });

  it("treats a pastor who also has the base user role the same", () => {
    const promoted = buildUser(["pastor", "user"], pastorPermissions);
    expect(canAccessDashboardPath(promoted, "/dashboard/service-credentials")).toBe(true);
    expect(canAccessDashboardPath(promoted, "/dashboard/clubs")).toBe(true);
    expect(canAccessDashboardPath(promoted, "/dashboard/reports")).toBe(false);
  });

  it("does not restrict a pastor who also holds another admin role", () => {
    const both = buildUser(["pastor", "director-lf"], ["dashboard:read", "clubs:read"]);
    expect(canAccessDashboardPath(both, "/dashboard/clubs")).toBe(true);
  });
});

describe("canAccessDashboardPath for «Progreso anual» and its old paths", () => {
  it("closes the deleted member breakdown even with a member ranking read", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["member_rankings:read_lf"]),
        "/dashboard/member-rankings/42/breakdown",
      ),
    ).toBe(false);
  });

  it.each([
    ["director-union", "section_rankings:read_union"],
    ["director-dia", "section_rankings:read_division"],
  ])("%s still reaches the section paths that redirect into the tab", (role, section) => {
    const user = buildUser([role], [section]);
    expect(canAccessDashboardPath(user, "/dashboard/section-rankings")).toBe(true);
    expect(canAccessDashboardPath(user, "/dashboard/section-rankings/7/members")).toBe(true);
  });

  it("keeps the budget routes reachable without a sidebar leaf", () => {
    const user = buildUser(["director-union"], ["ranking_weights:read"]);
    for (const path of [
      "/dashboard/annual-folders/ranking-config",
      "/dashboard/annual-folders/ranking-config/new",
      "/dashboard/annual-folders/ranking-config/tiers",
    ]) {
      expect(canAccessDashboardPath(user, path), path).toBe(true);
    }
  });

  it("opens the club page with the rankings read", () => {
    const user = buildUser(["director-lf"], ["rankings:read"]);
    expect(canAccessDashboardPath(user, "/dashboard/annual-folders/rankings/7")).toBe(true);
    expect(canAccessDashboardPath(buildUser(["director-lf"], []), "/dashboard/annual-folders/rankings")).toBe(false);
  });
});

describe("canAccessDashboardPath for certificate bulk imports", () => {
  it.each(["director-lf", "assistant-lf", "admin"])("opens it for %s", (role) => {
    expect(
      canAccessDashboardPath(buildUser([role], []), "/dashboard/certificate-bulk-imports"),
    ).toBe(true);
  });

  it.each(["director-union", "assistant-union", "director-dia", "assistant-dia"])(
    "hides it from %s (the reviewer scope is global or local field only)",
    (role) => {
      expect(
        canAccessDashboardPath(buildUser([role], []), "/dashboard/certificate-bulk-imports"),
      ).toBe(false);
    },
  );
});

describe("canAccessDashboardPath for evidence folder templates", () => {
  it("hides the folder list and the templates from a coordinator (D1)", () => {
    const coordinator = buildUser(["coordinator"], ["evidence_folders:read"]);
    expect(
      canAccessDashboardPath(coordinator, "/dashboard/clubs/evidence-folders"),
    ).toBe(false);
    expect(
      canAccessDashboardPath(coordinator, "/dashboard/clubs/evidence-folders/templates"),
    ).toBe(false);
  });

  it("opens the folder list with annual_folders:read or annual_folders:evaluate", () => {
    for (const permission of ["annual_folders:read", "annual_folders:evaluate"]) {
      expect(
        canAccessDashboardPath(
          buildUser(["director-dia"], [permission]),
          "/dashboard/clubs/evidence-folders",
        ),
        permission,
      ).toBe(true);
    }
  });

  it("opens the templates with annual_folder_templates:read", () => {
    expect(
      canAccessDashboardPath(
        buildUser(["director-lf"], ["evidence_folders:read", "annual_folder_templates:read"]),
        "/dashboard/clubs/evidence-folders/templates",
      ),
    ).toBe(true);
  });
});
