import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockReplace = vi.fn();
const mockRefresh = vi.fn();
const mockAdjust = vi.fn();
const mockToastSuccess = vi.fn();

vi.mock("next-intl", () => {
  const translator = (ns?: string) => {
    const t = (key: string, values?: Record<string, unknown>) =>
      `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
    t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
    return t;
  };
  return {
    useTranslations: translator,
    useFormatter: () => ({ dateTime: () => "3 dic", list: (l: string[]) => l.join(", ") }),
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, refresh: mockRefresh, push: vi.fn() }),
  usePathname: () => "/dashboard/materials/catalog",
  useSearchParams: () => new URLSearchParams("field=3"),
}));
vi.mock("sonner", () => ({ toast: { success: (...a: unknown[]) => mockToastSuccess(...a), error: vi.fn() } }));
vi.mock("@/lib/api/materials", () => ({
  adjustStock: (...args: unknown[]) => mockAdjust(...args),
  deleteProduct: vi.fn(),
  updateProduct: vi.fn(),
}));

import { ApiError } from "@/lib/api/client";
import { parseCatalogParams } from "@/lib/materials/catalog-state";
import type { MaterialInventoryProduct } from "@/lib/types/materials";
import { CatalogView } from "./catalog-view";

const T = "materials.catalog";
const CAT_A = "11111111-1111-4111-8111-111111111111";
const CAT_B = "22222222-2222-4222-8222-222222222222";

function product(overrides: Partial<MaterialInventoryProduct> = {}): MaterialInventoryProduct {
  return {
    id: "p-1",
    local_field_id: 3,
    sku: "PAN-001",
    title: "Pañoleta Orión",
    description: null,
    cat: { id: CAT_A, slug: "uniformes", label: "Uniformes" },
    programa: { id: 2, label: "Conquistadores" },
    price_centavos: 12000,
    stock: 4,
    active: true,
    stock_state: "pocas",
    local_field: { local_field_id: 3, name: "Campo Orión" },
    variant_count: 0,
    variants: null,
    ...overrides,
  };
}

const ROWS = [
  product(),
  product({
    id: "p-2",
    sku: "CAM-010",
    title: "Camisa Orión",
    stock: 9,
    variant_count: 2,
    variants: {
      type: "talla",
      options: [
        { id: "opt-m", label: "M", stock: 0 },
        { id: "opt-g", label: "G", stock: 9 },
      ],
    },
  }),
  product({ id: "p-3", sku: "INS-001", title: "Insignia Orión", stock: 30, cat: { id: CAT_B, slug: "insignias", label: "Insignias" } }),
];

function renderView(canOperate: boolean) {
  return render(
    <CatalogView
      state={parseCatalogParams({ field: "3" })}
      rows={ROWS}
      total={3}
      byCategory={[
        { id: CAT_A, label: "Uniformes", slug: "uniformes", sort_order: 1, products: 2, agotados: 0, pocas: 1 },
        { id: CAT_B, label: "Insignias", slug: "insignias", sort_order: 2, products: 1, agotados: 0, pocas: 0 },
      ]}
      counts={{ total: 3, agotados: 0, pocas: 1 }}
      canOperate={canOperate}
      showField={false}
      fields={[]}
      loadFailure={null}
    />,
  );
}

const table = () => screen.getAllByRole("table")[0]!;

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("CatalogView — grouping", () => {
  it("groups rows by category with the counts of the API", () => {
    renderView(true);
    const groups = within(table()).getAllByRole("rowheader");
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveTextContent("Uniformes");
    expect(groups[0]).toHaveTextContent(`${T}.group.products|{"count":2}`);
    expect(groups[0]).toHaveTextContent(`${T}.group.pocas|{"count":1}`);
    expect(groups[1]).toHaveTextContent("Insignias");
  });

  it("collapses a group and keeps focus on its button", async () => {
    const user = userEvent.setup();
    renderView(true);
    const toggle = within(table()).getByRole("button", { name: /Insignias/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    expect(within(table()).queryByText("Insignia Orión")).not.toBeInTheDocument();
  });

  it("shows one sub-row per option and the footer rule", () => {
    renderView(true);
    expect(within(table()).getByText(`${T}.row.option|{"type":"talla","label":"M"}`)).toBeInTheDocument();
    expect(screen.getByText(`${T}.footer.tap|{"max":5}`)).toBeInTheDocument();
  });
});

describe("CatalogView — operate vs read-only", () => {
  it("operators get the stock buttons and the row menu", () => {
    renderView(true);
    const t = table();
    expect(within(t).getByRole("button", { name: /stock\.trigger\|.*Pañoleta Orión/ })).toBeInTheDocument();
    // One button per option, none for the variant total.
    expect(within(t).getAllByRole("button", { name: /stock\.triggerOption/ })).toHaveLength(2);
    expect(within(t).getByRole("button", { name: `${T}.row.menu|{"title":"Pañoleta Orión"}` })).toBeInTheDocument();
  });

  it("readers see plain numbers: no stock button, no menu", () => {
    renderView(false);
    const t = table();
    expect(within(t).queryByRole("button", { name: /stock\.trigger/ })).not.toBeInTheDocument();
    expect(within(t).queryByRole("button", { name: /row\.menu/ })).not.toBeInTheDocument();
    expect(within(t).getByText("30")).toBeInTheDocument();
    expect(screen.getByText(`${T}.footer.low|{"max":5}`)).toBeInTheDocument();
  });
});

describe("Stock popover", () => {
  async function openFor(name: RegExp) {
    const user = userEvent.setup();
    renderView(true);
    const trigger = within(table()).getByRole("button", { name });
    await user.click(trigger);
    return { user, trigger, input: await screen.findByLabelText(`${T}.stock.qty`) };
  }

  it("previews Sumar / Restar / Fijar and refuses a negative result", async () => {
    const { user, input } = await openFor(/stock\.trigger\|.*Pañoleta Orión/);
    await user.type(input, "3");
    expect(screen.getByText(`${T}.stock.result`).parentElement).toHaveTextContent("7");
    await user.click(screen.getByRole("radio", { name: `${T}.stock.subtract` }));
    expect(screen.getByText(`${T}.stock.result`).parentElement).toHaveTextContent("1");
    await user.clear(input);
    await user.type(input, "9");
    expect(screen.getByText(`${T}.stock.negative`)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: `${T}.stock.set` }));
    expect(screen.getByText(`${T}.stock.result`).parentElement).toHaveTextContent("9");
    await user.clear(input);
    await user.type(input, "1.5");
    expect(screen.getByText(`${T}.stock.integer`)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `${T}.stock.save` }));
    expect(mockAdjust).not.toHaveBeenCalled();
  });

  it("saves through C6 and returns focus to the figure", async () => {
    mockAdjust.mockResolvedValue({});
    const { user, input, trigger } = await openFor(/stock\.trigger\|.*Pañoleta Orión/);
    await user.type(input, "6");
    await user.click(screen.getByRole("button", { name: `${T}.stock.save` }));
    await waitFor(() => expect(mockAdjust).toHaveBeenCalledWith("p-1", { mode: "add", qty: 6 }));
    expect(mockToastSuccess).toHaveBeenCalledWith(`${T}.stock.saved|{"title":"Pañoleta Orión","from":4,"to":10}`);
    expect(mockRefresh).toHaveBeenCalled();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("adjusts one option at a time (variant_option_id)", async () => {
    mockAdjust.mockResolvedValue({});
    const { user, input } = await openFor(/triggerOption\|.*"option":"M"/);
    await user.type(input, "2");
    await user.click(screen.getByRole("button", { name: `${T}.stock.save` }));
    await waitFor(() =>
      expect(mockAdjust).toHaveBeenCalledWith("p-2", { mode: "add", qty: 2, variant_option_id: "opt-m" }),
    );
  });

  it("shows the API refusals next to the field (422 negative, 422 variant required)", async () => {
    mockAdjust.mockRejectedValueOnce(
      new ApiError("x", 422, { code: "MATERIALS_STOCK_NEGATIVE" }),
    );
    const { user, input } = await openFor(/stock\.trigger\|.*Pañoleta Orión/);
    await user.click(screen.getByRole("radio", { name: `${T}.stock.subtract` }));
    await user.type(input, "2");
    await user.click(screen.getByRole("button", { name: `${T}.stock.save` }));
    expect(await screen.findByRole("alert")).toHaveTextContent("materials.order.errors.stockNegative");

    mockAdjust.mockRejectedValueOnce(new ApiError("x", 422, { code: "MATERIALS_VARIANT_REQUIRED" }));
    await user.click(screen.getByRole("button", { name: `${T}.stock.save` }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("materials.order.errors.variantRequired"),
    );
  });

  it("Esc closes without saving and focus returns to the figure", async () => {
    const { user, input, trigger } = await openFor(/stock\.trigger\|.*Pañoleta Orión/);
    await user.type(input, "5");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByLabelText(`${T}.stock.qty`)).not.toBeInTheDocument());
    expect(mockAdjust).not.toHaveBeenCalled();
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe("Product sheet", () => {
  it("readers get the read-only line and no edit action", async () => {
    const user = userEvent.setup();
    renderView(false);
    await user.click(within(table()).getByRole("button", { name: "Camisa Orión" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(`${T}.sheet.readOnly`)).toBeInTheDocument();
    expect(within(dialog).queryByRole("link", { name: /sheet\.edit/ })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /stock\.trigger/ })).not.toBeInTheDocument();
  });

  it("operators adjust per option from the sheet and can edit", async () => {
    const user = userEvent.setup();
    renderView(true);
    await user.click(within(table()).getByRole("button", { name: "Camisa Orión" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getAllByRole("button", { name: /stock\.triggerOption/ })).toHaveLength(2);
    expect(within(dialog).getByRole("link", { name: `${T}.sheet.edit` })).toHaveAttribute(
      "href",
      "/dashboard/materials/catalog/p-2/edit",
    );
  });
});
