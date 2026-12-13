import { beforeEach, describe, expect, it, vi } from "vitest";

const mockList = vi.fn();
const mockCategories = vi.fn();
const mockProduct = vi.fn();

vi.mock("@/lib/api/materials", () => ({
  listInventoryV2: (...a: unknown[]) => mockList(...a),
  listCategoriesAdminV2: (...a: unknown[]) => mockCategories(...a),
  getInventoryProduct: (...a: unknown[]) => mockProduct(...a),
}));
vi.mock("@/lib/auth/territory-scope", () => ({ listLocalFieldsForTerritory: vi.fn(async () => []) }));
vi.mock("@/lib/auth/user-local-field", () => ({
  canPickLocalField: () => false,
  resolveUserLocalField: () => ({ scope: "single", localFieldId: 3 }),
  toLocalFieldOptions: () => [],
}));

import type { AuthUser } from "@/lib/auth/types";
import { loadCategoryFormData, loadProductFormData } from "./catalog-form-data";

const USER = { id: "u-1" } as unknown as AuthUser;
const viewer = (can_operate: boolean) => ({ data: [], viewer: { can_operate, multi_field: false } });

beforeEach(() => {
  vi.clearAllMocks();
  mockCategories.mockResolvedValue([
    { id: "c-1", label: "Uniformes", active: true, can_edit: true },
    { id: "c-2", label: "Insignias", active: true, can_edit: false },
  ]);
});

describe("loadProductFormData", () => {
  it("refuses when C1 says the actor cannot operate", async () => {
    mockList.mockResolvedValue(viewer(false));
    expect(await loadProductFormData(USER)).toBeNull();
  });

  it("loads the product through C2 for edit", async () => {
    mockList.mockResolvedValue(viewer(true));
    mockProduct.mockResolvedValue({ id: "p-1", title: "Pañoleta Orión" });
    const data = await loadProductFormData(USER, "p-1");
    expect(mockProduct).toHaveBeenCalledWith("p-1");
    expect(data?.product).toEqual({ id: "p-1", title: "Pañoleta Orión" });
    expect(data?.actorLocalFieldId).toBe(3);
  });

  it("a product out of reach (C2 404) is refused", async () => {
    mockList.mockResolvedValue(viewer(true));
    mockProduct.mockRejectedValue(new Error("404"));
    expect(await loadProductFormData(USER, "p-x")).toBeNull();
  });
});

describe("loadCategoryFormData", () => {
  it("refuses a category another field uses (can_edit false)", async () => {
    mockList.mockResolvedValue(viewer(true));
    expect(await loadCategoryFormData(USER, "c-2")).toBeNull();
    expect((await loadCategoryFormData(USER, "c-1"))?.categoria?.id).toBe("c-1");
  });

  it("only operators create categories", async () => {
    mockList.mockResolvedValue(viewer(false));
    expect(await loadCategoryFormData(USER)).toBeNull();
    mockList.mockResolvedValue(viewer(true));
    expect(await loadCategoryFormData(USER)).toEqual({ categoria: null });
  });
});
