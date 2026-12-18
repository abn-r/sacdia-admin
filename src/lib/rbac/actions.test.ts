import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";

const mocks = vi.hoisted(() => ({ deactivate: vi.fn(), gate: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/auth/require-capability", () => ({ requireCapability: (...a: unknown[]) => mocks.gate(...a) }));
vi.mock("@/lib/rbac/service", () => ({
  assignPermissionToUser: vi.fn(),
  createRole: vi.fn(),
  deactivateRole: (...a: unknown[]) => mocks.deactivate(...a),
  listDirectGrants: vi.fn(),
  listRoleHistory: vi.fn(),
  listRoleHolders: vi.fn(),
  removePermissionFromUser: vi.fn(),
  syncRolePermissions: vi.fn(),
}));

import { deactivateRoleAction } from "./actions";

describe("deactivateRoleAction", () => {
  beforeEach(() => {
    mocks.gate.mockResolvedValue({ ok: true, user: {} });
    mocks.deactivate.mockReset();
  });

  it("deactivates when nobody holds the role", async () => {
    mocks.deactivate.mockResolvedValue(undefined);
    expect(await deactivateRoleAction("r1")).toEqual({});
  });

  it("answers blocked with the count of a 409", async () => {
    mocks.deactivate.mockRejectedValue(
      new ApiError("Cannot deactivate role: 4 users are currently assigned", 409, { code: "RBAC_ROLE_HAS_ASSIGNMENTS" }),
    );
    expect(await deactivateRoleAction("r1")).toEqual({ blocked: { usersCount: 4 } });
  });

  it("reads the count from the payload when present", async () => {
    mocks.deactivate.mockRejectedValue(new ApiError("conflict", 409, { users_count: 9 }));
    expect(await deactivateRoleAction("r1")).toEqual({ blocked: { usersCount: 9 } });
  });

  it("keeps other failures as an error", async () => {
    mocks.deactivate.mockRejectedValue(new ApiError("boom", 500, null));
    const result = await deactivateRoleAction("r1");
    expect(result.blocked).toBeUndefined();
    expect(result.error).toBeTruthy();
  });

  it("refuses without the manage capability", async () => {
    mocks.gate.mockResolvedValue({ ok: false, user: {}, error: "x", screenId: "a", capabilityId: "b" });
    const result = await deactivateRoleAction("r1");
    expect(result.error).toBeTruthy();
    expect(mocks.deactivate).not.toHaveBeenCalled();
  });
});
