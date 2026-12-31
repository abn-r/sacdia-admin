import { describe, expect, it } from "vitest";

import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { buildUser } from "@/lib/auth/testing/auth-user-fixture";

import { canCapability, canViewScreen, SCREEN_CATALOG } from "./index";

describe("annual-folders-rankings recalculate", () => {
  it("shows the action only to the platform admin role", () => {
    expect(canCapability(buildUser(["admin"], ["rankings:recalculate"]), "annual-folders-rankings", "recalculate")).toBe(
      true,
    );
    // assistant-lf holds the permission in the seed but the API answers 403.
    expect(
      canCapability(buildUser(["assistant-lf"], ["rankings:recalculate"]), "annual-folders-rankings", "recalculate"),
    ).toBe(false);
    expect(canCapability(buildUser(["admin"], ["rankings:read"]), "annual-folders-rankings", "recalculate")).toBe(false);
  });

  it("keeps the capability off the app surface (the app fixture does not change)", () => {
    const screen = SCREEN_CATALOG.find((item) => item.id === "annual-folders-rankings");
    expect(screen?.capabilities.find((cap) => cap.id === "recalculate")?.surfaces).toEqual(["admin"]);
  });
});

describe("tabs of «Progreso anual»", () => {
  it("derive from the screens behind each tab", () => {
    const union = buildUser(["director-union"], ["rankings:read", "section_rankings:read_union", "ranking_weights:read"]);
    expect(canViewScreen(union, "section-rankings")).toBe(true);
    expect(canViewScreen(union, "annual-folders-ranking-config")).toBe(true);

    const readOnly = buildUser(["director-lf"], ["rankings:read"]);
    expect(canViewScreen(readOnly, "section-rankings")).toBe(false);
    expect(canViewScreen(readOnly, "annual-folders-ranking-config")).toBe(false);
  });

  it("drops the member breakdown route with its capability", () => {
    const screen = SCREEN_CATALOG.find((item) => item.id === "section-rankings");
    expect(screen?.capabilities.map((cap) => cap.id)).toEqual([]);
    expect(
      canAccessDashboardPath(buildUser(["director-lf"], ["member_rankings:read_lf"]), "/dashboard/member-rankings/1/breakdown"),
    ).toBe(false);
  });
});
