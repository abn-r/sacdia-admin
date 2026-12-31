import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mockOverview = vi.fn();
const mockCategories = vi.fn();
const formProps = vi.fn();

function translator(ns?: string) {
  return (key: string, values?: Record<string, unknown>) =>
    `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
}

vi.mock("next-intl/server", () => ({ getTranslations: async (ns?: string) => translator(ns) }));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`REDIRECT:${href}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u-1" }) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/components/shared/form-modal", () => ({
  RouteFormModal: ({
    title,
    description,
    dismissHref,
    children,
  }: {
    title: string;
    description?: string;
    dismissHref?: string;
    children: React.ReactNode;
  }) => (
    <div role="dialog" aria-label={title} data-dismiss={dismissHref ?? ""}>
      <p>{description}</p>
      {children}
    </div>
  ),
}));
vi.mock("@/components/shared/form-modal-forbidden", () => ({
  FormModalForbidden: ({ title, dismissHref }: { title: string; dismissHref?: string }) => (
    <div role="dialog" aria-label={title} data-forbidden="true" data-dismiss={dismissHref ?? ""} />
  ),
}));
vi.mock("@/components/inventory/inventory-item-form", () => ({
  InventoryItemForm: (props: Record<string, unknown>) => {
    formProps(props);
    return <form aria-label="item-form" />;
  },
}));
vi.mock("@/lib/api/inventory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/inventory")>()),
  getInventoryClubOverview: (...a: unknown[]) => mockOverview(...a),
  listInventoryCategories: (...a: unknown[]) => mockCategories(...a),
}));

import { orionOverview } from "@/lib/inventory/__fixtures__/inventory";
import { InventoryModal } from "./inventory-modal";

const F = "inventory.item.form";

beforeEach(() => {
  vi.clearAllMocks();
  mockCategories.mockResolvedValue([{ inventory_category_id: 5, name: "Campamento" }]);
});
afterEach(() => cleanup());

describe("InventoryModal", () => {
  it("registers in the chosen section, back to that section of the club page", async () => {
    mockOverview.mockResolvedValue(orionOverview());
    render(await InventoryModal({ searchParams: { club: "10", section: "102" }, dismissHref: "/x" }));
    expect(screen.getByRole("dialog", { name: `${F}.titleNew|{"club":"Club Orión"}` })).toHaveAttribute("data-dismiss", "/x");
    expect(screen.getByText(`${F}.where|{"club":"Club Orión","section":"Aventureros"}`)).toBeInTheDocument();
    expect(formProps).toHaveBeenCalledWith(
      expect.objectContaining({
        clubId: 102,
        instanceType: "adv",
        sectionName: "Aventureros",
        item: null,
        listHref: "/dashboard/inventory/clubs/10?section=102",
      }),
    );
  });

  it("edits the item found in the club overview", async () => {
    mockOverview.mockResolvedValue(orionOverview());
    render(await InventoryModal({ searchParams: { club: "10" }, itemId: 2 }));
    expect(screen.getByRole("dialog", { name: `${F}.titleEdit|{"name":"Linterna recargable"}` })).toBeInTheDocument();
    expect(formProps).toHaveBeenCalledWith(
      expect.objectContaining({ clubId: 101, instanceType: "pathf", item: expect.objectContaining({ inventory_id: 2 }) }),
    );
  });

  it("readers of the club get the forbidden frame, from the viewer flags", async () => {
    mockOverview.mockResolvedValue(orionOverview({ can_create: false, can_update: false, can_delete: false }));
    render(await InventoryModal({ searchParams: { club: "10", section: "101" } }));
    expect(screen.getByRole("dialog")).toHaveAttribute("data-forbidden", "true");
    expect(formProps).not.toHaveBeenCalled();
  });

  it("without a club goes to the landing; an unknown item back to the club page", async () => {
    await expect(InventoryModal({ searchParams: {} })).rejects.toThrow("REDIRECT:/dashboard/inventory");
    mockOverview.mockResolvedValue(orionOverview());
    await expect(InventoryModal({ searchParams: { club: "10" }, itemId: 99 })).rejects.toThrow(
      "REDIRECT:/dashboard/inventory/clubs/10",
    );
  });

  it("several sections and no ?section= go back to the club page", async () => {
    mockOverview.mockResolvedValue(orionOverview());
    await expect(InventoryModal({ searchParams: { club: "10" } })).rejects.toThrow(
      "REDIRECT:/dashboard/inventory/clubs/10",
    );
  });
});
