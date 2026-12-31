import { describe, expect, it } from "vitest";
import { positionOf, systemRolesOf } from "@/lib/users/list-columns";

describe("systemRolesOf", () => {
  it("drops the base user role", () => {
    expect(systemRolesOf({ global_roles: ["admin", "user"] })).toEqual(["admin"]);
  });

  it("is empty without global roles", () => {
    expect(systemRolesOf({ global_roles: ["user"] })).toEqual([]);
    expect(systemRolesOf({})).toEqual([]);
  });
});

describe("positionOf", () => {
  it("shows the office of the main active assignment", () => {
    expect(
      positionOf({
        club_assignments: [{ role_name: "director", status: "active" }],
        current_class: { name: "Guía", asset_code: "GUI" },
      }),
    ).toEqual({ kind: "office", role: "director" });
  });

  it("shows the class when the person is a member", () => {
    expect(
      positionOf({
        club_assignments: [{ role_name: "member", status: "active" }],
        current_class: { name: "Amigo", asset_code: "AMI" },
      }),
    ).toEqual({ kind: "class", name: "Amigo", assetCode: "AMI" });
  });

  it("ignores a pending office", () => {
    expect(
      positionOf({
        club_assignments: [{ role_name: "counselor", status: "pending" }],
        current_class: null,
      }),
    ).toBeNull();
  });
});
