import { describe, expect, it } from "vitest";

import { buildUser } from "@/lib/auth/testing/auth-user-fixture";

import { canCapability, canViewScreen } from "./index";

describe("notifications-hub", () => {
  it("opens compose with either send key, not with the club key alone", () => {
    expect(canViewScreen(buildUser(["admin"], ["notifications:send"]), "notifications-hub")).toBe(true);
    expect(canViewScreen(buildUser(["admin"], ["notifications:broadcast"]), "notifications-hub")).toBe(true);
    expect(canViewScreen(buildUser(["director-lf"], ["notifications:club"]), "notifications-hub")).toBe(false);
    expect(canViewScreen(buildUser(["director-lf"], ["users:read"]), "notifications-hub")).toBe(false);
  });

  it("gates each destination on its own key", () => {
    const direct = buildUser(["admin"], ["notifications:send"]);
    expect(canCapability(direct, "notifications-hub", "send_direct")).toBe(true);
    expect(canCapability(direct, "notifications-hub", "send_territory")).toBe(false);
    expect(canCapability(direct, "notifications-hub", "broadcast")).toBe(false);

    const broadcast = buildUser(["admin"], ["notifications:broadcast"]);
    expect(canCapability(broadcast, "notifications-hub", "send_direct")).toBe(false);
    expect(canCapability(broadcast, "notifications-hub", "send_territory")).toBe(true);
    expect(canCapability(broadcast, "notifications-hub", "broadcast")).toBe(true);
  });

  it("no longer offers the club send", () => {
    const club = buildUser(["admin"], ["notifications:club"]);
    expect(canCapability(club, "notifications-hub", "send_club")).toBe(false);
  });
});

describe("notifications-history", () => {
  it("needs notifications:read_history", () => {
    expect(
      canViewScreen(buildUser(["admin"], ["notifications:read_history"]), "notifications-history"),
    ).toBe(true);
    expect(
      canViewScreen(
        buildUser(["admin"], ["notifications:send", "notifications:broadcast"]),
        "notifications-history",
      ),
    ).toBe(false);
  });
});
