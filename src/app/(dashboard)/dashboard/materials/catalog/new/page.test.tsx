import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({}) }));
vi.mock("@/lib/materials/catalog-form-data", () => ({ loadProductFormData: async () => null }));
vi.mock("../page", () => ({ default: () => null }));
vi.mock("../_components/product-form", () => ({ ProductForm: () => null }));

import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import NewProductPage from "./page";

describe("direct load of /materials/catalog/new without the right to create", () => {
  it("says it is forbidden instead of «not found»", async () => {
    const page = await NewProductPage();
    const children = page.props.children as Array<{ type: unknown }>;
    expect(children.map((child) => child.type)).toContain(FormModalForbidden);
  });
});
