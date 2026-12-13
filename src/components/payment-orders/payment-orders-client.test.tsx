import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import type {
  PaymentOrder,
  PaymentOrderQueueItem,
  PaymentOrderQueueParams,
  PaymentOrderQueueResult,
} from "@/lib/api/field-payment-orders";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

let mockTab: string | null = null;
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mockTab ? `tab=${mockTab}` : ""),
  usePathname: () => "/dashboard/payment-orders",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));

const mockQueue = vi.fn();
const mockGet = vi.fn();
const mockApprove = vi.fn();
const mockReject = vi.fn();
const mockProof = vi.fn();
const mockConfig = vi.fn();
let mockUserId = "reviewer-1";

vi.mock("@/lib/api/field-payment-orders", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/field-payment-orders")>();
  return {
    ...original,
    getPaymentOrdersQueue: (...a: unknown[]) => mockQueue(...a),
    getPaymentOrder: (...a: unknown[]) => mockGet(...a),
    approvePaymentOrder: (...a: unknown[]) => mockApprove(...a),
    rejectPaymentOrder: (...a: unknown[]) => mockReject(...a),
    getPaymentOrderProofDownload: (...a: unknown[]) => mockProof(...a),
    getPaymentOrderConfig: (...a: unknown[]) => mockConfig(...a),
  };
});
vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: { id: mockUserId, user_id: mockUserId } }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { PaymentOrdersClient } from "@/components/payment-orders/payment-orders-client";

const DAY = 86_400_000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString();

function makeItem(
  id: string,
  status: PaymentOrderQueueItem["status"],
  extra: Partial<PaymentOrderQueueItem> = {},
): PaymentOrderQueueItem {
  return {
    field_payment_order_id: id,
    folio_reference: `ORD-${id}`,
    purpose: "INSURANCE",
    status,
    club: { club_id: 10, name: `Club Orión ${id}` },
    section: { club_section_id: 20, club_type_name: "Conquistadores" },
    local_field: { local_field_id: 1, name: "Asociación Sierra Norte" },
    origin: { kind: "insurance_cycle", id: 5, name: "Seguro anual 2026-2027" },
    beneficiary_count: 6,
    total_centavos: 90000,
    currency: "MXN",
    created_at: daysFromNow(-20),
    expires_at: daysFromNow(10),
    proof_submitted_at: status === "PROOF_SUBMITTED" ? daysFromNow(-3) : null,
    last_rejection: null,
    rejected_expires_at: null,
    waiting_since: daysFromNow(-3),
    waiting_days: 3,
    viewer_can_approve: true,
    ...extra,
  };
}

const REVIEW = makeItem("rev", "PROOF_SUBMITTED", { waiting_days: 3 });
const REVIEW_OLD = makeItem("old", "PROOF_SUBMITTED", { waiting_days: 9 });
const REVIEW_NEXT = makeItem("next", "PROOF_SUBMITTED", { waiting_days: 1 });
const WAITING = makeItem("wait", "ISSUED");
const REJECTED = makeItem("rej", "PROOF_REJECTED", {
  purpose: "CAMPOREE",
  origin: { kind: "local_camporee", id: 4, name: "Camporee de Campo «Raíces» 2027" },
  last_rejection: {
    rejected_at: daysFromNow(-13),
    reason: "La foto no deja leer la referencia",
  },
  rejected_expires_at: daysFromNow(1.5),
  waiting_days: 13,
});

const REVIEWER_VIEWER = {
  access: "review",
  can_review: true,
  scope: { level: "local_field", id: 1 },
} as const;
const READER_VIEWER = {
  access: "read",
  can_review: false,
  scope: { level: "union", id: 2 },
} as const;

let viewer: PaymentOrderQueueResult["viewer"] = REVIEWER_VIEWER;
let rows: Record<string, PaymentOrderQueueItem[]> = {};
let clubsList: PaymentOrderQueueResult["clubs"] = [];
const CLUBS = [
  { club_id: 10, name: "Club Orión" },
  { club_id: 11, name: "Club Altair" },
];
const COUNTS = { to_review: 4, awaiting_payment: 3, rejected: 2, all: 20 };

function serveQueue(params: PaymentOrderQueueParams = {}) {
  const tab = params.tab ?? "to_review";
  const items = rows[tab] ?? [];
  const total = tab === "to_review" ? COUNTS.to_review : items.length;
  return Promise.resolve({
    viewer,
    counts: COUNTS,
          clubs: clubsList,
    items,
    meta: {
      page: params.page ?? 1,
      limit: params.limit ?? 20,
      total,
      totalPages: Math.max(1, Math.ceil(total / (params.limit ?? 20))),
    },
  } satisfies PaymentOrderQueueResult);
}

function makeDetail(
  id: string,
  extra: Partial<PaymentOrder> = {},
): PaymentOrder {
  return {
    field_payment_order_id: id,
    purpose: "INSURANCE",
    local_field_id: 1,
    club_id: 10,
    club_section_id: 20,
    folio: 1,
    folio_reference: `ORD-${id}`,
    insurance_cycle_config_id: 5,
    local_camporee_id: null,
    union_camporee_id: null,
    currency: "MXN",
    unit_cost_centavos: 15000,
    total_centavos: 90000,
    status: "PROOF_SUBMITTED",
    expires_at: daysFromNow(10),
    issued_by_id: "issuer-1",
    approved_by_id: null,
    cancelled_by_id: null,
    created_at: daysFromNow(-20),
    club_name: "Club Orión",
    section_name: "Conquistadores",
    local_field_name: "Asociación Sierra Norte",
    proof_submitted_at: daysFromNow(-3),
    viewer: { can_review: true, can_approve: true },
    lines: [
      {
        field_payment_order_line_id: `${id}-l1`,
        sequence: 1,
        beneficiary_user_id: "u1",
        beneficiary_name: "Mateo Herrera",
        unit_cost_centavos: 15000,
        purpose: "INSURANCE",
        purpose_ref_id: 5,
        insurance_assignment_id: null,
        camporee_member_id: null,
      },
    ],
    proofs: [
      {
        field_payment_order_proof_id: `${id}-p`,
        file_name: "transferencia.jpg",
        mime_type: "image/jpeg",
        status: "SUBMITTED",
        reject_reason: null,
        uploaded_by_id: "club-director",
        reviewed_by_id: null,
        created_at: daysFromNow(-3),
      },
    ],
    ...extra,
  };
}

function renderClient(
  tabs = { orders: true },
  initialOrderId: string | null = null,
  extra: Partial<React.ComponentProps<typeof PaymentOrdersClient>> = {},
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Mexico_City">
      <PaymentOrdersClient tabs={tabs} initialOrderId={initialOrderId} {...extra} />
    </NextIntlClientProvider>,
  );
}

/** The calls of the main queue request (the header finding asks for `limit: 1`). */
const mainCalls = () =>
  mockQueue.mock.calls
    .map((call) => call[0] as PaymentOrderQueueParams)
    .filter((params) => params.limit !== 1);

describe("PaymentOrdersClient", () => {
  beforeEach(() => {
    mockTab = null;
    mockUserId = "reviewer-1";
    viewer = REVIEWER_VIEWER;
    clubsList = CLUBS;
    rows = {
      to_review: [REVIEW_OLD, REVIEW, REVIEW_NEXT],
      awaiting_payment: [WAITING],
      rejected: [REJECTED],
      all: [REVIEW, WAITING, REJECTED],
    };
    mockQueue.mockReset().mockImplementation((params) => {
      // The header finding: the oldest proof, no filters.
      if (params?.limit === 1) {
        return Promise.resolve({
          viewer,
          counts: COUNTS,
          clubs: clubsList,
          items: [REVIEW_OLD],
          meta: { page: 1, limit: 1, total: COUNTS.to_review, totalPages: 4 },
        });
      }
      return serveQueue(params);
    });
    mockGet.mockReset().mockImplementation((id: string) =>
      Promise.resolve(makeDetail(id)),
    );
    mockApprove.mockReset().mockResolvedValue({});
    mockReject.mockReset().mockResolvedValue({});
    mockProof.mockReset().mockResolvedValue({
      url: "https://files.test/voucher.jpg",
      expires_in: 60,
      file_name: "transferencia.jpg",
      mime_type: "image/jpeg",
      status: "SUBMITTED",
      uploaded_by_id: "club-director",
      created_at: daysFromNow(-3),
    });
    mockConfig.mockReset().mockResolvedValue({ local_field_id: 1 });
  });
  afterEach(() => cleanup());

  describe("queue", () => {
    it("opens on Por revisar with the tab counts of the server, not the rows on screen", async () => {
      renderClient();
      expect(await screen.findByText("Club Orión rev")).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Por revisar/ })).toHaveTextContent("4");
      expect(screen.getByRole("tab", { name: /Esperan pago/ })).toHaveTextContent("3");
      expect(screen.getByRole("tab", { name: /Rechazadas/ })).toHaveTextContent("2");
      expect(screen.getByRole("tab", { name: "Todas" })).toBeInTheDocument();
      expect(screen.queryByRole("tab", { name: "Reasignaciones" })).not.toBeInTheDocument();
      expect(mainCalls()[0]).toMatchObject({ tab: "to_review", page: 1, limit: 20 });
    });

    it("states the finding of the header from the server: how many and the oldest", async () => {
      renderClient();
      expect(
        await screen.findByText(/4 comprobantes esperan revisión/),
      ).toBeInTheDocument();
      expect(screen.getByText(/el más antiguo hace 9 días/)).toBeInTheDocument();
    });

    it("orders the columns of the prototype and shows club, section and origin", async () => {
      renderClient();
      await screen.findByText("Club Orión rev");
      const headers = screen
        .getAllByRole("columnheader")
        .map((header) => header.textContent);
      expect(headers).toEqual([
        "Folio",
        "Club y sección",
        "Propósito",
        "Beneficiarios",
        "Total",
        "Espera",
        "Acciones",
      ]);
      const row = screen.getByTestId("payment-order-row-rev");
      expect(within(row).getByText("ORD-rev")).toBeInTheDocument();
      expect(within(row).getAllByText("Conquistadores").length).toBeGreaterThan(0);
      expect(within(row).getByText("Seguro anual 2026-2027")).toBeInTheDocument();
      expect(within(row).getByText("$900.00")).toBeInTheDocument();
    });

    it("marks a proof that has waited 7 days or more, with words, and not a recent one", async () => {
      renderClient();
      await screen.findByText("Club Orión old");
      const late = screen.getByTestId("payment-order-row-old");
      expect(within(late).getByText(/9 d · más de 7/)).toBeInTheDocument();
      const recent = screen.getByTestId("payment-order-row-rev");
      expect(within(recent).queryByText(/más de 7/)).not.toBeInTheDocument();
      expect(within(recent).getByText(/Hace 3 d/)).toBeInTheDocument();
    });

    it("shows the deadline of a rejected order, its rejection date and its reason", async () => {
      mockTab = "rejected";
      renderClient();
      const row = await screen.findByTestId("payment-order-row-rej");
      expect(screen.getByRole("columnheader", { name: "Plazo" })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Motivo" })).toBeInTheDocument();
      expect(within(row).getByText(/Vence en 2 d/)).toBeInTheDocument();
      expect(within(row).getByText(/rechazada el/)).toBeInTheDocument();
      expect(
        within(row).getByText("La foto no deja leer la referencia"),
      ).toBeInTheDocument();
      expect(mainCalls()[0]).toMatchObject({ tab: "rejected" });
    });

    it("counts the deadline from when the rows were loaded, not from when the screen opened", async () => {
      // The screen has been open for ten minutes when a fresh rejection arrives:
      // exactly 15 days are left, not 16.
      const opened = new Date("2026-12-10T17:44:00.000Z").getTime();
      const loaded = opened + 10 * 60_000;
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(opened);
      try {
        mockTab = "rejected";
        rows.rejected = [
          {
            ...REJECTED,
            rejected_expires_at: new Date(loaded + 15 * DAY).toISOString(),
          },
        ];
        const serve = mockQueue.getMockImplementation()!;
        mockQueue.mockImplementation((params) => {
          vi.setSystemTime(loaded);
          return serve(params);
        });
        renderClient();
        const row = await screen.findByTestId("payment-order-row-rej");
        expect(within(row).getByText(/Vence en 15 d/)).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it("asks the server for the tab, so each tab has its own request", async () => {
      mockTab = "waiting";
      renderClient();
      expect(await screen.findByText("Club Orión wait")).toBeInTheDocument();
      expect(mainCalls()[0]).toMatchObject({ tab: "awaiting_payment" });
      expect(screen.getByRole("columnheader", { name: "Vencimiento" })).toBeInTheDocument();
    });

    it("sends the purpose filter and, after a pause, the search to the server", async () => {
      const user = userEvent.setup();
      renderClient();
      await screen.findByText("Club Orión rev");

      await user.selectOptions(screen.getByLabelText("Propósito"), "CAMPOREE");
      await waitFor(() =>
        expect(mainCalls().at(-1)).toMatchObject({
          tab: "to_review",
          purpose: "CAMPOREE",
        }),
      );

      await user.type(screen.getByLabelText("Buscar por folio o club"), "Orión");
      await waitFor(() =>
        expect(mainCalls().at(-1)).toMatchObject({
          purpose: "CAMPOREE",
          search: "Orión",
          page: 1,
        }),
      );
      // One request for the whole word, not one per key.
      expect(mainCalls().filter((params) => params.search)).toHaveLength(1);
    });

    it("shows the club selector with two or more clubs and sends club_id to the server", async () => {
      const user = userEvent.setup();
      renderClient();
      await screen.findByText("Club Orión rev");
      const select = screen.getByLabelText("Club");
      expect(within(select).getByRole("option", { name: "Todos los clubes" })).toBeInTheDocument();
      await user.selectOptions(select, "11");
      await waitFor(() =>
        expect(mainCalls().at(-1)).toMatchObject({ tab: "to_review", club_id: 11, page: 1 }),
      );
    });

    it("hides the club selector when there is one club or none", async () => {
      clubsList = [CLUBS[0]!];
      renderClient();
      await screen.findByText("Club Orión rev");
      expect(screen.queryByLabelText("Club")).not.toBeInTheDocument();
      cleanup();
      clubsList = [];
      renderClient();
      await screen.findByText("Club Orión rev");
      expect(screen.queryByLabelText("Club")).not.toBeInTheDocument();
    });

    it("asks the server for the next page", async () => {
      const user = userEvent.setup();
      mockQueue.mockReset().mockImplementation((params) =>
        Promise.resolve({
          viewer,
          counts: COUNTS,
          clubs: clubsList,
          items: [REVIEW],
          meta: {
            page: params?.page ?? 1,
            limit: params?.limit ?? 20,
            total: 45,
            totalPages: 3,
          },
        }),
      );
      renderClient();
      await screen.findByText("Club Orión rev");
      await user.click(screen.getByRole("button", { name: "Página siguiente" }));
      await waitFor(() =>
        expect(mainCalls().at(-1)).toMatchObject({ tab: "to_review", page: 2 }),
      );
    });

    it("shows the empty state of the tab, and the no-results one when filters hide everything", async () => {
      rows.to_review = [];
      mockQueue.mockImplementation((params) =>
        params?.limit === 1
          ? serveQueue({ ...params, tab: "to_review" })
          : Promise.resolve({
              viewer,
              counts: { to_review: 0, awaiting_payment: 0, rejected: 0, all: 0 },
              clubs: clubsList,
              items: [],
              meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
            }),
      );
      const user = userEvent.setup();
      renderClient();
      expect(await screen.findByText("Nada por revisar")).toBeInTheDocument();

      await user.type(screen.getByLabelText("Buscar por folio o club"), "zzz");
      expect(await screen.findByText("Sin resultados")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
      expect(await screen.findByText("Nada por revisar")).toBeInTheDocument();
    });

    it("shows an error, not an empty list, when loading fails", async () => {
      mockQueue.mockReset().mockRejectedValue(new ApiError("boom", 500, null));
      renderClient();
      expect(await screen.findByRole("alert")).toBeInTheDocument();
      expect(screen.queryByText("Nada por revisar")).not.toBeInTheDocument();
    });

    it("keeps the rows and warns when a reload of the same page fails", async () => {
      const user = userEvent.setup();
      renderClient();
      await screen.findByText("Club Orión rev");
      mockQueue.mockReset().mockRejectedValue(new ApiError("boom", 500, null));
      // Deciding an order reloads the same page.
      await user.click(
        within(screen.getByTestId("payment-order-row-rev")).getByRole("button", {
          name: /Revisar ORD-rev/,
        }),
      );
      await user.click(await screen.findByRole("button", { name: "Rechazar…" }));
      await user.type(screen.getByLabelText("Motivo del rechazo"), "Monto incorrecto");
      await user.click(screen.getByRole("button", { name: "Confirmar rechazo" }));
      await waitFor(() => expect(mockReject).toHaveBeenCalled());
      await waitFor(() =>
        expect(screen.getByText("Club Orión rev")).toBeInTheDocument(),
      );
      expect(screen.queryByText("Nada por revisar")).not.toBeInTheDocument();
      expect(
        await screen.findByText(/No pudimos actualizar/),
      ).toBeInTheDocument();
    });

    it("opens on Por revisar even when the URL still asks for the old reassignments tab", async () => {
      mockTab = "reassignments";
      renderClient();
      expect(await screen.findByText("Club Orión rev")).toBeInTheDocument();
      expect(mainCalls()[0]).toMatchObject({ tab: "to_review" });
    });
  });

  describe("payment instructions action (D8)", () => {
    it("is hidden without the capability and does not even ask for the config", async () => {
      renderClient();
      expect(await screen.findByText("Club Orión rev")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Instrucciones de pago" }),
      ).not.toBeInTheDocument();
      expect(mockConfig).not.toHaveBeenCalled();
    });

    it("shows the button in the header with the capability and opens the form in a sheet", async () => {
      mockConfig.mockResolvedValue({
        field_payment_order_config_id: 1,
        local_field_id: 1,
        bank_name: "Banco Azteca",
        bank_account: "123",
        bank_clabe: null,
        bank_holder: null,
        cash_instructions: null,
        extra_notes: null,
        active: true,
      });
      const user = userEvent.setup();
      renderClient({ orders: true }, null, { canConfigureInstructions: true });
      await user.click(
        await screen.findByRole("button", { name: "Instrucciones de pago" }),
      );
      const sheet = await screen.findByRole("dialog");
      expect(await within(sheet).findByDisplayValue("Banco Azteca")).toBeInTheDocument();
      expect(
        screen.queryByText(/Tu campo no tiene instrucciones de pago/),
      ).not.toBeInTheDocument();
    });

    it("warns configurers whose field has no instructions (404) with the same action", async () => {
      mockConfig.mockRejectedValue(new ApiError("not found", 404, null));
      renderClient({ orders: true }, null, { canConfigureInstructions: true });
      expect(
        await screen.findByText(
          "Tu campo no tiene instrucciones de pago. Sin ellas, las órdenes no se pueden imprimir.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getAllByRole("button", { name: "Instrucciones de pago" }),
      ).toHaveLength(2);
    });

    it("does not warn actors without a field of their own (they pick it in the form)", async () => {
      renderClient({ orders: true }, null, {
        canConfigureInstructions: true,
        requiresLocalFieldId: true,
        localFieldOptions: [{ local_field_id: 1, name: "Sierra Norte", union_id: 1 }],
      });
      expect(await screen.findByText("Club Orión rev")).toBeInTheDocument();
      expect(mockConfig).not.toHaveBeenCalled();
    });
  });

  describe("reviewer", () => {
    it("opens the sheet with club, section, last rejection and the voucher, then approves after confirming the amount", async () => {
      mockGet.mockImplementation((id: string) =>
        Promise.resolve(
          makeDetail(id, {
            rejected_at: daysFromNow(-6),
            proofs: [
              ...makeDetail(id).proofs!,
              {
                field_payment_order_proof_id: `${id}-p0`,
                file_name: "ficha-vieja.jpg",
                mime_type: "image/jpeg",
                status: "REJECTED",
                reject_reason: "La foto está cortada",
                uploaded_by_id: "club-director",
                reviewed_by_id: "reviewer-1",
                created_at: daysFromNow(-8),
                reviewed_at: daysFromNow(-6),
              },
            ],
          }),
        ),
      );
      const user = userEvent.setup();
      renderClient();
      await user.click(
        await screen.findByRole("button", { name: /Revisar ORD-rev$/ }),
      );

      expect(await screen.findByTestId("order-total")).toHaveTextContent("$900.00");
      expect(screen.getByText("Total a confirmar")).toBeInTheDocument();
      expect(
        screen.getByText("Club Orión · Conquistadores · Asociación Sierra Norte"),
      ).toBeInTheDocument();
      const rejection = await screen.findByTestId("order-rejection");
      expect(rejection).toHaveTextContent("Rechazo anterior");
      expect(rejection).toHaveTextContent("La foto está cortada");
      expect(await screen.findByAltText("transferencia.jpg")).toBeInTheDocument();
      expect(screen.getByText("Mateo Herrera")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Aprobar pago" }));
      const dialog = await screen.findByRole("alertdialog");
      expect(within(dialog).getByText("¿Aprobar el pago de $900.00?")).toBeInTheDocument();
      expect(mockApprove).not.toHaveBeenCalled();

      await user.click(within(dialog).getByRole("button", { name: "Confirmar aprobación" }));
      await waitFor(() => expect(mockApprove).toHaveBeenCalledWith("rev"));
    });

    it("names who uploaded the voucher in its caption, and falls back to file and date", async () => {
      const withName = (name: string | null) => (id: string) =>
        Promise.resolve(
          makeDetail(id, {
            proofs: [{ ...makeDetail(id).proofs![0]!, uploaded_by_name: name }],
          }),
        );
      mockGet.mockImplementation(withName("Mateo Herrera"));
      const user = userEvent.setup();
      renderClient();
      await user.click(await screen.findByRole("button", { name: /Revisar ORD-rev$/ }));
      expect(await screen.findByText(/transferencia\.jpg · Mateo Herrera, /)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Ver en grande/ })).toBeInTheDocument();

      cleanup();
      mockGet.mockImplementation(withName(null));
      renderClient();
      await user.click(await screen.findByRole("button", { name: /Revisar ORD-rev$/ }));
      const caption = await screen.findByText(/^transferencia\.jpg · /);
      expect(caption.textContent).not.toContain("Mateo Herrera");
    });

    it("rejects inside the sheet with a required reason of 5 to 500 characters", async () => {
      const user = userEvent.setup();
      renderClient();
      await user.click(
        await screen.findByRole("button", { name: /Revisar ORD-rev$/ }),
      );
      await user.click(await screen.findByRole("button", { name: "Rechazar…" }));

      expect(screen.getByText(/mismo folio/)).toBeInTheDocument();
      // The reason sits below the fold: it takes the focus as soon as it appears...
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveFocus();
      await user.click(screen.getByRole("button", { name: "Confirmar rechazo" }));
      expect(mockReject).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("al menos 5 caracteres");
      // ...and again when confirming without a valid reason.
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveFocus();

      await user.type(screen.getByLabelText("Motivo del rechazo"), "Monto incorrecto");
      await user.click(screen.getByRole("button", { name: "Confirmar rechazo" }));
      await waitFor(() =>
        expect(mockReject).toHaveBeenCalledWith("rev", "Monto incorrecto"),
      );
    });

    it("moves to the next order of the queue after deciding, and refreshes the counts", async () => {
      const user = userEvent.setup();
      renderClient();
      await user.click(
        await screen.findByRole("button", { name: /Revisar ORD-old$/ }),
      );
      await screen.findByTestId("order-total");
      const before = mockQueue.mock.calls.length;

      await user.click(screen.getByRole("button", { name: "Aprobar pago" }));
      const dialog = await screen.findByRole("alertdialog");
      await user.click(within(dialog).getByRole("button", { name: "Confirmar aprobación" }));

      await waitFor(() => expect(mockApprove).toHaveBeenCalledWith("old"));
      // The next row of the list opens...
      await waitFor(() => expect(mockGet).toHaveBeenLastCalledWith("rev"));
      // ...and the queue and its counts are requested again.
      await waitFor(() => expect(mockQueue.mock.calls.length).toBeGreaterThan(before));
    });

    it("walks the queue with the next and previous buttons and the j and k keys", async () => {
      const user = userEvent.setup();
      renderClient();
      await user.click(
        await screen.findByRole("button", { name: /Revisar ORD-old$/ }),
      );
      await screen.findByTestId("order-total");
      expect(screen.getByText("1 de 3")).toBeInTheDocument();

      await user.keyboard("j");
      await waitFor(() => expect(mockGet).toHaveBeenLastCalledWith("rev"));
      await user.keyboard("j");
      await waitFor(() => expect(mockGet).toHaveBeenLastCalledWith("next"));
      await user.keyboard("k");
      await waitFor(() => expect(mockGet).toHaveBeenLastCalledWith("rev"));
    });

    it("explains in plain words why the uploader cannot approve, and still lets them reject", async () => {
      mockUserId = "club-director";
      mockGet.mockImplementation((id: string) =>
        Promise.resolve(makeDetail(id, { viewer: { can_review: true, can_approve: false } })),
      );
      const user = userEvent.setup();
      renderClient();
      await user.click(
        await screen.findByRole("button", { name: /Revisar ORD-rev$/ }),
      );

      const note = await screen.findByRole("note");
      expect(note).toHaveTextContent("Tú subiste este comprobante");
      expect(note).not.toHaveTextContent(/maker/i);
      const approve = screen.getByRole("button", { name: "Aprobar pago" });
      expect(approve).toBeDisabled();
      expect(approve).toHaveAccessibleDescription(/Tú subiste este comprobante/);
      expect(screen.getByRole("button", { name: "Rechazar…" })).toBeEnabled();
    });

    it("says why approving is not possible when someone else's proof is out of reach", async () => {
      mockGet.mockImplementation((id: string) =>
        Promise.resolve(makeDetail(id, { viewer: { can_review: true, can_approve: false } })),
      );
      const user = userEvent.setup();
      renderClient();
      await user.click(
        await screen.findByRole("button", { name: /Revisar ORD-rev$/ }),
      );
      expect(await screen.findByRole("note")).toHaveTextContent(
        "No puedes aprobar este comprobante",
      );
      expect(screen.getByRole("button", { name: "Aprobar pago" })).toBeDisabled();
    });

    it("gives no review buttons on an order that is not under review, and says what it is waiting for", async () => {
      mockTab = "waiting";
      mockGet.mockImplementation((id: string) =>
        Promise.resolve(
          makeDetail(id, {
            status: "ISSUED",
            proofs: [],
            viewer: { can_review: true, can_approve: false },
          }),
        ),
      );
      const user = userEvent.setup();
      renderClient();
      await user.click(await screen.findByRole("button", { name: /Ver ORD-wait$/ }));
      expect(await screen.findByTestId("order-why")).toHaveTextContent(
        "La orden espera el pago",
      );
      expect(screen.queryByRole("button", { name: "Aprobar pago" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Rechazar…" })).not.toBeInTheDocument();
    });

    it("shows the deadline of a rejected order in the sheet", async () => {
      mockTab = "rejected";
      mockGet.mockImplementation((id: string) =>
        Promise.resolve(
          makeDetail(id, {
            status: "PROOF_REJECTED",
            expires_at: daysFromNow(1.5),
            rejected_at: daysFromNow(-13),
            proofs: [
              {
                field_payment_order_proof_id: "p",
                file_name: "ficha.jpg",
                mime_type: "image/jpeg",
                status: "REJECTED",
                reject_reason: "La foto no deja leer la referencia",
                uploaded_by_id: "club-director",
                reviewed_by_id: "reviewer-1",
                created_at: daysFromNow(-14),
                reviewed_at: daysFromNow(-13),
              },
            ],
            viewer: { can_review: true, can_approve: false },
          }),
        ),
      );
      const user = userEvent.setup();
      renderClient();
      await user.click(await screen.findByRole("button", { name: /Ver ORD-rej$/ }));
      const rejection = await screen.findByTestId("order-rejection");
      expect(rejection).toHaveTextContent("Motivo del rechazo");
      expect(rejection).toHaveTextContent("La foto no deja leer la referencia");
      expect(rejection).toHaveTextContent("si el club no sube otro comprobante");
      expect(screen.getByText("Plazo para otro comprobante")).toBeInTheDocument();
      expect(screen.getByText(/Quedan 2 días/)).toBeInTheDocument();
    });

    it("opens the order from the deep link", async () => {
      renderClient(undefined, "rev");
      await waitFor(() => expect(mockGet).toHaveBeenCalledWith("rev"));
      expect(await screen.findByTestId("order-total")).toBeInTheDocument();
    });
  });

  describe("territorial reader", () => {
    beforeEach(() => {
      viewer = READER_VIEWER;
      mockGet.mockImplementation((id: string) =>
        Promise.resolve(makeDetail(id, { viewer: { can_review: false, can_approve: false } })),
      );
    });

    it("sees the queue with no review buttons and one sentence saying who reviews", async () => {
      renderClient();
      await screen.findByText("Club Orión rev");
      expect(screen.queryByRole("button", { name: /Revisar ORD/ })).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /^Ver ORD/ }).length).toBe(3);
      expect(
        screen.getByText("Solo lectura. Las revisa el Campo local que cobra cada orden."),
      ).toBeInTheDocument();
      // The finding says whose review it is waiting for, and the Campo local column shows.
      expect(
        await screen.findByText(/esperan revisión del Campo local/),
      ).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Campo local" })).toBeInTheDocument();
    });

    it("opens the sheet read-only: no approve or reject, and the sentence of who reviews", async () => {
      const user = userEvent.setup();
      renderClient();
      await user.click(await screen.findByRole("button", { name: /Ver ORD-rev$/ }));
      await screen.findByTestId("order-total");
      expect(screen.queryByRole("button", { name: "Aprobar pago" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Rechazar…" })).not.toBeInTheDocument();
      expect(screen.getByText("Total de la orden")).toBeInTheDocument();
      expect(screen.getByTestId("order-why")).toHaveTextContent(
        "Las revisa el Campo local que cobra cada orden.",
      );
    });
  });
});
