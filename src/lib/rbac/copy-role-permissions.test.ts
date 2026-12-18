import { describe, expect, it } from "vitest";

import type { Role } from "./types";
import { activePermissionIds, isProtectedRole } from "./copy-role-permissions";

function buildRole(
  overrides: Partial<Role> & Pick<Role, "role_id" | "role_name">,
): Role {
  return {
    role_category: "GLOBAL",
    description: null,
    active: true,
    role_permissions: [],
    ...overrides,
  };
}

describe("activePermissionIds", () => {
  it("keeps only active assignments", () => {
    const role = buildRole({
      role_id: "src",
      role_name: "admin",
      role_permissions: [
        {
          role_permission_id: "1",
          role_id: "src",
          permission_id: "p-active",
          active: true,
          permissions: {
            permission_id: "p-active",
            permission_name: "catalogs:read",
            description: null,
          },
        },
        {
          role_permission_id: "2",
          role_id: "src",
          permission_id: "p-off",
          active: false,
          permissions: {
            permission_id: "p-off",
            permission_name: "catalogs:delete",
            description: null,
          },
        },
      ],
    });

    expect(activePermissionIds(role)).toEqual(["p-active"]);
  });
});

describe("isProtectedRole", () => {
  it("recognises the protected role by the role data", () => {
    expect(isProtectedRole(buildRole({ role_id: "a", role_name: "super-admin" }))).toBe(true);
    expect(isProtectedRole(buildRole({ role_id: "b", role_name: "admin" }))).toBe(false);
    expect(isProtectedRole(null)).toBe(false);
  });
});
