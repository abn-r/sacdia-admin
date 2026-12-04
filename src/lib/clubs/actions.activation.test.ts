import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";

const mockRequireAdminUser = vi.fn();
const mockDeleteClub = vi.fn();
const mockReactivateClub = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock("@/lib/auth/session", () => ({
  requireAdminUser: () => mockRequireAdminUser(),
}));
vi.mock("@/lib/api/clubs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/clubs")>();
  return {
    ...actual,
    deleteClub: (...args: unknown[]) => mockDeleteClub(...args),
    reactivateClub: (...args: unknown[]) => mockReactivateClub(...args),
  };
});

import { deactivateClubAction, reactivateClubAction } from "@/lib/clubs/actions";

const fieldDirector = buildAuthUser({
  id: "actor-1",
  roles: ["director-lf"],
  permissions: ["clubs:read", "clubs:delete"],
});

describe("club activation actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDeleteClub.mockResolvedValue({});
    mockReactivateClub.mockResolvedValue({});
    mockRequireAdminUser.mockResolvedValue(fieldDirector);
  });

  it("deactivates through DELETE /clubs/:id", async () => {
    await expect(deactivateClubAction(7)).resolves.toEqual({
      success: "success.club_deactivated",
    });
    expect(mockDeleteClub).toHaveBeenCalledWith(7);
    expect(mockReactivateClub).not.toHaveBeenCalled();
  });

  it("reactivates through POST /clubs/:id/reactivate", async () => {
    await expect(reactivateClubAction(7)).resolves.toEqual({
      success: "success.club_reactivated",
    });
    expect(mockReactivateClub).toHaveBeenCalledWith(7);
    expect(mockDeleteClub).not.toHaveBeenCalled();
  });

  it("refuses without clubs:delete, as the club board", async () => {
    mockRequireAdminUser.mockResolvedValue(
      buildAuthUser({ id: "actor-2", roles: ["user"], permissions: ["clubs:update"] }),
    );

    const result = await deactivateClubAction(7);

    expect(result.error).toBeTruthy();
    expect(mockDeleteClub).not.toHaveBeenCalled();
  });

  it("returns the failure inline when the API refuses", async () => {
    mockDeleteClub.mockRejectedValue(new Error("403"));

    const result = await deactivateClubAction(7);

    expect(result.error).toBeTruthy();
    expect(result.success).toBeUndefined();
  });
});
