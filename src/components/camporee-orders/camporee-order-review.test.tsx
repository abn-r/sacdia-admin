import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { CamporeeOrder } from "@/lib/types/camporee-orders";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const h = vi.hoisted(() => ({
  permissions: [] as string[],
  list: vi.fn(),
  queue: vi.fn(),
  approve: vi.fn(),
  reject: vi.fn(),
  authorize: vi.fn(),
  deliver: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/lib/api/camporee-orders", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/camporee-orders")>();
  return {
    ...original,
    listCamporeeOrders: (...a: unknown[]) => h.list(...a),
    getCamporeeOrdersReviewQueue: (...a: unknown[]) => h.queue(...a),
    approveCamporeeOrder: (...a: unknown[]) => h.approve(...a),
    rejectCamporeeOrder: (...a: unknown[]) => h.reject(...a),
    authorizeCamporeeOrderWithoutProof: (...a: unknown[]) => h.authorize(...a),
    deliverCamporeeOrderToSection: (...a: unknown[]) => h.deliver(...a),
  };
});

// Fixtures carry no names, so most tests exercise the id-based fallback.

// Gates come from the screen catalog (`campamentos-pedidos-bandeja`).
vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "reviewer-1",
      user_id: "reviewer-1",
      email: "reviewer@example.com",
      roles: ["coordinator"],
      authorization: {
        grants: { global_roles: [{ role_name: "coordinator" }] },
        effective: { permissions: h.permissions },
      },
    },
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: (...a: unknown[]) => h.toastSuccess(...a) },
}));

import { CamporeeOrderReviewTray } from "@/components/camporee-orders/camporee-order-review-tray";

function makeOrder(id: string, status: CamporeeOrder["status"], club: number): CamporeeOrder {
  return {
    camporee_order_id: id,
    local_field_id: 1,
    club_id: club,
    club_section_id: 20,
    local_camporee_id: 3,
    union_camporee_id: null,
    folio: 1,
    folio_reference: `PED-${id}`,
    status,
    currency: "MXN",
    total_centavos: 19900,
    expires_at: "2026-12-27T00:00:00.000Z",
    issued_by_id: "issuer-1",
    approved_by_id: null,
    approved_at: null,
    authorized_without_proof: false,
    authorized_by_id: null,
    authorized_at: null,
    authorization_reason: null,
    delivered_to_section_by_id: null,
    delivered_to_section_at: null,
    bank_name: null,
    bank_account: null,
    bank_clabe: null,
    bank_holder: null,
    cash_instructions: null,
    extra_notes: null,
    created_at: "2026-12-01T10:00:00.000Z",
    modified_at: `2026-12-0${id === "A" ? 2 : 3}T10:00:00.000Z`,
    lines: [
      {
        camporee_order_line_id: `${id}-l1`,
        sequence: 1,
        camporee_member_id: 1,
        beneficiary_user_id: "u1",
        beneficiary_name_snapshot: "Ana Pérez",
        offering_id: "o1",
        product_id: "p1",
        option_id: "s1",
        product_title_snapshot: "Playera",
        option_label_snapshot: "M",
        qty: 1,
        unit_price_centavos: 19900,
        line_total_centavos: 19900,
        delivered_to_member_at: null,
        delivered_to_member_by_id: null,
      },
    ],
    summary: [],
    distribution_status: "NOT_STARTED",
  };
}

const ORDERS = [
  makeOrder("A", "PROOF_SUBMITTED", 11),
  makeOrder("B", "PROOF_SUBMITTED", 12),
  makeOrder("C", "PAID", 13),
  makeOrder("D", "PROOF_REJECTED", 14),
  makeOrder("E", "ISSUED", 15),
  makeOrder("F", "DELIVERED", 16),
];

const ALL = [
  "camporee-orders:review",
  "camporee-orders:authorize-without-proof",
  "camporee-orders:deliver",
];

function renderTray(props: { initialView?: string } = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CamporeeOrderReviewTray {...props} />
    </NextIntlClientProvider>,
  );
}

const sheet = () => screen.findByRole("dialog");

describe("CamporeeOrderReviewTray (queue + sheet)", () => {
  beforeEach(() => {
    h.permissions = ALL;
    h.list.mockReset().mockResolvedValue(ORDERS);
    h.queue.mockReset();
    h.approve.mockReset().mockImplementation(async (id: string) => ({
      ...ORDERS.find((o) => o.camporee_order_id === id)!,
      status: "PAID",
    }));
    h.reject.mockReset().mockImplementation(async (id: string) => ({
      ...ORDERS.find((o) => o.camporee_order_id === id)!,
      status: "PROOF_REJECTED",
    }));
    h.authorize.mockReset().mockImplementation(async (id: string) => ({
      ...ORDERS.find((o) => o.camporee_order_id === id)!,
      status: "PAID",
    }));
    h.deliver.mockReset().mockImplementation(async (id: string) => ({
      ...ORDERS.find((o) => o.camporee_order_id === id)!,
      status: "DELIVERED",
    }));
    h.toastSuccess.mockReset();
  });

  afterEach(() => cleanup());

  it("shows the view chips with counts and filters rows by view", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findByText("Club 11");

    const group = screen.getByRole("group", { name: "Vista" });
    expect(within(group).getByRole("button", { name: /Por revisar\s*2/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: /Por entregar\s*1/ })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: /Cerrados\s*1/ })).toBeInTheDocument();
    expect(screen.queryByText("Club 13")).not.toBeInTheDocument();

    await user.click(within(group).getByRole("button", { name: /Por entregar/ }));
    expect(await screen.findByText("Club 13")).toBeInTheDocument();
    expect(screen.queryByText("Club 11")).not.toBeInTheDocument();
  });

  it("searches by folio", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findByText("Club 11");
    await user.type(screen.getByRole("searchbox", { name: "Buscar pedido" }), "PED-B");
    expect(screen.queryByText("Club 11")).not.toBeInTheDocument();
    expect(screen.getByText("Club 12")).toBeInTheDocument();
  });

  it("approving opens the next order of the view and toasts", async () => {
    const user = userEvent.setup();
    renderTray();
    await user.click(await screen.findByRole("button", { name: /Club 11/ }));

    const first = await sheet();
    expect(within(first).getByText("Al terminar abre el siguiente")).toBeInTheDocument();
    await user.click(within(first).getByRole("button", { name: "Aprobar pago" }));

    await waitFor(() => expect(h.approve).toHaveBeenCalledWith("A"));
    expect(h.toastSuccess).toHaveBeenCalled();
    await waitFor(() => expect(within(screen.getByRole("dialog")).getAllByText("Club 12").length).toBeGreaterThan(0));

    // Last one: the sheet closes.
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Aprobar pago" }));
    await waitFor(() => expect(h.approve).toHaveBeenCalledWith("B"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Revisaste todo")).toBeInTheDocument();
  });

  it("rejecting requires a reason of at least 5 characters", async () => {
    const user = userEvent.setup();
    renderTray();
    await user.click(await screen.findByRole("button", { name: /Club 11/ }));
    await user.click(within(await sheet()).getByRole("button", { name: "Rechazar…" }));

    const dialog = await screen.findByRole("alertdialog");
    const confirm = within(dialog).getByRole("button", { name: "Rechazar" });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "no");
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), " se lee");
    expect(confirm).not.toBeDisabled();
    await user.click(confirm);

    await waitFor(() => expect(h.reject).toHaveBeenCalledWith("A", "no se lee"));
    expect(h.approve).not.toHaveBeenCalled();
  });

  it("offers authorize-without-proof on issued orders only with the capability", async () => {
    const user = userEvent.setup();
    const { unmount } = renderTray({ initialView: "waiting" });
    await user.click(await screen.findByRole("button", { name: /Club 15/ }));
    const withCap = await sheet();
    await user.click(within(withCap).getByRole("button", { name: "Autorizar sin comprobante…" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.type(within(dialog).getByRole("textbox"), "Pago en caja verificado");
    await user.click(within(dialog).getByRole("button", { name: "Autorizar" }));
    await waitFor(() => expect(h.authorize).toHaveBeenCalledWith("E", "Pago en caja verificado"));
    unmount();
    cleanup();

    h.permissions = ["camporee-orders:review"];
    renderTray({ initialView: "waiting" });
    await user.click(await screen.findByRole("button", { name: /Club 15/ }));
    const noCap = await sheet();
    expect(within(noCap).queryByRole("button", { name: /Autorizar/ })).not.toBeInTheDocument();
    expect(within(noCap).getAllByRole("button", { name: "Cerrar" }).length).toBeGreaterThan(1);
  });

  it("delivers paid orders with the deliver capability", async () => {
    const user = userEvent.setup();
    renderTray({ initialView: "deliver" });
    await user.click(await screen.findByRole("button", { name: /Club 13/ }));
    await user.click(within(await sheet()).getByRole("button", { name: "Entregado a la sección" }));
    await waitFor(() => expect(h.deliver).toHaveBeenCalledWith("C"));
  });

  it("closed and rejected orders only offer Cerrar", async () => {
    const user = userEvent.setup();
    h.permissions = ["camporee-orders:review"];
    renderTray({ initialView: "closed" });
    await user.click(await screen.findByRole("button", { name: /Club 16/ }));
    const closed = await sheet();
    expect(within(closed).getAllByRole("button", { name: "Cerrar" }).length).toBeGreaterThan(1);
    expect(within(closed).queryByRole("button", { name: /Aprobar|Autorizar|Entregado/ })).not.toBeInTheDocument();
  });

  it("shows the names and the rejection reason the API returns", async () => {
    const user = userEvent.setup();
    h.permissions = ["camporee-orders:review"];
    h.list.mockResolvedValue([
      {
        ...makeOrder("D", "PROOF_REJECTED", 14),
        club_name: "Club Orión",
        section_name: "Conquistadores",
        camporee_name: "Camporee Local 2026",
        issued_by_name: "Mateo Herrera",
        rejection_reason: "Monto ilegible",
      },
    ]);
    renderTray({ initialView: "rejected" });
    await user.click(await screen.findByRole("button", { name: /Club Orión/ }));
    const panel = await sheet();
    expect(within(panel).getByText("Monto ilegible")).toBeInTheDocument();
    expect(within(panel).getByText(/Camporee Local 2026/)).toBeInTheDocument();
  });

  it("falls back to every view of the review queue without the read permission", async () => {
    h.list.mockRejectedValueOnce(new Error("403"));
    h.queue.mockImplementation((view: string) =>
      Promise.resolve(view === "deliver" ? [makeOrder("C", "PAID", 13)] : []),
    );
    renderTray({ initialView: "deliver" });
    expect(await screen.findByText("Club 13")).toBeInTheDocument();
    expect(h.queue.mock.calls.map((call) => call[0])).toEqual([
      "review",
      "deliver",
      "awaiting_payment",
      "rejected",
      "closed",
    ]);
  });

  it("shows an error state with retry, and the empty copy for other views", async () => {
    const user = userEvent.setup();
    h.list.mockRejectedValueOnce(new Error("boom"));
    h.queue.mockRejectedValueOnce(new Error("boom"));
    renderTray();
    expect(await screen.findByText("No pudimos cargar la bandeja")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reintentar/ }));
    expect(await screen.findByText("Club 11")).toBeInTheDocument();

    h.list.mockResolvedValue([]);
    cleanup();
    renderTray({ initialView: "closed" });
    expect(await screen.findByText("Nada en esta vista")).toBeInTheDocument();
  });
});
