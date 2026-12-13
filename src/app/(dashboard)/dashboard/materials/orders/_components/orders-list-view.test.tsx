import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockReplace = vi.fn();
const mockRefresh = vi.fn();
const mockRefundDone = vi.fn();
let mockSearch = "";

vi.mock("next-intl", () => {
  const translator = (ns?: string) => {
    const t = (key: string, values?: Record<string, unknown>) =>
      `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
    t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
    return t;
  };
  return {
    useTranslations: translator,
    useFormatter: () => ({ dateTime: () => "3 dic", number: (n: number) => String(n), list: (l: string[]) => l.join(", ") }),
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, refresh: mockRefresh, push: vi.fn() }),
  usePathname: () => "/dashboard/materials/orders",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span data-testid="logo">{alt}</span>,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/materials", () => ({
  markRefundDone: (...args: unknown[]) => mockRefundDone(...args),
}));

import { parseOrdersListParams } from "@/lib/materials/order-state";
import { counts, daysAgo, NOW, summary } from "@/lib/materials/test-fixtures";
import { OrdersListView, type OrdersListViewProps } from "./orders-list-view";

const T = "materials.orders";

function renderList(overrides: Partial<OrdersListViewProps> = {}, params: Record<string, string> = {}) {
  const c = counts();
  return render(
    <OrdersListView
      state={parseOrdersListParams(params)}
      mode="operate"
      multiField={false}
      fields={c.viewer.fields}
      todoCounts={c.todo}
      rows={[
        summary({ step_since: daysAgo(9) }),
        summary({
          id: "b2c3d4e5-0000-4000-8000-000000000002",
          folio_referencia: "SOL20260012",
          stage: "receipt",
          unresolved_lines: 0,
          receipts: { pending: 1, rejected: 1 },
        }),
      ]}
      total={2}
      loadFailure={null}
      clubs={[{ club_id: 7, name: "Club Orión" }]}
      readOnlyNote={null}
      tabNote={null}
      now={NOW}
      {...overrides}
    />,
  );
}

function desktopTable() {
  return screen.getAllByRole("table")[0]!;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSearch = "";
});
afterEach(() => cleanup());

describe("OrdersListView — Te toca", () => {
  it("operators get «Qué toca», the step action and the late chip", () => {
    renderList();
    const table = desktopTable();
    expect(within(table).getByText(`${T}.columns.todoOperate`)).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: `${T}.actions.review` })).toHaveAttribute(
      "href",
      "/dashboard/materials/orders/0b6f8a52-3c1d-4e7a-9f20-6d1e2a4b8c90",
    );
    expect(within(table).getByRole("link", { name: `${T}.actions.receipt` })).toBeInTheDocument();
    expect(within(table).getByText(`materials.order.chips.late|{"days":9}`)).toBeInTheDocument();
    expect(within(table).getByText(`${T}.row.unresolved|{"count":1,"total":3}`)).toBeInTheDocument();
    expect(within(table).getByText(`${T}.row.receiptNth|{"count":2}`)).toBeInTheDocument();
    expect(within(table).queryByRole("link", { name: `${T}.actions.view` })).toBeNull();
  });

  it("supervisors get «Qué falta», «Ver» and the read-only line; no operator action", () => {
    renderList({ mode: "supervise", readOnlyNote: <p>solo-lectura</p> });
    const table = desktopTable();
    expect(within(table).getByText(`${T}.columns.todoSupervise`)).toBeInTheDocument();
    expect(within(table).getAllByRole("link", { name: `${T}.actions.view` })).toHaveLength(2);
    expect(within(table).queryByRole("link", { name: `${T}.actions.review` })).toBeNull();
    expect(within(table).queryByRole("link", { name: `${T}.actions.receipt` })).toBeNull();
    expect(screen.getByText("solo-lectura")).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: `${T}.steps.labelSupervise` })).toBeInTheDocument();
  });

  it("the step switch writes ?step= and resets the page", async () => {
    mockSearch = "page=3";
    renderList();
    await userEvent.click(screen.getByRole("radio", { name: `${T}.steps.operate.deliver 1` }));
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/materials/orders?step=deliver", { scroll: false });
  });

  it("the field column appears only with more than one field", () => {
    renderList();
    expect(within(desktopTable()).queryByText(`${T}.columns.field`)).toBeNull();
    cleanup();
    renderList({ multiField: true });
    expect(within(desktopTable()).getByText(`${T}.columns.field`)).toBeInTheDocument();
  });

  it("empty queue and filtered list say different things", async () => {
    renderList({ rows: [], total: 0 });
    expect(screen.getAllByText(`${T}.empty.noneOperate`).length).toBeGreaterThan(0);
    cleanup();
    renderList({ rows: [], total: 0 }, { q: "Vega" });
    expect(screen.getAllByText(`${T}.empty.filtered`).length).toBeGreaterThan(0);
    await userEvent.click(screen.getAllByRole("button", { name: `${T}.empty.clearFilters` })[0]!);
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/materials/orders", { scroll: false });
  });

  it("a failed list shows the error inside the block with «Reintentar»", () => {
    renderList({ rows: [], total: 0, loadFailure: { kind: "error" } });
    expect(screen.getAllByText(`${T}.finding.error`).length).toBeGreaterThan(0);
    expect(screen.queryByText(`${T}.empty.noneOperate`)).toBeNull();
  });
});

describe("OrdersListView — Devoluciones pendientes", () => {
  const refundRow = summary({
    estado: "cancelada",
    stage: "closed",
    refund_pending: true,
    paid_centavos: 48_000,
    cancelled_at: daysAgo(4),
    cancel_reason: "El club pidió otra talla",
  });

  it("operators mark the refund done after confirming", async () => {
    mockRefundDone.mockResolvedValue({});
    renderList({ rows: [refundRow], total: 1 }, { tab: "refunds" });
    await userEvent.click(within(desktopTable()).getByRole("button", { name: /actions\.refundAria/ }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/orders\.refund\.title/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: `${T}.refund.confirm` }));
    await waitFor(() => expect(mockRefundDone).toHaveBeenCalledWith(refundRow.id));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("a refused refund keeps the dialog open with the reason", async () => {
    const { ApiError } = await import("@/lib/api/client");
    mockRefundDone.mockRejectedValue(new ApiError("x", 422, { code: "MATERIALS_REFUND_NOT_PENDING" }));
    renderList({ rows: [refundRow], total: 1 }, { tab: "refunds" });
    await userEvent.click(within(desktopTable()).getByRole("button", { name: /actions\.refundAria/ }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: `${T}.refund.confirm` }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("materials.order.errors.refundNotPending");
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("supervisors see the refund without the button", () => {
    renderList({ rows: [refundRow], total: 1, mode: "supervise" }, { tab: "refunds" });
    expect(screen.queryByRole("button", { name: /actions\.refundAria/ })).toBeNull();
    expect(within(desktopTable()).getByRole("link", { name: `${T}.actions.view` })).toBeInTheDocument();
  });
});

describe("OrdersListView — signals of P1 follow-ups", () => {
  it("a review row short of stock says «Faltan existencias» in warning", () => {
    renderList({ rows: [summary({ unresolved_lines: 0, shortage: true })], total: 1 });
    const line = within(desktopTable()).getByText(`${T}.row.shortage`);
    expect(line).toHaveAttribute("data-detail-warn", "true");
    expect(line.className).toContain("text-warning-foreground");
  });

  it("a receipt that does not match the total appends « · no cuadra» in warning", () => {
    renderList({
      rows: [
        summary({
          stage: "receipt",
          unresolved_lines: 0,
          receipts: { pending: 1, rejected: 0, mismatch: true },
        }),
      ],
      total: 1,
    });
    const line = within(desktopTable()).getByText(`${T}.row.receiptNew${T}.row.mismatch`);
    expect(line).toHaveAttribute("data-detail-warn", "true");
  });

  it("a matching receipt and a ready order stay muted", () => {
    renderList({
      rows: [
        summary({ unresolved_lines: 0 }),
        summary({
          id: "b2c3d4e5-0000-4000-8000-000000000003",
          stage: "receipt",
          unresolved_lines: 0,
          receipts: { pending: 1, rejected: 0, mismatch: false },
        }),
      ],
      total: 2,
    });
    const table = desktopTable();
    expect(within(table).getByText(`${T}.row.ready`)).not.toHaveAttribute("data-detail-warn");
    expect(within(table).getByText(`${T}.row.receiptNew`)).not.toHaveAttribute("data-detail-warn");
  });

  it("«Esperan al club» shows whether the order carries the payment details", () => {
    renderList(
      {
        rows: [
          summary({ stage: "waiting_club", has_payment_data: true }),
          summary({ id: "b2c3d4e5-0000-4000-8000-000000000004", stage: "waiting_club", has_payment_data: false }),
        ],
        total: 2,
      },
      { tab: "waiting" },
    );
    const table = desktopTable();
    expect(within(table).getByText(`${T}.columns.paymentData`)).toBeInTheDocument();
    expect(within(table).getByText(`${T}.row.paymentInOrder`)).toBeInTheDocument();
    expect(within(table).getByText(`${T}.row.paymentMissing`).closest("[data-payment-data]")).toHaveAttribute(
      "data-payment-data",
      "missing",
    );
  });
});
