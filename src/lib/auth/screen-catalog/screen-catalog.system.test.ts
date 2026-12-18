import { describe, expect, it } from "vitest";

import { buildUser } from "@/lib/auth/testing/auth-user-fixture";

import { canCapability, canViewScreen } from "./index";

describe("admin-system-jobs (Sistema)", () => {
  it.each(["super-admin", "admin", "assistant-admin"])("%s can view the screen", (role) => {
    expect(canViewScreen(buildUser([role], []), "admin-system-jobs")).toBe(true);
  });

  it.each(["run", "retry", "resolve_alert"])(
    "%s is super-admin only, like the API (admin and assistant-admin read the screen but would get 403)",
    (capability) => {
      expect(canCapability(buildUser(["super-admin"], []), "admin-system-jobs", capability)).toBe(true);
      expect(canCapability(buildUser(["admin"], []), "admin-system-jobs", capability)).toBe(false);
      expect(canCapability(buildUser(["assistant-admin"], []), "admin-system-jobs", capability)).toBe(false);
    },
  );
});
