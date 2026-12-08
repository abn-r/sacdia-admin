import { describe, expect, it } from "vitest";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";
import { resolveAccountSecurity, resolveUserDetailViewer } from "./viewer-access";

const ADMIN_PERMISSIONS = [
  "users:read",
  "users:read_detail",
  "users:update_admin",
  "users:create",
  "roles:read",
];
const TERRITORY_PERMISSIONS = ["users:read", "users:read_detail", "users:create"];

describe("resolveUserDetailViewer", () => {
  it("super-admin sees and mutates global roles and sees the history", () => {
    const viewer = resolveUserDetailViewer(buildAuthUser({ id: "me", roles: ["super-admin"] }), "other");
    expect(viewer).toMatchObject({
      canSeeRoles: true,
      canMutateRoles: true,
      canChangeActive: true,
      canSeeHistory: true,
      canResendInvitation: true,
      isSelf: false,
    });
  });

  it.each(["admin", "assistant-admin"])("%s sees the roles read-only", (role) => {
    const viewer = resolveUserDetailViewer(
      buildAuthUser({ id: "me", roles: [role], permissions: ADMIN_PERMISSIONS }),
      "other",
    );
    expect(viewer.canSeeRoles).toBe(true);
    expect(viewer.canMutateRoles).toBe(false);
    expect(viewer.canChangeActive).toBe(true);
    expect(viewer.canSeeHistory).toBe(true);
  });

  it.each(["director-lf", "director-union", "director-dia"])(
    "%s (territory) gets no roles group, no history and no activation",
    (role) => {
      const viewer = resolveUserDetailViewer(
        buildAuthUser({ id: "me", roles: [role], permissions: TERRITORY_PERMISSIONS }),
        "other",
      );
      expect(viewer.canSeeRoles).toBe(false);
      expect(viewer.canMutateRoles).toBe(false);
      expect(viewer.canChangeActive).toBe(false);
      expect(viewer.canSeeHistory).toBe(false);
      expect(viewer.canResendInvitation).toBe(true);
    },
  );

  it("never offers activation on the viewer's own account", () => {
    const admin = buildAuthUser({ id: "me", roles: ["admin"], permissions: ADMIN_PERMISSIONS });
    expect(resolveUserDetailViewer(admin, "me")).toMatchObject({ isSelf: true, canChangeActive: false });
    const superAdmin = buildAuthUser({ id: "me", roles: ["super-admin"] });
    expect(resolveUserDetailViewer(superAdmin, "me").canChangeActive).toBe(false);
  });

  it("an admin without roles:read gets no roles group", () => {
    const viewer = resolveUserDetailViewer(
      buildAuthUser({ id: "me", roles: ["admin"], permissions: ["users:read_detail", "users:update_admin"] }),
      "other",
    );
    expect(viewer.canSeeRoles).toBe(false);
    expect(viewer.canMutateRoles).toBe(false);
  });
});

describe("editing gates", () => {
  it("edit personal data follows users:update_profile, health follows health:update", () => {
    const none = buildAuthUser({ id: "me", roles: ["admin"], permissions: ADMIN_PERMISSIONS });
    expect(resolveUserDetailViewer(none, "other")).toMatchObject({
      canEditProfile: false,
      canEditHealth: false,
    });
    const profile = buildAuthUser({
      id: "me",
      roles: ["admin"],
      permissions: [...ADMIN_PERMISSIONS, "users:update_profile"],
    });
    expect(resolveUserDetailViewer(profile, "other")).toMatchObject({
      canEditProfile: true,
      canEditHealth: true,
    });
    const health = buildAuthUser({
      id: "me",
      roles: ["admin"],
      permissions: [...ADMIN_PERMISSIONS, "health:update"],
    });
    expect(resolveUserDetailViewer(health, "other")).toMatchObject({
      canEditProfile: false,
      canEditHealth: true,
    });
  });
});

describe("resolveAccountSecurity", () => {
  const admin = buildAuthUser({ id: "me", roles: ["admin"], permissions: ADMIN_PERMISSIONS });
  const superAdmin = buildAuthUser({ id: "me", roles: ["super-admin"] });
  const assistant = buildAuthUser({
    id: "me",
    roles: ["assistant-admin"],
    permissions: ADMIN_PERMISSIONS,
    assignableGlobalRoles: ["admin-placeholder-never-matches"],
  });

  it("an admin manages a person with a lower tier or no global role", () => {
    expect(resolveAccountSecurity(admin, "other", { globalRoles: ["director-lf"] })).toEqual({
      kind: "manage",
    });
    expect(resolveAccountSecurity(admin, "other", { globalRoles: [] })).toEqual({ kind: "manage" });
    expect(resolveAccountSecurity(admin, "other")).toEqual({ kind: "manage" });
  });

  it("refuses a peer or a higher tier: the backend answers 403", () => {
    for (const globalRoles of [["admin"], ["assistant-admin"], ["super-admin"], ["director-lf", "admin"]]) {
      expect(resolveAccountSecurity(admin, "other", { globalRoles })).toEqual({
        kind: "blocked",
        reason: "outranked",
      });
    }
  });

  it("refuses the own account, even for a super-admin", () => {
    expect(resolveAccountSecurity(admin, "me", { globalRoles: [] })).toEqual({
      kind: "blocked",
      reason: "self",
    });
    expect(resolveAccountSecurity(superAdmin, "me", { globalRoles: ["super-admin"] })).toEqual({
      kind: "blocked",
      reason: "self",
    });
  });

  it("a super-admin manages admins and assistant-admins, never another super-admin", () => {
    expect(resolveAccountSecurity(superAdmin, "other", { globalRoles: ["admin"] })).toEqual({
      kind: "manage",
    });
    expect(resolveAccountSecurity(superAdmin, "other", { globalRoles: ["assistant-admin"] })).toEqual({
      kind: "manage",
    });
    expect(resolveAccountSecurity(superAdmin, "other", { globalRoles: ["super-admin"] })).toEqual({
      kind: "blocked",
      reason: "outranked",
    });
  });

  it("an assistant-admin without the role in its assignable list does not manage a peer", () => {
    expect(resolveAccountSecurity(assistant, "other", { globalRoles: ["admin"] })).toEqual({
      kind: "blocked",
      reason: "outranked",
    });
  });

  it.each(["director-lf", "director-union", "director-dia"])(
    "%s (territory) gets the territory explanation instead of the controls",
    (role) => {
      const actor = buildAuthUser({ id: "me", roles: [role], permissions: TERRITORY_PERMISSIONS });
      expect(resolveAccountSecurity(actor, "other", { globalRoles: [] })).toEqual({
        kind: "blocked",
        reason: "territory",
      });
    },
  );

  it("a family profile gets no security rows for anyone", () => {
    expect(resolveAccountSecurity(admin, "other", { familyProfile: true })).toEqual({ kind: "none" });
    expect(resolveAccountSecurity(superAdmin, "me", { familyProfile: true })).toEqual({ kind: "none" });
  });

  it("is exposed through the viewer", () => {
    expect(resolveUserDetailViewer(admin, "other", { globalRoles: [] }).security).toEqual({
      kind: "manage",
    });
  });
});
