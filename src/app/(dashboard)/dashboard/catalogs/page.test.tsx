import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn(),
  groups: vi.fn(),
  canAccess: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u1" }) }));
vi.mock("@/lib/auth/require-page-access", () => ({ canAccessDashboardPath: mocks.canAccess }));
vi.mock("@/lib/catalogs/rail-server", () => ({ getCatalogRailGroups: mocks.groups }));

import CatalogsIndexPage from "./page";

const group = (...hrefs: string[]) => ({
  label: "g",
  items: hrefs.map((href) => ({ href, label: href })),
});

describe("catalogs index", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canAccess.mockReturnValue(true);
  });

  it("redirects to the territory page when the user can open it", async () => {
    mocks.groups.mockResolvedValue([
      group("/dashboard/catalogs/divisions", "/dashboard/catalogs/territory"),
      group("/dashboard/catalogs/allergies"),
    ]);
    await CatalogsIndexPage();
    expect(mocks.redirect).toHaveBeenCalledWith("/dashboard/catalogs/territory");
  });

  it("keeps the first visible catalog for users without territory access", async () => {
    mocks.groups.mockResolvedValue([group("/dashboard/catalogs/allergies", "/dashboard/catalogs/medicines")]);
    await CatalogsIndexPage();
    expect(mocks.redirect).toHaveBeenCalledWith("/dashboard/catalogs/allergies");
  });
});
