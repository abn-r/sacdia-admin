/**
 * Catalog create must send a geography owner id for platform admin.
 * Super-admin / admin-without-territory resolve to `{ level: "all" }` and
 * POST /camporee-order-products 422s without owner_*_id.
 */

import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";
import type { AuthUser } from "@/lib/auth/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.releasePointerCapture) {
  Element.prototype.releasePointerCapture = () => {};
}

const mocks = vi.hoisted(() => ({
  user: null as AuthUser | null,
  listProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  addOption: vi.fn(),
  listDivisions: vi.fn(),
  listUnions: vi.fn(),
  listLocalFields: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: mocks.user,
    isLoading: false,
    refresh: async () => {},
  }),
}));

vi.mock("@/lib/api/camporee-orders", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/camporee-orders")>();
  return {
    ...original,
    listCamporeeOrderProducts: (...args: unknown[]) =>
      mocks.listProducts(...args),
    createCamporeeOrderProduct: (...args: unknown[]) =>
      mocks.createProduct(...args),
    updateCamporeeOrderProduct: (...args: unknown[]) =>
      mocks.updateProduct(...args),
    addCamporeeOrderProductOption: (...args: unknown[]) =>
      mocks.addOption(...args),
  };
});

vi.mock("@/lib/api/geography", () => ({
  listDivisions: (...args: unknown[]) => mocks.listDivisions(...args),
  listUnions: (...args: unknown[]) => mocks.listUnions(...args),
  listLocalFields: (...args: unknown[]) => mocks.listLocalFields(...args),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { CamporeeOrderCatalogClient } from "@/components/camporee-orders/camporee-order-catalog-client";

const catalog = messages.camporee_orders.catalog;

const SUPER_ADMIN: AuthUser = buildAuthUser({
  id: "admin-1",
  email: "admin@test.com",
  roles: ["super-admin"],
  permissions: ["camporee-orders:catalog-manage"],
});

const DIVISION_ADMIN: AuthUser = buildAuthUser({
  id: "dia-1",
  email: "dia@test.com",
  // An admin anchored to a Division. The Division's own leadership only reads.
  roles: ["admin"],
  permissions: ["camporee-orders:catalog-manage"],
  scope: { division: { id: 4, name: "Interamericana" } },
});

function renderCatalog() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CamporeeOrderCatalogClient />
    </NextIntlClientProvider>,
  );
}

async function openCreateDialog() {
  await screen.findByText(catalog.empty);
  await userEvent.click(
    screen.getByRole("button", { name: catalog.createProduct }),
  );
  await screen.findByRole("heading", { name: catalog.createTitle });
}

describe("CamporeeOrderCatalogClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = SUPER_ADMIN;
    mocks.listProducts.mockResolvedValue([]);
    mocks.createProduct.mockResolvedValue({ camporee_order_product_id: "p1" });
    mocks.updateProduct.mockResolvedValue({});
    mocks.addOption.mockResolvedValue({});
    mocks.listDivisions.mockResolvedValue([
      { division_id: 4, name: "Interamericana", active: true },
    ]);
    mocks.listUnions.mockResolvedValue([
      { union_id: 8, name: "Unión Mexicana", country_id: 1, active: true },
    ]);
    mocks.listLocalFields.mockResolvedValue([
      { local_field_id: 7, name: "Campo Norte", union_id: 8, active: true },
    ]);
  });

  afterEach(() => {
    cleanup();
  });

  it("asks platform admin for owner territory and posts owner_division_id", async () => {
    renderCatalog();
    await openCreateDialog();

    await waitFor(() => {
      expect(mocks.listDivisions).toHaveBeenCalled();
    });

    expect(
      screen.getByLabelText(catalog.fieldOwnerScope),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(catalog.fieldOwnerTerritory),
    ).toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText(catalog.fieldTitle),
      "Playera evento",
    );

    const save = screen.getByRole("button", { name: catalog.save });
    expect(save).toBeDisabled();

    await userEvent.click(screen.getByLabelText(catalog.fieldOwnerTerritory));
    await userEvent.click(
      await screen.findByRole("option", { name: "Interamericana" }),
    );

    await waitFor(() => {
      expect(save).not.toBeDisabled();
    });
    await userEvent.click(save);

    await waitFor(() => {
      expect(mocks.createProduct).toHaveBeenCalledWith({
        title: "Playera evento",
        size_scheme: "LETTER",
        owner_scope: "DIVISION",
        owner_division_id: 4,
      });
    });
  });

  it("does not show owner picks for a locked division actor", async () => {
    mocks.user = DIVISION_ADMIN;
    renderCatalog();
    await openCreateDialog();

    expect(mocks.listDivisions).not.toHaveBeenCalled();
    expect(
      screen.queryByLabelText(catalog.fieldOwnerScope),
    ).not.toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText(catalog.fieldTitle),
      "Playera evento",
    );
    await userEvent.click(screen.getByRole("button", { name: catalog.save }));

    await waitFor(() => {
      expect(mocks.createProduct).toHaveBeenCalledWith({
        title: "Playera evento",
        size_scheme: "LETTER",
        owner_scope: "DIVISION",
        owner_division_id: 4,
      });
    });
  });

  it("offers the Division leadership no catalog change, only the list", async () => {
    mocks.user = buildAuthUser({
      id: "dia-2",
      email: "director.dia@test.com",
      roles: ["director-dia"],
      permissions: ["camporee-orders:catalog-manage"],
      scope: { division: { id: 4, name: "Interamericana" } },
    });
    renderCatalog();

    await screen.findByText(catalog.empty);
    expect(screen.queryByRole("button", { name: catalog.createProduct })).not.toBeInTheDocument();
  });

  describe("product list", () => {
    function product(overrides: Record<string, unknown> = {}) {
      return {
        camporee_order_product_id: "p1",
        owner_scope: "DIVISION",
        owner_division_id: 4,
        owner_union_id: null,
        owner_local_field_id: null,
        title: "Playera evento",
        description: null,
        size_scheme: "LETTER",
        club_type_id: null,
        active: true,
        options: [],
        ...overrides,
      };
    }

    async function renderWithProducts(products: ReturnType<typeof product>[]) {
      mocks.user = DIVISION_ADMIN;
      mocks.listProducts.mockResolvedValue(products);
      renderCatalog();
      await screen.findByText(products[0]!.title as string);
    }

    it("shows the size scheme with its translated label, not the raw enum", async () => {
      await renderWithProducts([product({ size_scheme: "LETTER" })]);

      expect(screen.getByText(catalog.sizeScheme.LETTER)).toBeInTheDocument();
      expect(screen.queryByText("LETTER")).not.toBeInTheDocument();
    });

    it("labels the status column and shows Activo / Inactivo for every product", async () => {
      await renderWithProducts([
        product(),
        product({ camporee_order_product_id: "p2", title: "Gorra", active: false }),
      ]);

      expect(screen.getByRole("columnheader", { name: catalog.colStatus })).toBeInTheDocument();
      expect(catalog.colStatus).toBe("Estado");
      expect(screen.getByText(catalog.active)).toBeInTheDocument();
      expect(screen.getByText(catalog.inactive)).toBeInTheDocument();
    });

    it("asks for confirmation before deactivating and does nothing until confirmed", async () => {
      await renderWithProducts([product()]);

      await userEvent.click(screen.getByRole("button", { name: catalog.deactivate }));

      const dialog = await screen.findByRole("alertdialog");
      expect(dialog).toHaveTextContent(catalog.deactivateConfirmTitle);
      expect(dialog).toHaveTextContent("Playera evento");
      expect(mocks.updateProduct).not.toHaveBeenCalled();

      await userEvent.click(within(dialog).getByRole("button", { name: catalog.deactivate }));

      await waitFor(() => {
        expect(mocks.updateProduct).toHaveBeenCalledWith("p1", { active: false });
      });
    });

    it("does not deactivate when the confirmation is cancelled", async () => {
      await renderWithProducts([product()]);

      await userEvent.click(screen.getByRole("button", { name: catalog.deactivate }));
      const dialog = await screen.findByRole("alertdialog");
      await userEvent.click(within(dialog).getByRole("button", { name: messages.camporee_orders.detail.cancel }));

      await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
      expect(mocks.updateProduct).not.toHaveBeenCalled();
    });

    it("lets the owner activate an inactive product again", async () => {
      await renderWithProducts([product({ active: false })]);

      expect(screen.queryByRole("button", { name: catalog.deactivate })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: catalog.activate }));

      await waitFor(() => {
        expect(mocks.updateProduct).toHaveBeenCalledWith("p1", { active: true });
      });
    });

    it("manages the sizes of a sized product from the catalog and refreshes the list", async () => {
      await renderWithProducts([product()]);

      await userEvent.click(screen.getByRole("button", { name: `${catalog.options.button}: Playera evento` }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.type(within(dialog).getByLabelText(catalog.options.addLabel), "M");
      await userEvent.click(within(dialog).getByRole("button", { name: catalog.options.add }));

      await waitFor(() => {
        expect(mocks.addOption).toHaveBeenCalledWith("p1", { label: "M", sort_order: 0 });
      });
      // initial load + silent refresh after the write
      await waitFor(() => expect(mocks.listProducts).toHaveBeenCalledTimes(2));
    });

    it("hides the sizes button for products without size scheme", async () => {
      await renderWithProducts([product({ size_scheme: "NONE" })]);

      expect(
        screen.queryByRole("button", { name: `${catalog.options.button}: Playera evento` }),
      ).not.toBeInTheDocument();
    });

    it("shows sizes read-only for products the actor does not own", async () => {
      await renderWithProducts([
        product({ owner_scope: "UNION", owner_division_id: null, owner_union_id: 8 }),
      ]);

      await userEvent.click(screen.getByRole("button", { name: `${catalog.options.button}: Playera evento` }));
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText(catalog.options.readOnly)).toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: catalog.options.add })).not.toBeInTheDocument();
    });

    it("offers no activate/deactivate actions for products the actor does not own", async () => {
      await renderWithProducts([
        product({ owner_scope: "UNION", owner_division_id: null, owner_union_id: 8 }),
      ]);

      expect(screen.getByText(catalog.readOnly)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: catalog.deactivate })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: catalog.activate })).not.toBeInTheDocument();
    });
  });
});
