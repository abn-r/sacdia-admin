import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { PaymentOrderConfig } from "@/lib/api/field-payment-orders";

const mockGetConfig = vi.fn();
const mockUpsertConfig = vi.fn();

vi.mock("@/lib/api/field-payment-orders", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/field-payment-orders")>();
  return {
    ...original,
    getPaymentOrderConfig: (...args: unknown[]) => mockGetConfig(...args),
    upsertPaymentOrderConfig: (...args: unknown[]) => mockUpsertConfig(...args),
  };
});

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

// Radix Select needs these DOM APIs, which jsdom does not implement.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.setPointerCapture) {
  Element.prototype.setPointerCapture = () => {};
}
if (!Element.prototype.releasePointerCapture) {
  Element.prototype.releasePointerCapture = () => {};
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

import { PaymentInstructionsPanel } from "@/components/payment-orders/payment-instructions-panel";

const STUB_CONFIG: PaymentOrderConfig = {
  field_payment_order_config_id: 1,
  local_field_id: 4,
  bank_name: "Banco Azteca",
  bank_account: "1234567890",
  bank_clabe: null,
  bank_holder: "Asociación Metropolitana",
  cash_instructions: null,
  extra_notes: null,
  active: true,
};

function renderPanel(
  requiresLocalFieldId = false,
  localFieldOptions: Array<{
    local_field_id: number;
    name: string;
    union_id: number;
  }> = [],
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <PaymentInstructionsPanel
        requiresLocalFieldId={requiresLocalFieldId}
        localFieldOptions={localFieldOptions}
      />
    </NextIntlClientProvider>,
  );
}

describe("PaymentInstructionsPanel", () => {
  beforeEach(() => {
    mockGetConfig.mockReset();
    mockUpsertConfig.mockReset();
    mockGetConfig.mockResolvedValue(STUB_CONFIG);
    mockUpsertConfig.mockResolvedValue(STUB_CONFIG);
  });

  afterEach(() => {
    cleanup();
  });

  it("loads the current config for LF leadership on mount", async () => {
    renderPanel();

    await waitFor(() => {
      expect(mockGetConfig).toHaveBeenCalledWith(undefined);
    });
    expect(await screen.findByDisplayValue("Banco Azteca")).toBeInTheDocument();
    expect(screen.getByDisplayValue("1234567890")).toBeInTheDocument();
  });

  it("does not auto-load for global admins until a local field is chosen", async () => {
    const user = userEvent.setup();
    renderPanel(true);

    expect(mockGetConfig).not.toHaveBeenCalled();
    const loadButton = screen.getByRole("button", { name: "Cargar" });
    expect(loadButton).toBeDisabled();

    await user.type(screen.getByLabelText("Campo local"), "4");
    expect(loadButton).not.toBeDisabled();
    await user.click(loadButton);

    await waitFor(() => {
      expect(mockGetConfig).toHaveBeenCalledWith(4);
    });
  });

  it("shows a territorial field picker instead of skipping to the home field", () => {
    renderPanel(true, [
      { local_field_id: 4, name: "Campo Norte", union_id: 2 },
      { local_field_id: 9, name: "Campo Casa", union_id: 2 },
    ]);

    expect(mockGetConfig).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Campo local")).toHaveAttribute(
      "role",
      "combobox",
    );
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByText("Campo local (ID)")).not.toBeInTheDocument();
  });

  it("does not warn about missing payment methods before a field is chosen", () => {
    renderPanel(true, [
      { local_field_id: 4, name: "Campo Norte", union_id: 2 },
      { local_field_id: 9, name: "Campo Casa", union_id: 2 },
    ]);

    expect(
      screen.queryByText(/Configura al menos una vía de pago/),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Selecciona un campo local para ver y editar sus instrucciones de pago.",
      ),
    ).toBeInTheDocument();
  });

  it("loads the config as soon as a field is picked, without a Cargar click", async () => {
    const user = userEvent.setup();
    renderPanel(true, [
      { local_field_id: 4, name: "Campo Norte", union_id: 2 },
      { local_field_id: 9, name: "Campo Casa", union_id: 2 },
    ]);

    expect(screen.queryByRole("button", { name: "Cargar" })).not.toBeInTheDocument();

    await user.click(screen.getByLabelText("Campo local"));
    await user.click(await screen.findByRole("option", { name: "Campo Norte" }));

    await waitFor(() => {
      expect(mockGetConfig).toHaveBeenCalledWith(4);
    });
    expect(await screen.findByDisplayValue("Banco Azteca")).toBeInTheDocument();
  });

  it("loads the only reachable field automatically", async () => {
    renderPanel(true, [{ local_field_id: 4, name: "Campo Norte", union_id: 2 }]);

    await waitFor(() => {
      expect(mockGetConfig).toHaveBeenCalledWith(4);
    });
    expect(await screen.findByDisplayValue("Banco Azteca")).toBeInTheDocument();
  });

  it("blocks saving when neither bank nor cashier data is present", async () => {
    const user = userEvent.setup();
    mockGetConfig.mockResolvedValue({
      ...STUB_CONFIG,
      bank_account: null,
      bank_clabe: null,
      cash_instructions: null,
    });
    renderPanel();
    await screen.findByDisplayValue("Banco Azteca");

    expect(
      screen.getByText(
        "Configura al menos una vía de pago: datos bancarios o instrucciones de caja.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();

    await user.type(
      screen.getByLabelText("Instrucciones de caja"),
      "Pagar en la caja del campo",
    );
    expect(screen.getByRole("button", { name: "Guardar" })).not.toBeDisabled();
  });

  it("saves the trimmed config", async () => {
    const user = userEvent.setup();
    renderPanel();
    await screen.findByDisplayValue("Banco Azteca");

    await user.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mockUpsertConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          local_field_id: 4,
          bank_name: "Banco Azteca",
          bank_account: "1234567890",
          active: true,
        }),
      );
    });
  });
});
