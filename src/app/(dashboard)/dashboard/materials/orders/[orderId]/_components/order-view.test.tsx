import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  approveOrder: vi.fn(),
  approveReceipt: vi.fn(),
  cancelOrder: vi.fn(),
  deliverOrder: vi.fn(),
  getOrderV2: vi.fn(),
  listOrdersV2: vi.fn(),
  listReceiptsV2: vi.fn(),
  patchOrderLine: vi.fn(),
  patchOrderLines: vi.fn(),
  rejectReceipt: vi.fn(),
  markRefundDone: vi.fn(),
}));

vi.mock("next-intl", () => {
  const translator = (ns?: string) => {
    const t = (key: string, values?: Record<string, unknown>) =>
      `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
    t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
    return t;
  };
  return {
    useTranslations: translator,
    useFormatter: () => ({ dateTime: () => "3 dic", number: (n: number) => String(n) }),
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard/materials/orders/x",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/materials", () => api);

import { ApiError } from "@/lib/api/client";
import { daysAgo, line, NOW, order, receipt, summary } from "@/lib/materials/test-fixtures";
import type { OrdenV2 } from "@/lib/types/materials";
import { OrderView } from "./order-view";

const O = "materials.order";
const SUPERVISOR = { can_operate: false, operator_field_name: "Campo Valle Central" };

function renderOrder(o: OrdenV2, receipts = [] as ReturnType<typeof receipt>[]) {
  api.getOrderV2.mockResolvedValue(o);
  api.listReceiptsV2.mockResolvedValue(receipts);
  return render(<OrderView initialOrder={o} initialReceipts={receipts} now={NOW} />);
}

const rail = () => screen.getByRole("complementary", { name: `${O}.rail.label` });
const resolved = [line({ disponibilidad: "disponible" })];

beforeEach(() => {
  vi.clearAllMocks();
  api.listOrdersV2.mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 3 });
});
afterEach(() => cleanup());

describe("OrderView — en revisión", () => {
  it("operators resolve lines and approve", async () => {
    renderOrder(order({ lines: resolved }));
    expect(within(rail()).getByText(`${O}.next.readyOperate`)).toBeInTheDocument();
    expect(within(rail()).getByRole("button", { name: `${O}.actions.approve` })).toBeInTheDocument();
    expect(within(rail()).getByRole("button", { name: `${O}.actions.cancel` })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: /lines\.availabilityOf/ })).toBeInTheDocument();
  });

  it("supervisors get no controls and «Lo atiende el {campo}.»", () => {
    renderOrder(order({ lines: resolved, viewer: SUPERVISOR }));
    expect(within(rail()).queryByRole("button", { name: `${O}.actions.approve` })).toBeNull();
    expect(within(rail()).queryByRole("button", { name: `${O}.actions.cancel` })).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: /lines\.availabilityOf/ })).toBeNull();
    expect(within(rail()).getByText(`${O}.supervise.operates|{"field":"Campo Valle Central"}`)).toBeInTheDocument();
    expect(within(rail()).getByText(`${O}.next.readySupervise`)).toBeInTheDocument();
  });

  it("D9: without a collection account approve is unavailable, with the reason and a link", () => {
    renderOrder(order({ lines: resolved, collection_preview: { account: null, pickup_address: null } }));
    expect(within(rail()).getByRole("button", { name: `${O}.actions.approve` })).toBeDisabled();
    expect(within(rail()).getByText(/blocked\.noAccount\|/)).toBeInTheDocument();
    expect(within(rail()).getByRole("link", { name: `${O}.blocked.noAccountLink` })).toHaveAttribute(
      "href",
      "/dashboard/materials/collection?field=3",
    );
  });

  it("unresolved lines block approval with the count", () => {
    renderOrder(order());
    expect(within(rail()).getByRole("button", { name: `${O}.actions.approve` })).toBeDisabled();
    expect(within(rail()).getByText(`${O}.blocked.unresolved|{"count":1}`)).toBeInTheDocument();
  });

  it("choosing an availability saves the line and reads the order again", async () => {
    api.patchOrderLine.mockResolvedValue({});
    renderOrder(order());
    await userEvent.click(screen.getByRole("radio", { name: `${O}.lines.avail.disponible` }));
    await waitFor(() =>
      expect(api.patchOrderLine).toHaveBeenCalledWith(order().id, "line-1", { disponibilidad: "disponible" }),
    );
    await waitFor(() => expect(api.getOrderV2).toHaveBeenCalledWith(order().id));
  });

  it("«Marcar N disponibles» marks only the pending lines that fit", async () => {
    api.patchOrderLines.mockResolvedValue({});
    renderOrder(order({ lines: [line(), line({ id: "line-2", qty: 20, stock_today: 10 })] }));
    await userEvent.click(screen.getByRole("button", { name: `${O}.lines.markFit|{"count":1}` }));
    await waitFor(() =>
      expect(api.patchOrderLines).toHaveBeenCalledWith(order().id, [{ line_id: "line-1", disponibilidad: "disponible" }]),
    );
  });

  it("409 insufficient_stock stays inside the approve dialog", async () => {
    api.approveOrder.mockRejectedValue(
      new ApiError("x", 409, {
        details: { code: "insufficient_stock", details: [{ product_id: "prod-panoleta", required: 4, available: 1 }] },
      }),
    );
    renderOrder(order({ lines: resolved }));
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.actions.approve` }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: `${O}.approve.confirm` }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      `${O}.errors.insufficientStock|{"product":"Pañoleta de Conquistadores","available":1,"required":4}`,
    );
  });

  it("after approving, the rail offers the next order of the step", async () => {
    api.approveOrder.mockResolvedValue({});
    api.listOrdersV2.mockResolvedValue({
      data: [summary(), summary({ id: "c3d4e5f6-0000-4000-8000-000000000003", folio_referencia: "SOL20260013", club: { club_id: 9, name: "Club Vega" } })],
      total: 2,
      page: 1,
      pageSize: 3,
    });
    renderOrder(order({ lines: resolved }));
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.actions.approve` }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: `${O}.approve.confirm` }));
    const next = await within(rail()).findByRole("link", { name: /actions\.next/ });
    expect(next).toHaveAttribute("href", "/dashboard/materials/orders/c3d4e5f6-0000-4000-8000-000000000003");
    expect(api.listOrdersV2).toHaveBeenCalledWith({ queue: "todo", step: "review", page: 1, pageSize: 3 });
    expect(api.getOrderV2).toHaveBeenCalled();
  });
});

describe("OrderView — comprobante (D7)", () => {
  const paidLater = order({ estado: "aprobada", stage: "receipt", lines: resolved, approved_at: daysAgo(2), bank_account_clabe: "021180065432109876", bank_name: "Banco Norte", account_holder: "Campo Valle Central A.C." });

  it("«Cuadra» when the declared amount equals the total; approve stays available", () => {
    renderOrder(paidLater, [receipt()]);
    expect(within(rail()).getByText(`${O}.chips.matches`)).toBeInTheDocument();
    expect(within(rail()).getByRole("button", { name: `${O}.actions.approvePayment` })).toBeEnabled();
  });

  it("«No cuadra» never blocks approving the payment", async () => {
    api.approveReceipt.mockResolvedValue({});
    renderOrder(paidLater, [receipt({ monto_centavos: 40_000 })]);
    expect(within(rail()).getByText(`${O}.chips.mismatch`)).toBeInTheDocument();
    const approve = within(rail()).getByRole("button", { name: `${O}.actions.approvePayment` });
    expect(approve).toBeEnabled();
    await userEvent.click(approve);
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/approvePayment\.mismatch/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: `${O}.approvePayment.confirm` }));
    await waitFor(() => expect(api.approveReceipt).toHaveBeenCalledWith(paidLater.id, "rec-1"));
  });

  it("rejecting asks a reason of at least 5 characters", async () => {
    api.rejectReceipt.mockResolvedValue({});
    renderOrder(paidLater, [receipt()]);
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.actions.reject` }));
    const box = within(rail()).getByRole("textbox", { name: `${O}.reject.label` });
    await userEvent.type(box, "foto");
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.reject.confirm` }));
    expect(api.rejectReceipt).not.toHaveBeenCalled();
    expect(within(rail()).getByText(`${O}.reject.tooShort`)).toBeInTheDocument();
    await userEvent.type(box, " borrosa");
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.reject.confirm` }));
    await waitFor(() => expect(api.rejectReceipt).toHaveBeenCalledWith(paidLater.id, "rec-1", "foto borrosa"));
  });

  it("supervisors see the comparison but no buttons", () => {
    renderOrder({ ...paidLater, viewer: SUPERVISOR }, [receipt({ monto_centavos: 40_000 })]);
    expect(within(rail()).getByText(`${O}.chips.mismatch`)).toBeInTheDocument();
    expect(within(rail()).queryByRole("button", { name: `${O}.actions.approvePayment` })).toBeNull();
    expect(within(rail()).queryByRole("button", { name: `${O}.actions.reject` })).toBeNull();
  });
});

describe("OrderView — other states", () => {
  it("waiting for the club: nothing to do, only cancel", () => {
    renderOrder(order({ estado: "aprobada", stage: "waiting_club", lines: resolved }));
    expect(within(rail()).getByText(/actions\.waitingClub/)).toBeInTheDocument();
    expect(within(rail()).getByRole("button", { name: `${O}.actions.cancel` })).toBeInTheDocument();
  });

  it("paid: operators deliver; supervisors read who handles it", () => {
    renderOrder(order({ estado: "pagada", stage: "deliver", lines: resolved }));
    expect(within(rail()).getByRole("button", { name: `${O}.actions.deliver` })).toBeInTheDocument();
    cleanup();
    renderOrder(order({ estado: "pagada", stage: "deliver", lines: resolved, viewer: SUPERVISOR }));
    expect(within(rail()).queryByRole("button", { name: `${O}.actions.deliver` })).toBeNull();
    expect(within(rail()).getByText(/supervise\.operates/)).toBeInTheDocument();
  });

  it("cancelling asks a reason of at least 10 characters and says what it does", async () => {
    api.cancelOrder.mockResolvedValue({});
    renderOrder(order({ estado: "pagada", stage: "deliver", lines: resolved }));
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.actions.cancel` }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(`${O}.cancel.refund`)).toBeInTheDocument();
    expect(within(dialog).queryByText(/avisa/)).toBeNull();
    await userEvent.type(within(dialog).getByRole("textbox"), "corto");
    await userEvent.click(within(dialog).getByRole("button", { name: `${O}.cancel.confirm` }));
    expect(api.cancelOrder).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByRole("textbox"), " de piezas");
    await userEvent.click(within(dialog).getByRole("button", { name: `${O}.cancel.confirm` }));
    await waitFor(() => expect(api.cancelOrder).toHaveBeenCalledWith(order().id, "corto de piezas"));
  });

  it("refund pending: operators mark it done; the order is read again", async () => {
    const cancelled = order({
      estado: "cancelada",
      stage: "closed",
      lines: resolved,
      refund_pending: true,
      cancelled_at: daysAgo(3),
      cancel_reason: "El club pidió otra talla",
    });
    api.markRefundDone.mockResolvedValue({});
    renderOrder(cancelled);
    expect(screen.getAllByText(`${O}.chips.refundPending`).length).toBeGreaterThan(0);
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.actions.refund` }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "materials.orders.refund.confirm" }));
    await waitFor(() => expect(api.markRefundDone).toHaveBeenCalledWith(cancelled.id));
    await waitFor(() => expect(api.getOrderV2).toHaveBeenCalledWith(cancelled.id));
    expect(await within(rail()).findByRole("link", { name: `${O}.actions.backRefunds` })).toHaveAttribute(
      "href",
      "/dashboard/materials/orders?tab=refunds",
    );
  });

  it("refund pending for a supervisor: who does it, no button", () => {
    renderOrder(order({ estado: "cancelada", stage: "closed", lines: resolved, refund_pending: true, viewer: SUPERVISOR }));
    expect(within(rail()).queryByRole("button", { name: `${O}.actions.refund` })).toBeNull();
    expect(within(rail()).getByText(/supervise\.refund/)).toBeInTheDocument();
  });

  it("the states sheet lists only the states the order reached", async () => {
    renderOrder(order({ estado: "aprobada", stage: "waiting_club", lines: resolved, approved_at: daysAgo(1) }));
    await userEvent.click(within(rail()).getByRole("button", { name: `${O}.rail.viewStates` }));
    const list = await screen.findByRole("list", { name: `${O}.statesSheet.label` });
    const items = within(list).getAllByRole("listitem").map((li) => li.textContent ?? "");
    expect(items).toHaveLength(2);
    expect(items[0]).toContain(`${O}.statesSheet.created`);
    expect(items[1]).toContain(`${O}.statesSheet.approved`);
  });
});
