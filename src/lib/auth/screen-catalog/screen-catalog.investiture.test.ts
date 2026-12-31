import { describe, expect, it } from "vitest";

import { buildUser } from "@/lib/auth/testing/auth-user-fixture";

import { hasCapability } from "@/lib/auth/permission-utils";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";

import { canCapability, canViewScreen, resolvePathEntry, SCREEN_CATALOG } from "./index";


describe("certifications-reviews", () => {
  it("shows certify only with certifications:certify (no @GlobalRoles)", () => {
    expect(
      canCapability(
        buildUser(["director-lf"], ["certifications:certify"]),
        "certifications-reviews",
        "certify",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["admin"], ["certifications:review"]),
        "certifications-reviews",
        "certify",
      ),
    ).toBe(false);
  });

  it("lets review-only actors approve but not certify", () => {
    const user = buildUser(["director-lf"], ["certifications:review"]);
    expect(canViewScreen(user, "certifications-reviews")).toBe(true);
    expect(canCapability(user, "certifications-reviews", "approve")).toBe(true);
    expect(canCapability(user, "certifications-reviews", "certify")).toBe(false);
  });
});

describe("catalogs-certifications", () => {
  it("does not treat publish as entry, and does not OR configure||publish", () => {
    expect(
      canViewScreen(buildUser(["admin"], ["certifications:publish"]), "catalogs-certifications"),
    ).toBe(false);
    expect(
      canCapability(
        buildUser(["admin"], ["certifications:publish"]),
        "catalogs-certifications",
        "publish",
      ),
    ).toBe(true);
    expect(
      canViewScreen(
        buildUser(["admin"], ["certifications:configure"]),
        "catalogs-certifications",
      ),
    ).toBe(true);
  });
});

describe("certificate-bulk-imports", () => {
  it("is role-only: director-lf enters, coordinator does not", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], []), "certificate-bulk-imports"),
    ).toBe(true);
    expect(
      canViewScreen(buildUser(["coordinator"], []), "certificate-bulk-imports"),
    ).toBe(false);
  });

  it("hides approve when the actor has no matching role, even with leftover permissions", () => {
    expect(
      canCapability(
        buildUser(["coordinator"], ["user_certifications:manage"]),
        "certificate-bulk-imports",
        "approve",
      ),
    ).toBe(false);
  });
});

describe("honor-instructor-proposals", () => {
  it("is role-only like the certificate import: director-lf enters, coordinator does not", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], []), "honor-instructor-proposals"),
    ).toBe(true);
    expect(
      canViewScreen(buildUser(["coordinator"], []), "honor-instructor-proposals"),
    ).toBe(false);
    expect(
      canAccessDashboardPath(
        buildUser(["coordinator"], []),
        "/dashboard/honor-instructor-proposals",
      ),
    ).toBe(false);
  });

  it("hides approve and reject when the actor has no matching role", () => {
    const outsider = buildUser(["coordinator"], ["user_certifications:manage"]);
    expect(canCapability(outsider, "honor-instructor-proposals", "approve")).toBe(false);
    expect(canCapability(outsider, "honor-instructor-proposals", "reject")).toBe(false);
  });
});

describe("certifications-list", () => {
  it("opens with user_certifications:read", () => {
    expect(canViewScreen(buildUser(["director-lf"], ["user_certifications:read"]), "certifications-list")).toBe(true);
    expect(canViewScreen(buildUser(["director-lf"], []), "certifications-list")).toBe(false);
  });

  it("requires user_certifications:manage to withdraw a person", () => {
    expect(
      canCapability(
        buildUser(["admin"], ["user_certifications:read"]),
        "certifications-list",
        "withdraw",
      ),
    ).toBe(false);
    expect(
      canCapability(
        buildUser(["admin"], ["user_certifications:manage"]),
        "certifications-list",
        "withdraw",
      ),
    ).toBe(true);
  });

  it("no longer publishes the manual progress capability", () => {
    expect(
      canCapability(
        buildUser(["admin"], ["user_certifications:manage"]),
        "certifications-list",
        "manage",
      ),
    ).toBe(false);
  });
});

describe("institutional-certificate-requests", () => {
  it("super-admin can view the institutional queue", () => {
    expect(
      canViewScreen(buildUser(["super-admin"], []), "institutional-certificate-requests"),
    ).toBe(true);
  });

  it("director-lf cannot view the institutional queue", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], []), "institutional-certificate-requests"),
    ).toBe(false);
  });

  it("admin cannot view the institutional queue", () => {
    expect(
      canViewScreen(buildUser(["admin"], []), "institutional-certificate-requests"),
    ).toBe(false);
  });

  it("assistant-admin cannot view the institutional queue", () => {
    expect(
      canViewScreen(
        buildUser(["assistant-admin"], []),
        "institutional-certificate-requests",
      ),
    ).toBe(false);
  });

  it("director-union cannot view the institutional queue", () => {
    expect(
      canViewScreen(
        buildUser(["director-union"], []),
        "institutional-certificate-requests",
      ),
    ).toBe(false);
  });

  it("super-admin can approve institutional requests", () => {
    expect(
      canCapability(
        buildUser(["super-admin"], []),
        "institutional-certificate-requests",
        "approve",
      ),
    ).toBe(true);
  });

  it("super-admin can reject institutional requests", () => {
    expect(
      canCapability(
        buildUser(["super-admin"], []),
        "institutional-certificate-requests",
        "reject",
      ),
    ).toBe(true);
  });

  it("director-lf cannot approve institutional requests even with all bulk roles", () => {
    expect(
      canCapability(
        buildUser(["director-lf", "admin", "assistant-admin"], []),
        "institutional-certificate-requests",
        "approve",
      ),
    ).toBe(false);
  });
});

describe("investiture-requests (authorization by the pastor or the Field)", () => {
  it.each(["pastor", "director-lf", "assistant-lf"])("%s can view the list", (role) => {
    expect(canViewScreen(buildUser([role], []), "investiture-requests")).toBe(true);
  });

  it.each(["director", "admin", "assistant-admin", "coordinator"])(
    "%s cannot view the list",
    (role) => {
      expect(canViewScreen(buildUser([role], []), "investiture-requests")).toBe(false);
    },
  );

  // The service compares roles literally (FIELD_AUTHORIZER_ROLES), so the gate
  // is exactRoles: the lf/union/dia alias table must NOT widen it.
  it.each(["director-union", "assistant-union", "director-dia", "assistant-dia"])(
    "%s cannot view the list (no alias widening)",
    (role) => {
      expect(canViewScreen(buildUser([role], []), "investiture-requests")).toBe(false);
    },
  );

  it("super-admin can view the list (evaluator bypass; the API answers 403 and the page shows the banner)", () => {
    expect(canViewScreen(buildUser(["super-admin"], []), "investiture-requests")).toBe(true);
  });

  it("super-admin decides: the capability is granted, admin and assistant-admin still lack it", () => {
    expect(hasCapability(buildUser(["super-admin"], []), "investiture.authorize_requests")).toBe(true);
    expect(hasCapability(buildUser(["admin"], []), "investiture.authorize_requests")).toBe(false);
    expect(hasCapability(buildUser(["assistant-admin"], []), "investiture.authorize_requests")).toBe(false);
  });

  it("covers the detail route by prefix of the list path", () => {
    const pastor = buildUser(["pastor"], []);
    const admin = buildUser(["admin"], []);
    expect(canAccessDashboardPath(pastor, "/dashboard/investiture-requests/9b0e")).toBe(true);
    expect(canAccessDashboardPath(admin, "/dashboard/investiture-requests/9b0e")).toBe(false);
  });
});

describe("investiture-settings (field window and percentage)", () => {
  it.each([
    "director-lf",
    "assistant-lf",
    "admin",
    "assistant-admin",
    "director-union",
    "assistant-union",
    "director-dia",
    "assistant-dia",
  ])("%s can view the settings", (role) => {
    expect(canViewScreen(buildUser([role], []), "investiture-settings")).toBe(true);
  });

  it.each(["pastor", "director", "coordinator"])("%s cannot view the settings", (role) => {
    expect(canViewScreen(buildUser([role], []), "investiture-settings")).toBe(false);
  });
});

describe("investiture-settings assign_pastors verb (district pastor assignment)", () => {
  it.each(["super-admin", "director-lf", "assistant-lf"])(
    "%s can assign pastors",
    (role) => {
      expect(canCapability(buildUser([role], []), "investiture-settings", "assign_pastors")).toBe(true);
    },
  );

  // The union only reads the window and the pastors (backend: super-admin + Field assign). Dia gets a 403.
  it.each([
    "pastor",
    "admin",
    "assistant-admin",
    "director-union",
    "assistant-union",
    "director-dia",
    "assistant-dia",
  ])(
    "%s cannot assign pastors",
    (role) => {
      expect(canCapability(buildUser([role], []), "investiture-settings", "assign_pastors")).toBe(false);
    },
  );

  it("serves the unified screen at the configuration route and keeps the legacy URLs gated", () => {
    expect(resolvePathEntry("/dashboard/configuration/investiture")?.screenId).toBe("investiture-settings");
    expect(resolvePathEntry("/dashboard/investiture-settings")?.screenId).toBe("investiture-settings");
    expect(resolvePathEntry("/dashboard/investiture-pastors")?.screenId).toBe("investiture-settings");
    expect(SCREEN_CATALOG.some((screen) => screen.id === "investiture-pastors")).toBe(false);
  });
});

describe("pastor in the rest of the catalog", () => {
  // Pastors see only the authorization screen: investiture-requests in the
  // panel and app-investiture-authorizer in the app (decision 2026-10-08).
  const PASTOR_SCREENS = ["investiture-requests", "app-investiture-authorizer"];

  it("no screen other than the authorization screens lists pastor in its viewAny roles", () => {
    const offenders = SCREEN_CATALOG.filter(
      (screen) =>
        !PASTOR_SCREENS.includes(screen.id) && (screen.viewAny.roles ?? []).includes("pastor"),
    ).map((screen) => screen.id);
    expect(offenders).toEqual([]);
  });

  it("the app authorization screen is app-only and reads the backend capability", () => {
    const screen = SCREEN_CATALOG.find((s) => s.id === "app-investiture-authorizer");
    expect(screen?.surfaces).toEqual(["app"]);
    expect(screen?.viewAny.capability).toBe("investiture.authorize_requests");
    expect(screen?.viewAny.roles).toEqual([]);
  });
});
