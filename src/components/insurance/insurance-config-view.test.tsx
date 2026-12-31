import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import type {
  InsuranceAnnualConfig,
  InsuranceCoverage,
  InsuranceCoverageField,
  InsuranceCounts,
} from "@/lib/api/insurance-coverage";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/insurance/config",
  useSearchParams: () => new URLSearchParams(),
}));

const mockGetConfig = vi.fn();
const mockSave = vi.fn();
vi.mock("@/lib/api/insurance-coverage", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/insurance-coverage")>();
  return {
    ...original,
    getInsuranceAnnualConfig: (...a: unknown[]) => mockGetConfig(...a),
    saveInsuranceAnnualConfig: (...a: unknown[]) => mockSave(...a),
  };
});
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { InsuranceConfigView } from "@/components/insurance/insurance-config-view";

const YEAR = {
  ecclesiastical_year_id: 7,
  label: "2026-2027",
  start_date: "2026-08-01",
  end_date: "2027-07-31",
};

const COUNTS: InsuranceCounts = {
  total: 10,
  covered: 4,
  uninsured: 4,
  in_order: 1,
  in_review: 1,
  proof_rejected: 0,
  free: 0,
};

function field(
  id: number,
  name: string,
  over: Partial<InsuranceCoverageField> = {},
): InsuranceCoverageField {
  return {
    local_field_id: id,
    name,
    clubs_count: 5,
    counts: COUNTS,
    prices: [
      { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 3, insurance_cycle_config_id: 1, unit_cost: "350.00" },
      { club_type_id: 2, club_type_name: "Aventureros", clubs_count: 2, insurance_cycle_config_id: null, unit_cost: null },
    ],
    purchase_deadline: "2027-02-28",
    deadline_locked: false,
    has_payment_instructions: false,
    ...over,
  };
}

function coverage(
  viewer: Partial<InsuranceCoverage["viewer"]>,
  fields: InsuranceCoverageField[] = [field(1, "Asociación Sierra Norte")],
  year: InsuranceCoverage["year"] = YEAR,
): InsuranceCoverage {
  return {
    viewer: {
      scope: { level: "local_field", id: 1 },
      can_configure: false,
      config_local_field_id: null,
      can_choose_config_field: false,
      ...viewer,
    },
    year,
    totals: COUNTS,
    local_fields: fields,
    clubs: [],
  };
}

function annual(over: Partial<InsuranceAnnualConfig> = {}): InsuranceAnnualConfig {
  return {
    local_field: { local_field_id: 1, name: "Asociación Sierra Norte" },
    year: YEAR,
    purchase_deadline: "2027-02-28",
    deadline_locked: false,
    timezone: "America/Mexico_City",
    club_types: [
      { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 3, insurance_cycle_config_id: 1, unit_cost: "350.00", paid_people_count: 0 },
      { club_type_id: 2, club_type_name: "Aventureros", clubs_count: 2, insurance_cycle_config_id: null, unit_cost: null, paid_people_count: 0 },
    ],
    has_payment_instructions: true,
    multiple_products: false,
    ...over,
  };
}

function renderView(
  cov: InsuranceCoverage | null,
  props: {
    requestedFieldId?: number | null;
    canConfigurePaymentInstructions?: boolean;
  } = {},
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <InsuranceConfigView
        coverage={cov}
        requestedFieldId={props.requestedFieldId ?? null}
        canConfigurePaymentInstructions={props.canConfigurePaymentInstructions ?? false}
      />
    </NextIntlClientProvider>,
  );
}

const OWN = { can_configure: true, config_local_field_id: 1 };

describe("InsuranceConfigView", () => {
  beforeEach(() => {
    mockGetConfig.mockReset().mockResolvedValue(annual());
    mockSave.mockReset().mockResolvedValue(annual());
  });
  afterEach(cleanup);

  it("says there is no active year", () => {
    renderView(coverage(OWN, [], null));
    expect(screen.getByText("No hay año eclesiástico activo.")).toBeInTheDocument();
    expect(mockGetConfig).not.toHaveBeenCalled();
  });

  it("shows an error with a retry when the coverage failed to load", () => {
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <InsuranceConfigView
          coverage={null}
          loadError={{ kind: "error" }}
          requestedFieldId={null}
          canConfigurePaymentInstructions={false}
        />
      </NextIntlClientProvider>,
    );
    expect(
      screen.getByText("No se pudo cargar la configuración del seguro"),
    ).toBeInTheDocument();
  });

  describe("configurer with an own field", () => {
    it("lists price per club type, flags the missing one and shows no ids or timezone", async () => {
      renderView(coverage(OWN));
      expect(await screen.findByText("Conquistadores")).toBeInTheDocument();
      expect(screen.getByText("$350.00")).toBeInTheDocument();
      expect(screen.getAllByText("Sin precio").length).toBeGreaterThan(0);
      expect(screen.getByText(/Sin precio para Aventureros/)).toBeInTheDocument();
      expect(screen.queryByText(/America\/Mexico_City/)).not.toBeInTheDocument();
      expect(mockGetConfig).toHaveBeenCalledWith(null);
    });

    it("shows the payment instructions line and links to Órdenes de pago only with the capability", async () => {
      mockGetConfig.mockResolvedValue(annual({ has_payment_instructions: false }));
      const { unmount } = renderView(coverage(OWN), {
        canConfigurePaymentInstructions: true,
      });
      expect(await screen.findByText("Sin instrucciones de pago")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Agregar en Órdenes de pago" }),
      ).toHaveAttribute("href", "/dashboard/payment-orders");
      unmount();

      renderView(coverage(OWN), { canConfigurePaymentInstructions: false });
      expect(await screen.findByText("Sin instrucciones de pago")).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /Órdenes de pago/ })).not.toBeInTheDocument();
    });

    it("saves the prices and the deadline with PUT and warns that the deadline can lock", async () => {
      const user = userEvent.setup();
      renderView(coverage(OWN));
      await user.click(await screen.findByRole("button", { name: "Editar" }));
      const dialog = await screen.findByRole("dialog");
      expect(
        within(dialog).getByText(/ya no se podrá mover/),
      ).toBeInTheDocument();

      await user.type(within(dialog).getByLabelText("Aventureros"), "300");
      await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      expect(mockSave).toHaveBeenCalledWith(
        {
          purchase_deadline: "2027-02-28",
          prices: [
            { club_type_id: 1, unit_cost: 350 },
            { club_type_id: 2, unit_cost: 300 },
          ],
        },
        null,
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("makes the deadline read only with its reason once payments are approved", async () => {
      mockGetConfig.mockResolvedValue(annual({ deadline_locked: true }));
      const user = userEvent.setup();
      renderView(coverage(OWN));
      await user.click(await screen.findByRole("button", { name: "Editar" }));
      const dialog = await screen.findByRole("dialog");
      expect(
        within(dialog).getByText(/Ya hay pagos aprobados en 2026-2027/),
      ).toBeInTheDocument();
      expect(dialog.querySelector('input[type="date"]')).toBeNull();
      expect(within(dialog).queryByText(/ya no se podrá mover/)).not.toBeInTheDocument();
    });

    it("tells how many people paid the old price when it is being changed (D10)", async () => {
      mockGetConfig.mockResolvedValue(
        annual({
          club_types: [
            { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 3, insurance_cycle_config_id: 1, unit_cost: "350.00", paid_people_count: 12 },
            { club_type_id: 2, club_type_name: "Aventureros", clubs_count: 2, insurance_cycle_config_id: 2, unit_cost: "300.00", paid_people_count: 0 },
          ],
        }),
      );
      const user = userEvent.setup();
      renderView(coverage(OWN));
      await user.click(await screen.findByRole("button", { name: "Editar" }));
      const dialog = await screen.findByRole("dialog");
      expect(screen.queryByTestId("paid-notice-1")).not.toBeInTheDocument();

      const input = within(dialog).getByLabelText("Conquistadores");
      await user.clear(input);
      await user.type(input, "400");
      expect(screen.getByTestId("paid-notice-1")).toHaveTextContent(
        "12 personas pagaron $350.00. El nuevo precio aplica a órdenes nuevas.",
      );
      expect(screen.queryByTestId("paid-notice-2")).not.toBeInTheDocument();
    });

    it("shows a server error as a banner inside the modal", async () => {
      mockSave.mockRejectedValue(
        new ApiError("locked", 409, { code: "INSURANCE_CYCLE_DEADLINE_LOCKED" }),
      );
      const user = userEvent.setup();
      renderView(coverage(OWN));
      await user.click(await screen.findByRole("button", { name: "Editar" }));
      const dialog = await screen.findByRole("dialog");
      await user.type(within(dialog).getByLabelText("Aventureros"), "300");
      await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "la fecha límite no se puede cambiar",
      );
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("does not let a price that is already set be emptied", async () => {
      const user = userEvent.setup();
      renderView(coverage(OWN));
      await user.click(await screen.findByRole("button", { name: "Editar" }));
      const dialog = await screen.findByRole("dialog");
      await user.clear(within(dialog).getByLabelText("Conquistadores"));
      await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
      expect(
        await within(dialog).findByText(/no se puede quitar/),
      ).toBeInTheDocument();
      expect(mockSave).not.toHaveBeenCalled();
    });

    it("shows an error inside the block with a retry when the config fails", async () => {
      mockGetConfig.mockRejectedValueOnce(new ApiError("boom", 500, null));
      const user = userEvent.setup();
      renderView(coverage(OWN));
      expect(
        await screen.findByText("No se pudo cargar la configuración del seguro"),
      ).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /Reintentar/ }));
      expect(await screen.findByText("Conquistadores")).toBeInTheDocument();
      expect(mockGetConfig).toHaveBeenCalledTimes(2);
    });
  });

  describe("everyone else: «Precio por campo» read only", () => {
    const FIELDS = [
      field(1, "Asociación Sierra Norte", { has_payment_instructions: true, deadline_locked: true }),
      field(2, "Asociación Costa Azul"),
    ];

    it("lists the fields and opens a read-only sheet", async () => {
      const user = userEvent.setup();
      renderView(
        coverage({ scope: { level: "union", id: 3 } }, FIELDS),
        { canConfigurePaymentInstructions: true },
      );
      expect(screen.getByText("Precio por campo")).toBeInTheDocument();
      expect(mockGetConfig).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
      expect(
        screen.getAllByText(/Lo configura la dirección de cada Campo local/).length,
      ).toBeGreaterThan(0);

      await user.click(
        screen.getAllByRole("button", { name: "Asociación Costa Azul: ver el detalle" })[0],
      );
      const sheet = await screen.findByRole("dialog");
      expect(within(sheet).getByText("Seguro 2026-2027 · solo lectura")).toBeInTheDocument();
      expect(within(sheet).getByText("$350.00")).toBeInTheDocument();
      expect(within(sheet).getByText("Sin instrucciones de pago")).toBeInTheDocument();
      expect(
        within(sheet).getByRole("link", { name: "Agregar en Órdenes de pago" }),
      ).toBeInTheDocument();
    });

    it("never edits for an admin anchored to a union even if the permission exists", () => {
      renderView(
        coverage({ can_configure: false, scope: { level: "union", id: 3 } }, FIELDS),
      );
      expect(screen.queryByRole("link", { name: /editar el precio/ })).not.toBeInTheDocument();
      expect(mockGetConfig).not.toHaveBeenCalled();
    });
  });

  describe("super-admin without a field of their own", () => {
    const FIELDS = [field(1, "Asociación Sierra Norte"), field(2, "Asociación Costa Azul")];
    const SUPER = {
      can_configure: true,
      can_choose_config_field: true,
      scope: { level: "all" as const, id: null },
    };

    it("picks the field from the table", () => {
      renderView(coverage(SUPER, FIELDS));
      const links = screen.getAllByRole("link", {
        name: "Asociación Costa Azul: editar el precio",
      });
      expect(links[0]).toHaveAttribute(
        "href",
        "/dashboard/insurance/config?local_field_id=2",
      );
      expect(mockGetConfig).not.toHaveBeenCalled();
    });

    it("edits the picked field and offers a way back", async () => {
      renderView(coverage(SUPER, FIELDS), { requestedFieldId: 2 });
      expect(await screen.findByText("Conquistadores")).toBeInTheDocument();
      expect(mockGetConfig).toHaveBeenCalledWith(2);
      expect(screen.getByRole("link", { name: /Todos los campos/ })).toHaveAttribute(
        "href",
        "/dashboard/insurance/config",
      );
    });

    it("ignores a field that is not in the territory", () => {
      renderView(coverage(SUPER, FIELDS), { requestedFieldId: 99 });
      expect(screen.getByText("Precio por campo")).toBeInTheDocument();
      expect(mockGetConfig).not.toHaveBeenCalled();
    });
  });
});
