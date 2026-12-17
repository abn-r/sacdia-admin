import { describe, expect, it } from "vitest";

import { buildAuthUser, buildUser } from "@/lib/auth/testing/auth-user-fixture";

import { canAccessDashboardPath } from "@/lib/auth/require-page-access";

import { canCapability, canViewScreen } from "./index";


describe("activities", () => {
  it("lets a permission holder create without a named global role", () => {
    expect(
      canCapability(buildUser(["pastor"], ["activities:create"]), "activities", "create"),
    ).toBe(true);
  });

  it("hides create/update from a reader", () => {
    const reader = buildUser(["director-lf"], ["activities:read"]);
    expect(canViewScreen(reader, "activities")).toBe(true);
    expect(canCapability(reader, "activities", "create")).toBe(false);
    expect(canCapability(reader, "activities", "update")).toBe(false);
    expect(
      canCapability(
        buildUser(["director-lf"], ["activities:update"]),
        "activities",
        "update",
      ),
    ).toBe(true);
  });
});

describe("activities delete and attendance", () => {
  it("gates delete on activities:delete alone", () => {
    expect(
      canCapability(buildUser(["director-lf"], ["activities:delete"]), "activities", "delete"),
    ).toBe(true);
    expect(
      canCapability(buildUser(["director-lf"], ["activities:update"]), "activities", "delete"),
    ).toBe(false);
  });

  it("needs both attendance:manage and activities:update to take the roll", () => {
    expect(
      canCapability(
        buildUser(["director-lf"], ["attendance:manage", "activities:update"]),
        "activities",
        "attendance",
      ),
    ).toBe(true);
    expect(
      canCapability(buildUser(["director-lf"], ["attendance:manage"]), "activities", "attendance"),
    ).toBe(false);
    expect(
      canCapability(buildUser(["director-lf"], ["activities:update"]), "activities", "attendance"),
    ).toBe(false);
  });
});

describe("coordination", () => {
  it("requires coordination:manage AND a class-level GlobalRoles role", () => {
    expect(
      canViewScreen(buildUser(["pastor"], ["coordination:manage"]), "coordination"),
    ).toBe(false);
    expect(canViewScreen(buildUser(["director-lf"], []), "coordination")).toBe(false);
    expect(
      canViewScreen(
        buildUser(["director-lf"], ["coordination:manage"]),
        "coordination",
      ),
    ).toBe(true);
    expect(
      canViewScreen(buildUser(["admin"], ["coordination:manage"]), "coordination"),
    ).toBe(true);
  });

  // assistant-admin is intentionally not asserted on canViewScreen here: the
  // fixture derives users.manage_in_scope without it (viewAny is unchanged).
  it("publishes the write verb to the roles the backend allows", () => {
    for (const role of ["super-admin", "admin", "assistant-admin", "director-lf", "assistant-lf"]) {
      const actor = buildUser([role], ["coordination:manage"]);
      expect(canCapability(actor, "coordination", "manage"), role).toBe(true);
    }
  });

  it("lets union and division read but not write", () => {
    for (const role of ["director-union", "assistant-union", "director-dia", "assistant-dia"]) {
      const actor = buildUser([role], ["coordination:manage"]);
      expect(canViewScreen(actor, "coordination"), role).toBe(true);
      expect(canCapability(actor, "coordination", "manage"), role).toBe(false);
    }
  });

  it("follows the published capability when the backend withholds it", () => {
    const withheld = buildAuthUser({
      roles: ["director-lf"],
      permissions: ["coordination:manage"],
      capabilities: ["users.manage_in_scope"],
    });
    expect(canViewScreen(withheld, "coordination")).toBe(true);
    expect(canCapability(withheld, "coordination", "manage")).toBe(false);
  });
});

describe("clubs create", () => {
  it("lets clubs:create open new and import without a field-leadership role", () => {
    const assistant = buildUser(["assistant-admin"], ["clubs:create"]);
    expect(canCapability(assistant, "clubs", "create")).toBe(true);
    expect(canCapability(assistant, "clubs", "bulk_create")).toBe(true);
  });

  it("hides create/import from director-lf without clubs:create", () => {
    const director = buildUser(["director-lf"], ["clubs:read"]);
    expect(canViewScreen(director, "clubs")).toBe(true);
    expect(canCapability(director, "clubs", "create")).toBe(false);
    expect(canCapability(director, "clubs", "bulk_create")).toBe(false);
  });
});

describe("annual continuations", () => {
  it("lets club_members:approve view and enroll on admin and app", () => {
    const director = buildAuthUser({ clubRole: "director", permissions: ["club_members:approve"] });
    expect(canViewScreen(director, "annual_continuations")).toBe(true);
    expect(canCapability(director, "annual_continuations", "enroll")).toBe(true);
  });

  it("hides enroll without club_members:approve", () => {
    const reader = buildUser(["admin"], ["clubs:read"]);
    expect(canViewScreen(reader, "annual_continuations")).toBe(false);
    expect(canCapability(reader, "annual_continuations", "enroll")).toBe(false);
  });

  it.each(["director-union", "assistant-union", "director-dia", "assistant-dia"])(
    "hides the screen and enroll from %s even with club_members:approve (API answers 403)",
    (role) => {
      const user = buildUser([role], ["club_members:approve"]);
      expect(canViewScreen(user, "annual_continuations")).toBe(false);
      expect(canCapability(user, "annual_continuations", "enroll")).toBe(false);
    },
  );

  it("keeps the screen for the Field and platform admins that approve", () => {
    expect(canViewScreen(buildUser(["director-lf"], ["club_members:approve"]), "annual_continuations")).toBe(true);
    expect(canViewScreen(buildUser(["admin"], ["club_members:approve"]), "annual_continuations")).toBe(true);
  });
});

describe("clubs-evidence-folders-list", () => {
  const screen = "clubs-evidence-folders-list";

  it.each(["director-lf", "director-union", "assistant-union"])(
    "lets %s in with annual_folders:evaluate",
    (role) => {
      expect(canViewScreen(buildUser([role], ["annual_folders:evaluate"]), screen)).toBe(true);
    },
  );

  it.each(["director-dia", "assistant-dia"])(
    "lets %s in with annual_folders:read alone",
    (role) => {
      expect(canViewScreen(buildUser([role], ["annual_folders:read"]), screen)).toBe(true);
    },
  );

  it("hides the screen from a coordinator: evidence_folders:read no longer opens it", () => {
    const coordinator = buildUser(["coordinator-club"], ["evidence_folders:read"]);
    expect(canViewScreen(coordinator, screen)).toBe(false);
  });

  it("keeps the old /annual-folders redirect pages behind the same gate", () => {
    const division = buildUser(["director-dia"], ["annual_folders:read"]);
    const coordinator = buildUser(["coordinator-club"], ["evidence_folders:read"]);
    expect(canAccessDashboardPath(division, "/dashboard/annual-folders")).toBe(true);
    expect(canAccessDashboardPath(division, "/dashboard/annual-folders/evaluate")).toBe(true);
    expect(canAccessDashboardPath(coordinator, "/dashboard/annual-folders/evaluate")).toBe(false);
  });

  it("no longer has the annual-folders-evaluate screen", () => {
    expect(canViewScreen(buildUser(["director-lf"], ["annual_folders:evaluate"]), "annual-folders-evaluate")).toBe(false);
  });
});

describe("clubs-evidence-folders-templates", () => {
  const screen = "clubs-evidence-folders-templates";

  it("hides delete_draft/delete_section from an admin without annual_folder_templates:delete", () => {
    const admin = buildUser(["admin"], [
      "evidence_folders:read",
      "annual_folder_templates:read",
      "annual_folder_templates:update",
    ]);
    expect(canViewScreen(admin, screen)).toBe(true);
    expect(canCapability(admin, screen, "delete_draft")).toBe(false);
    expect(canCapability(admin, screen, "delete_section")).toBe(false);
  });

  it("shows delete_draft/delete_section with annual_folder_templates:delete", () => {
    const holder = buildUser(["admin"], [
      "evidence_folders:read",
      "annual_folder_templates:delete",
    ]);
    expect(canCapability(holder, screen, "delete_draft")).toBe(true);
    expect(canCapability(holder, screen, "delete_section")).toBe(true);
  });

  it("lets super admin delete drafts", () => {
    const sa = buildUser(["super-admin"], []);
    expect(canCapability(sa, screen, "delete_draft")).toBe(true);
  });
});

describe("clubs reports tab (reports.view_club_periodic)", () => {
  const READ = ["clubs:read", "reports:read", "reports:download"];

  it("shows the tab to the district pastor, who downloads instead of opening the report screens", () => {
    const pastor = buildUser(["pastor"], READ);
    expect(canCapability(pastor, "clubs", "reports")).toBe(true);
    expect(canCapability(pastor, "clubs", "reports_download")).toBe(true);
    expect(canViewScreen(pastor, "reports-annual")).toBe(false);
    expect(canViewScreen(pastor, "reports-quarterly")).toBe(false);
  });

  it("keeps it for the local field and hides it from coordinators", () => {
    expect(canCapability(buildUser(["director-lf"], READ), "clubs", "reports")).toBe(true);
    expect(canCapability(buildUser(["coordinator"], READ), "clubs", "reports")).toBe(false);
  });

  it("needs reports:read", () => {
    expect(canCapability(buildUser(["pastor"], ["clubs:read"]), "clubs", "reports")).toBe(false);
  });
});

describe("validations-investitures (Especialidades y clases)", () => {
  const VALIDATION_PERMISSIONS = ["validation:read", "validation:review"];

  it.each([
    "super-admin",
    "admin",
    "assistant-admin",
    "coordinator",
    "zone-coordinator",
    "general-coordinator",
    "director-lf",
    "assistant-lf",
  ])("opens for %s through coordination.hub_view", (role) => {
    expect(canViewScreen(buildUser([role], VALIDATION_PERMISSIONS), "validations-investitures")).toBe(true);
  });

  it.each(["director-union", "assistant-union", "director-dia", "assistant-dia"])(
    "stays closed for %s even though it holds the permission",
    (role) => {
      expect(canViewScreen(buildUser([role], VALIDATION_PERMISSIONS), "validations-investitures")).toBe(false);
      expect(canAccessDashboardPath(buildUser([role], VALIDATION_PERMISSIONS), "/dashboard/clubs/validations")).toBe(false);
    },
  );

  it("still needs the permission next to the capability", () => {
    expect(canViewScreen(buildUser(["coordinator"], []), "validations-investitures")).toBe(false);
  });

  it("keeps the Instructores tab on its own capability", () => {
    expect(canViewScreen(buildUser(["coordinator"], VALIDATION_PERMISSIONS), "honor-instructor-proposals")).toBe(false);
    expect(canViewScreen(buildUser(["director-lf"], VALIDATION_PERMISSIONS), "honor-instructor-proposals")).toBe(true);
  });
});
