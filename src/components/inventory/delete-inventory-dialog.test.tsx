/**
 * Integration tests for DeleteInventoryDialog.
 *
 * Architecture notes:
 * ------------------------------------------------------------------
 * AlertDialog (no React Hook Form). Two buttons: Cancelar / Eliminar.
 * On confirm: calls `deleteInventoryItem(item.inventory_id)`, shows
 * success toast, calls onSuccess() and closes the dialog.
 *
 * `deleteInventoryItem` is mocked at module boundary.
 *
 * Vitest uses `globals: false` — explicit `cleanup()` per `afterEach`.
 */

import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
// ---------------------------------------------------------------------------
// jsdom polyfills
// ---------------------------------------------------------------------------

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// ---------------------------------------------------------------------------
// Module-level mocks
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockDeleteInventoryItem = vi.fn<(...args: any[]) => Promise<unknown>>();

vi.mock("@/lib/api/inventory", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/inventory")>();
  return {
    ...original,
    deleteInventoryItem: (...args: unknown[]) => mockDeleteInventoryItem(...args),
  };
});

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    error: (msg: string) => mockToastError(msg),
    success: (msg: string) => mockToastSuccess(msg),
  },
}));

import { ApiError } from "@/lib/api/client";
import { DeleteInventoryDialog, type DeleteInventoryTarget } from "@/components/inventory/delete-inventory-dialog";

// ---------------------------------------------------------------------------
// Fixtures (fictional: Club Orión)
// ---------------------------------------------------------------------------

const STUB_ITEM: DeleteInventoryTarget = {
  inventory_id: 33,
  name: "Tienda de campaña grande",
  amount: 2,
  value: 3000,
};

const t = messages.inventory.delete;
const tErrors = messages.inventory.club.errors;

interface RenderOpts {
  open?: boolean;
  item?: DeleteInventoryTarget | null;
  origin?: "row" | "sheet";
}

function renderDialog(opts: RenderOpts = {}) {
  const { open = true, item = STUB_ITEM, origin = "row" } = opts;
  const onOpenChange = vi.fn();
  const onSuccess = vi.fn();
  const utils = render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <DeleteInventoryDialog
        open={open}
        onOpenChange={onOpenChange}
        item={item}
        clubName="Club Orión"
        sectionName="Conquistadores"
        origin={origin}
        onSuccess={onSuccess}
      />
    </NextIntlClientProvider>,
  );
  return { ...utils, onOpenChange, onSuccess };
}

async function confirm() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: t.confirm }));
  });
}

describe("DeleteInventoryDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDeleteInventoryItem.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
  });

  it("from a row: names the item and where it stops showing", () => {
    renderDialog();
    expect(screen.getByRole("heading", { name: "¿Eliminar «Tienda de campaña grande»?" })).toBeInTheDocument();
    expect(screen.getByText(/Deja de verse en el inventario de Club Orión · Conquistadores/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.cancel })).toBeInTheDocument();
  });

  it("from the sheet: says the pieces and value that stop counting", () => {
    renderDialog({ origin: "sheet" });
    expect(
      screen.getByRole("heading", { name: "¿Eliminar «Tienda de campaña grande» del inventario?" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 piezas y .*3,000\.00 de valor estimado/)).toBeInTheDocument();
  });

  it("from the sheet without a value: leaves the value out", () => {
    renderDialog({ origin: "sheet", item: { ...STUB_ITEM, value: null } });
    expect(screen.getByText(/2 piezas\. El historial se conserva\./)).toBeInTheDocument();
  });

  it("does not render content when closed", () => {
    renderDialog({ open: false });
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("does not call the API without an item", async () => {
    renderDialog({ item: null });
    await confirm();
    expect(mockDeleteInventoryItem).not.toHaveBeenCalled();
  });

  it("deletes by inventory_id, toasts, closes and calls onSuccess", async () => {
    const { onOpenChange, onSuccess } = renderDialog();
    await confirm();
    await waitFor(() => expect(mockDeleteInventoryItem).toHaveBeenCalledWith(33));
    expect(mockToastSuccess).toHaveBeenCalledWith("Eliminaste Tienda de campaña grande del inventario.");
    expect(onSuccess).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("cancel closes without calling the API", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog();
    await user.click(screen.getByRole("button", { name: t.cancel }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mockDeleteInventoryItem).not.toHaveBeenCalled();
  });

  it("shows the territory read-only message inside the dialog on 403", async () => {
    mockDeleteInventoryItem.mockRejectedValue(
      new ApiError("Forbidden", 403, { code: "INVENTORY_TERRITORY_READ_ONLY" }),
    );
    const { onSuccess } = renderDialog();
    await confirm();
    expect(await screen.findByRole("alert")).toHaveTextContent(tErrors.territoryReadOnly);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it("shows the generic message for an unknown failure", async () => {
    mockDeleteInventoryItem.mockRejectedValue("boom");
    renderDialog();
    await confirm();
    expect(await screen.findByRole("alert")).toHaveTextContent(tErrors.generic);
  });

  it("disables both buttons while deleting", async () => {
    let resolveDelete!: () => void;
    mockDeleteInventoryItem.mockReturnValue(new Promise<unknown>((res) => (resolveDelete = () => res({ ok: true }))));
    renderDialog();
    await confirm();
    expect(screen.getByRole("button", { name: t.deleting })).toBeDisabled();
    expect(screen.getByRole("button", { name: t.cancel })).toBeDisabled();
    await act(async () => resolveDelete());
  });
});
