import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  summary: vi.fn(),
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  // `cache` memoises per request; each test needs a fresh call.
  cache: <T,>(fn: T) => fn,
}));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = (await import("../../../messages/es.json")).default;
  return {
    getTranslations: async (namespace: string) =>
      createTranslator({ locale: "es", messages, namespace: namespace as "nav" }),
  };
});
vi.mock("@/lib/api/admin-catalog-summary", () => ({ getAdminCatalogSummary: mocks.summary }));
vi.mock("@/lib/auth/require-page-access", () => ({ canAccessDashboardPath: () => true }));

import { getCatalogRailGroups } from "@/lib/catalogs/rail-server";
import type { AuthUser } from "@/lib/auth/types";

const user = { id: "u1" } as unknown as AuthUser;

describe("getCatalogRailGroups", () => {
  beforeEach(() => {
    mocks.summary.mockReset();
  });

  it("shows the active count of each catalog and none for «Uniones a iglesias»", async () => {
    mocks.summary.mockResolvedValue({
      items: [
        { catalog: "divisions", active: 3, inactive: 0 },
        { catalog: "allergies", active: 107, inactive: 4 },
        { catalog: "unions", active: 1, inactive: 2 },
      ],
    });

    const items = (await getCatalogRailGroups(user)).flatMap((group) => group.items);

    expect(items.find((item) => item.href === "/dashboard/catalogs/allergies")).toMatchObject({
      label: "Alergias",
      count: 107,
    });
    expect(items.find((item) => item.href === "/dashboard/catalogs/divisions")).toMatchObject({ count: 3 });
    const territory = items.find((item) => item.href === "/dashboard/catalogs/territory");
    expect(territory?.label).toBe("Uniones a iglesias");
    expect(territory).not.toHaveProperty("count");
  });

  it("renders the rail without numbers when the summary fails or answers 403", async () => {
    mocks.summary.mockRejectedValue(new Error("403"));

    const groups = await getCatalogRailGroups(user);
    const items = groups.flatMap((group) => group.items);

    expect(items.length).toBeGreaterThan(20);
    expect(items.some((item) => "count" in item)).toBe(false);
  });
});
