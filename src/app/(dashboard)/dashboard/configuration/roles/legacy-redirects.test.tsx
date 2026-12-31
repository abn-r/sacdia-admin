import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ redirect: redirectMock }));

import LegacyRolePage from "./[roleId]/page";
import LegacyMatrixPage from "../matrix/page";
import LegacyPermissionsPage from "../permissions/page";
import LegacyUserPermissionsPage from "../../rbac/user-permissions/page";

async function target(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    return String((error as Error).message).replace("REDIRECT:", "");
  }
  throw new Error("did not redirect");
}

describe("legacy Roles y permisos routes", () => {
  beforeEach(() => {
    redirectMock.mockReset();
    redirectMock.mockImplementation((href: string) => {
      throw new Error(`REDIRECT:${href}`);
    });
  });

  it("opens the role inside the screen", async () => {
    expect(await target(() => LegacyRolePage({ params: Promise.resolve({ roleId: "r1" }) }))).toBe(
      "/dashboard/configuration/roles?role=r1",
    );
  });

  it("sends the matrix to the roles tab", async () => {
    expect(await target(() => LegacyMatrixPage({ searchParams: Promise.resolve({ role: "r2" }) }))).toBe(
      "/dashboard/configuration/roles?tab=roles&role=r2",
    );
  });

  it("sends the permissions catalog to its tab", async () => {
    expect(await target(() => LegacyPermissionsPage())).toBe(
      "/dashboard/configuration/roles?tab=catalog",
    );
  });

  it("sends direct permissions to their tab", async () => {
    expect(await target(() => LegacyUserPermissionsPage())).toBe("/dashboard/configuration/roles?tab=direct");
  });
});
