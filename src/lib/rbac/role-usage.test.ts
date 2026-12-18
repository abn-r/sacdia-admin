import { describe, expect, it } from "vitest";
import { roleUsersHref } from "./role-usage";

describe("roleUsersHref", () => {
  it("filters the users list by role name", () => {
    expect(roleUsersHref("director-lf")).toBe("/dashboard/users?role=director-lf");
    expect(roleUsersHref("a b")).toBe("/dashboard/users?role=a%20b");
  });
});
