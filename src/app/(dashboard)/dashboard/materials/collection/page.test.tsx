import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockCollection = vi.fn();
const mockPatch = vi.fn();
const mockRefresh = vi.fn();

function translator(ns?: string) {
  const t = (key: string, values?: Record<string, unknown>) =>
    `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
  t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
  return t;
}

vi.mock("next-intl", () => ({
  useTranslations: translator,
  useFormatter: () => ({ dateTime: () => "9 de diciembre de 2026", list: (l: string[]) => l.join(", ") }),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns?: string) => translator(ns),
  getFormatter: async () => ({ list: (l: string[]) => l.join(", ") }),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), refresh: mockRefresh, push: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u-1" }) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/components/shared/page-header", () => ({
  PageHeader: ({
    title,
    description,
    breadcrumbs,
  }: {
    title: string;
    description?: React.ReactNode;
    breadcrumbs?: Array<{ label: string }>;
  }) => (
    <header>
      {breadcrumbs ? <nav aria-label="crumbs">{breadcrumbs.map((b) => b.label).join(" › ")}</nav> : null}
      <h1>{title}</h1>
      <div data-testid="finding">{description}</div>
    </header>
  ),
}));
vi.mock("@/lib/api/materials", () => ({
  listCollection: (...a: unknown[]) => mockCollection(...a),
  patchCollectionConfig: (...a: unknown[]) => mockPatch(...a),
}));

import { ApiError } from "@/lib/api/client";
import type { MaterialCollectionItem } from "@/lib/types/materials";
import CollectionPage from "./page";

const T = "materials.collection";

function item(overrides: Partial<MaterialCollectionItem> = {}): MaterialCollectionItem {
  return {
    local_field: { local_field_id: 3, name: "Campo Orión" },
    account_status: "ready",
    account: {
      source: "field",
      bank_name: "Banco Orión",
      account_holder: "Mateo Herrera",
      clabe: "012180001234567891",
    },
    field_account: {
      bank_name: "Banco Orión",
      account_holder: "Mateo Herrera",
      clabe_masked: "•••• 7891",
      usable: true,
      updated_at: "2026-12-09T10:00:00Z",
    },
    materials_account: null,
    use_own_account: false,
    envio_centavos_default: 9000,
    pickup_address: "Calle Orión 12, Centro",
    updated_at: "2026-12-09T10:00:00Z",
    viewer: { can_configure: true },
    ...overrides,
  };
}

async function renderPage(params: Record<string, string> = {}) {
  render(await CollectionPage({ searchParams: Promise.resolve(params) }));
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("Cobro y entrega — one field", () => {
  it("configurers see the switch, the edit actions and the Payment orders link", async () => {
    mockCollection.mockResolvedValue([item()]);
    await renderPage();
    expect(screen.getByRole("switch", { name: `${T}.account.switch` })).not.toBeChecked();
    expect(screen.getByRole("button", { name: `${T}.delivery.edit` })).toBeInTheDocument();
    expect(screen.getByText(`${T}.account.sharedEdit`)).toBeInTheDocument();
    expect(screen.getByText("•••• 7891")).toBeInTheDocument();
    expect(screen.queryByText(`${T}.readOnly`)).not.toBeInTheDocument();
  });

  it("warns that without a pickup address the club does not know where to go", async () => {
    mockCollection.mockResolvedValue([item({ pickup_address: null })]);
    await renderPage();
    expect(screen.getByText(`${T}.delivery.noPickupHint`)).toBeInTheDocument();
  });

  it("readers get no controls, the masked CLABE and the read-only line", async () => {
    mockCollection.mockResolvedValue([
      item({
        viewer: { can_configure: false },
        use_own_account: true,
        account: { source: "materials", bank_name: "Banco Norte", account_holder: "Club Orión", clabe: "•••• 4321" },
      }),
    ]);
    await renderPage();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(`${T}.readOnly`)).toBeInTheDocument();
    expect(screen.getByText(`${T}.account.sharedRead`)).toBeInTheDocument();
    expect(screen.getByText("•••• 4321")).toBeInTheDocument();
    expect(screen.queryByText(/012180/)).not.toBeInTheDocument();
  });

  it("says when the Field CLABE is unusable and when no account is registered", async () => {
    mockCollection.mockResolvedValue([
      item({
        account_status: "missing",
        account: null,
        field_account: { clabe_masked: "•••• 12", usable: false, updated_at: "2026-12-09T10:00:00Z" },
      }),
    ]);
    await renderPage();
    expect(screen.getByText(`${T}.account.unusable`)).toBeInTheDocument();
    expect(screen.getByText(`${T}.account.missingEdit`)).toBeInTheDocument();
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.chip.missing`);
  });

  it("the materials account form checks every field before K2", async () => {
    const user = userEvent.setup();
    mockCollection.mockResolvedValue([item()]);
    await renderPage();
    await user.click(screen.getByRole("switch", { name: `${T}.account.switch` }));
    const form = screen.getByRole("form", { name: `${T}.form.label` });
    await user.type(within(form).getByLabelText(`${T}.form.clabe`), "0121 8000");
    await user.click(within(form).getByRole("button", { name: `${T}.form.save` }));
    expect(within(form).getByText(`${T}.form.bankRequired`)).toBeInTheDocument();
    expect(within(form).getByText(`${T}.form.holderRequired`)).toBeInTheDocument();
    expect(within(form).getByText(`${T}.form.clabeLength|{"count":8}`)).toBeInTheDocument();
    expect(within(form).getByLabelText(`${T}.form.bank`)).toHaveFocus();
    expect(mockPatch).not.toHaveBeenCalled();

    await user.type(within(form).getByLabelText(`${T}.form.bank`), "Banco Norte");
    await user.type(within(form).getByLabelText(`${T}.form.holder`), "Mateo Herrera");
    await user.type(within(form).getByLabelText(`${T}.form.clabe`), "0012345678");
    mockPatch.mockResolvedValue({});
    await user.click(within(form).getByRole("button", { name: `${T}.form.save` }));
    await waitFor(() =>
      expect(mockPatch).toHaveBeenCalledWith(3, {
        use_own_account: true,
        bank_name: "Banco Norte",
        account_holder: "Mateo Herrera",
        bank_account_clabe: "012180000012345678",
      }),
    );
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("shows 400 override_account_incomplete next to the form", async () => {
    const user = userEvent.setup();
    mockCollection.mockResolvedValue([item()]);
    mockPatch.mockRejectedValue(new ApiError("x", 400, { code: "override_account_incomplete" }));
    await renderPage();
    await user.click(screen.getByRole("switch", { name: `${T}.account.switch` }));
    const form = screen.getByRole("form", { name: `${T}.form.label` });
    await user.type(within(form).getByLabelText(`${T}.form.bank`), "Banco Norte");
    await user.type(within(form).getByLabelText(`${T}.form.holder`), "Mateo Herrera");
    await user.type(within(form).getByLabelText(`${T}.form.clabe`), "012180000012345678");
    await user.click(within(form).getByRole("button", { name: `${T}.form.save` }));
    expect(await within(form).findByRole("alert")).toHaveTextContent("materials.order.errors.overrideIncomplete");
  });

  it("switching off asks first, then clears the materials account", async () => {
    const user = userEvent.setup();
    mockCollection.mockResolvedValue([
      item({
        use_own_account: true,
        account: { source: "materials", bank_name: "Banco Norte", account_holder: "Club Orión", clabe: "012180000012345678" },
        materials_account: { bank_name: "Banco Norte", account_holder: "Club Orión", clabe: "012180000012345678" },
      }),
    ]);
    mockPatch.mockResolvedValue({});
    await renderPage();
    // Configurers read the full CLABE of the materials account, grouped as the bank prints it.
    expect(screen.getByText("012 180 00001234567 8")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: `${T}.account.switch` }));
    const dialog = await screen.findByRole("alertdialog");
    expect(mockPatch).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: `${T}.off.confirm` }));
    await waitFor(() =>
      expect(mockPatch).toHaveBeenCalledWith(3, {
        use_own_account: false,
        bank_name: null,
        account_holder: null,
        bank_account_clabe: null,
      }),
    );
  });

  it("edits delivery in a modal and validates it", async () => {
    const user = userEvent.setup();
    mockCollection.mockResolvedValue([item()]);
    mockPatch.mockResolvedValue({});
    await renderPage();
    await user.click(screen.getByRole("button", { name: `${T}.delivery.edit` }));
    const dialog = await screen.findByRole("dialog");
    const cost = within(dialog).getByLabelText(`${T}.delivery.shippingCost`);
    expect(cost).toHaveValue("90");
    await user.clear(cost);
    await user.type(cost, "abc");
    await user.click(within(dialog).getByRole("button", { name: `${T}.delivery.save` }));
    expect(within(dialog).getByText(`${T}.delivery.shippingInvalid`)).toBeInTheDocument();
    await user.clear(cost);
    await user.type(cost, "85.50");
    await user.click(within(dialog).getByRole("button", { name: `${T}.delivery.save` }));
    await waitFor(() =>
      expect(mockPatch).toHaveBeenCalledWith(3, {
        envio_centavos_default: 8550,
        pickup_address: "Calle Orión 12, Centro",
      }),
    );
  });
});

describe("Cobro y entrega — P2 follow-ups", () => {
  it("configurers read the Field CLABE in full, grouped; readers keep the masked one", async () => {
    mockCollection.mockResolvedValue([
      item({ field_account: { ...item().field_account!, clabe: "012180001234567891" } }),
    ]);
    await renderPage();
    expect(screen.getByText("012 180 00123456789 1")).toBeInTheDocument();
    expect(screen.queryByText("•••• 7891")).not.toBeInTheDocument();
    cleanup();

    mockCollection.mockResolvedValue([
      item({ viewer: { can_configure: false }, field_account: { ...item().field_account!, clabe: null } }),
    ]);
    await renderPage();
    expect(screen.getByText("•••• 7891")).toBeInTheDocument();
  });

  it("says how many orders in review will copy the account, only when there are some", async () => {
    mockCollection.mockResolvedValue([item({ orders_in_review: 3 })]);
    await renderPage();
    expect(screen.getByText(new RegExp(`${T}\\.account\\.usesWaiting\\|\\{"count":3\\}`))).toBeInTheDocument();
    cleanup();

    mockCollection.mockResolvedValue([item({ orders_in_review: 0 })]);
    await renderPage();
    expect(screen.queryByText(/account\.usesWaiting/)).not.toBeInTheDocument();
  });

  it("the missing-account notice counts the orders waiting for review", async () => {
    mockCollection.mockResolvedValue([
      item({ account_status: "missing", account: null, field_account: null, orders_in_review: 2 }),
    ]);
    await renderPage();
    expect(screen.getByText(`${T}.account.missingEditWaiting`)).toBeInTheDocument();
    cleanup();

    mockCollection.mockResolvedValue([
      item({
        account_status: "missing",
        account: null,
        field_account: null,
        orders_in_review: 1,
        viewer: { can_configure: false },
      }),
    ]);
    await renderPage();
    expect(screen.getByText(`${T}.account.missingReadWaiting|{"count":1}`)).toBeInTheDocument();
  });
});

describe("Cobro y entrega — several fields", () => {
  const MANY = [
    item({ local_field: { local_field_id: 4, name: "Campo Norte" }, account_status: "missing", account: null }),
    item(),
  ];

  it("lists fields without an account first, with the CLABE masked", async () => {
    mockCollection.mockResolvedValue(MANY);
    await renderPage();
    const table = screen.getAllByRole("table")[0]!;
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Campo Norte");
    expect(rows[0]).toHaveTextContent(`${T}.chip.missing`);
    expect(rows[1]).toHaveTextContent("•••• 7891");
    expect(rows[1]).not.toHaveTextContent("012180001234567891");
    expect(within(rows[1]!).getByRole("link", { name: /Campo Orión/ })).toHaveAttribute(
      "href",
      "/dashboard/materials/collection?field=3",
    );
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.finding.without|{"names":"Campo Norte"}`);
  });

  it("`?field=` opens that field with crumbs; out of reach says so", async () => {
    mockCollection.mockResolvedValue(MANY);
    await renderPage({ field: "3" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${T}.titleField|{"field":"Orión"}`);
    expect(screen.getByRole("navigation", { name: "crumbs" })).toHaveTextContent("Campo Orión");
    cleanup();
    await renderPage({ field: "99" });
    expect(screen.getByText(`${T}.outOfReach`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${T}.back` })).toHaveAttribute("href", "/dashboard/materials/collection");
  });
});
