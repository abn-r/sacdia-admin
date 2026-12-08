import { describe, expect, it } from "vitest";
import type { AdminUserHistoryItem } from "@/lib/api/admin-users";
import {
  groupUserHistoryByDay,
  parseHistoryFields,
  userHistoryGroup,
  userHistoryMessage,
} from "./history";

const item = (
  kind: string,
  details: AdminUserHistoryItem["details"] = {},
  created_at = "2026-12-06T15:00:00.000Z",
): AdminUserHistoryItem => ({ audit_log_id: `${kind}-${created_at}`, kind, actor: null, created_at, details });

describe("userHistoryMessage", () => {
  it.each([
    ["USER_APPROVED", "approved"],
    ["USER_REJECTED", "rejected"],
    ["USER_SESSION_REVOKED", "sessionRevoked"],
    ["USER_SESSIONS_REVOKED_ALL", "sessionsRevokedAll"],
    ["USER_MFA_RESET", "mfaReset"],
    ["USER_PASSWORD_SET", "passwordSet"],
    ["RBAC_GLOBAL_ROLE_ASSIGNED", "roleAssigned"],
    ["RBAC_GLOBAL_ROLE_REVOKED", "roleRevoked"],
    ["family.adult_claim.issued", "familyAdultClaimIssued"],
    ["family.majority.released", "familyMajorityReleased"],
    ["family.release.completed", "familyReleaseCompleted"],
  ])("labels %s", (kind, key) => {
    expect(userHistoryMessage(item(kind)).key).toBe(key);
  });

  it("falls back to a generic label for unknown kinds, and a family one for unknown family codes", () => {
    expect(userHistoryMessage(item("SOMETHING_NEW")).key).toBe("generic");
    expect(userHistoryMessage(item("family.new.thing")).key).toBe("familyOther");
  });

  it("USER_UPDATED with `active` says activated or deactivated", () => {
    expect(userHistoryMessage(item("USER_UPDATED", { fields: "active", active: false })).key).toBe(
      "accountDeactivated",
    );
    expect(userHistoryMessage(item("USER_UPDATED", { fields: "active", active: true })).key).toBe(
      "accountActivated",
    );
  });

  it("USER_UPDATED reads `fields` as a comma-joined string, keeping unknown names", () => {
    const message = userHistoryMessage(
      item("USER_UPDATED", { fields: "access_app,approval_status,name", active: null }),
    );
    expect(message.key).toBe("updatedFields");
    expect(message.fields).toEqual(["access_app", "approval_status"]);
    expect(message.unknownFields).toEqual(["name"]);
  });

  it("USER_UPDATED with no facts is a plain update", () => {
    expect(userHistoryMessage(item("USER_UPDATED", { fields: null, active: null })).key).toBe("updated");
    expect(userHistoryMessage({ kind: "USER_UPDATED", details: null }).key).toBe("updated");
  });

  it("carries the revoked-session count and the role name", () => {
    expect(userHistoryMessage(item("USER_SESSIONS_REVOKED_ALL", { count: 3 })).count).toBe(3);
    expect(userHistoryMessage(item("USER_SESSIONS_REVOKED_ALL", { count: null })).count).toBeNull();
    expect(userHistoryMessage(item("RBAC_GLOBAL_ROLE_ASSIGNED", { role_name: "admin" })).roleName).toBe("admin");
    expect(userHistoryMessage(item("RBAC_GLOBAL_ROLE_ASSIGNED", { role_name: null })).roleName).toBeNull();
  });
});

describe("parseHistoryFields", () => {
  it("splits, trims and drops blanks; null is empty", () => {
    expect(parseHistoryFields("active, access_app,,")).toEqual(["active", "access_app"]);
    expect(parseHistoryFields(null)).toEqual([]);
    expect(parseHistoryFields(["active"])).toEqual([]);
  });
});

describe("userHistoryGroup", () => {
  it("groups kinds for the icon", () => {
    expect(userHistoryGroup("USER_UPDATED")).toBe("account");
    expect(userHistoryGroup("USER_MFA_RESET")).toBe("security");
    expect(userHistoryGroup("RBAC_GLOBAL_ROLE_REVOKED")).toBe("roles");
    expect(userHistoryGroup("family.release.thawed")).toBe("family");
    expect(userHistoryGroup("whatever")).toBe("other");
  });
});

describe("groupUserHistoryByDay", () => {
  it("keeps the server order and groups consecutive days", () => {
    const groups = groupUserHistoryByDay([
      item("A", {}, "2026-12-06T20:00:00.000Z"),
      item("B", {}, "2026-12-06T10:00:00.000Z"),
      item("C", {}, "2026-12-04T10:00:00.000Z"),
    ]);
    expect(groups.map((g) => [g.day, g.items.length])).toEqual([
      ["2026-12-06", 2],
      ["2026-12-04", 1],
    ]);
  });
});
