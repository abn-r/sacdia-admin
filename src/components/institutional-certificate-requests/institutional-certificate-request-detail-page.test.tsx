import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";
import type { InstitutionalCertificateRequestDetail } from "@/lib/api/institutional-certificate-requests";

const session = vi.hoisted(() => ({ capabilities: ["institutional_certificates.review"] as string[] }));
const mockDownload = vi.hoisted(() => vi.fn());
const mockApprove = vi.hoisted(() => vi.fn());
const mockReject = vi.hoisted(() => vi.fn());
const mockRefresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/institutional-certificate-requests/11111111-1111-1111-1111-111111111111",
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("@/lib/auth/use-permissions", () => ({
  usePermissions: () => ({
    can: () => false,
    canAny: () => false,
    canAll: () => false,
    isSuperAdmin: false,
    hasCapability: (key: string) => session.capabilities.includes(key),
    permissions: new Set<string>(),
    capabilities: new Set<string>(session.capabilities),
    roles: new Set<string>(),
  }),
}));

vi.mock("@/lib/api/certificate-bulk-imports", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/certificate-bulk-imports")>();
  return {
    ...original,
    getCertificateBulkImportFileDownloadUrl: (...args: unknown[]) => mockDownload(...args),
  };
});

vi.mock("@/lib/api/institutional-certificate-requests", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/institutional-certificate-requests")>();
  return {
    ...original,
    approveInstitutionalCertificateRequest: (...args: unknown[]) => mockApprove(...args),
    rejectInstitutionalCertificateRequest: (...args: unknown[]) => mockReject(...args),
  };
});

vi.mock("@/components/shared/pdf-inline-viewer", () => ({
  PdfInlineViewer: ({ title, initialPage }: { title: string; initialPage?: number }) => (
    <div data-testid="pdf-viewer" data-page={initialPage}>
      {title}
    </div>
  ),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

import { InstitutionalCertificateRequestDetailPage } from "@/components/institutional-certificate-requests/institutional-certificate-request-detail-page";
import {
  detailRequest,
  detailWithPredecessor,
  secondPending,
  daysAgoIso,
} from "@/components/institutional-certificate-requests/institutional-request-fixtures";
import { toNextSummary } from "@/components/institutional-certificate-requests/institutional-request-model";

const photo = { file_id: "file-1", file_name: "foto-certificado.jpg", file_type: "image/jpeg", page_count: 1 };

function renderDetail(
  request: InstitutionalCertificateRequestDetail = detailRequest,
  extra: Partial<React.ComponentProps<typeof InstitutionalCertificateRequestDetailPage>> = {},
  messages: Record<string, unknown> = es,
  locale = "es",
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <InstitutionalCertificateRequestDetailPage
        request={request}
        breadcrumbs={[{ label: "Inicio", href: "/dashboard" }, { label: "Validación GM", href: "/x" }, { label: "Mateo" }]}
        {...extra}
      />
    </NextIntlClientProvider>,
  );
}

describe("Validación GM detail", () => {
  beforeEach(() => {
    session.capabilities = ["institutional_certificates.review"];
    mockDownload.mockResolvedValue({
      file_id: "file-1",
      download_url: "https://files.example/sealed/proof.jpg?signature=1",
      expires_in: 900,
    });
    mockApprove.mockResolvedValue({ status: "APPROVED" });
    mockReject.mockResolvedValue({ status: "REJECTED" });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("heads the page with the insignia, the name, the class line and both decisions", () => {
    renderDetail();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Mateo Herrera Solís");
    expect(screen.getByText("Guía Mayor Avanzado · Club Orión")).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "Guía Mayor Avanzado" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Rechazar…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Validar certificado" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /ruta|breadcrumb|migas/i })).toBeInTheDocument();
  });

  it("opens the signed document on the page the row came from", async () => {
    renderDetail({ ...detailRequest, file: { ...detailRequest.file!, file_name: "certificado.pdf" } });
    await waitFor(() => expect(mockDownload).toHaveBeenCalledWith("batch-1", "file-1"));
    // The signed URL ends in .jpg here, but the file says it is a PDF.
    const viewer = await screen.findByTestId("pdf-viewer");
    expect(viewer).toHaveAttribute("data-page", "2");
  });

  it("shows an image document with its original open in another tab", async () => {
    renderDetail({ ...detailRequest, file: photo });
    const image = await screen.findByRole("img", { name: "foto-certificado.jpg" });
    expect(image).toHaveAttribute("src", "https://files.example/sealed/proof.jpg?signature=1");
    expect(image).toHaveClass("object-contain");
  });

  it("says the proof is not available when the request has no batch", () => {
    renderDetail({ ...detailRequest, batch_id: null });
    expect(screen.getByText("Comprobante no disponible")).toBeInTheDocument();
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it("tells only the current state, with the history behind a sheet", async () => {
    const user = userEvent.setup();
    renderDetail({
      ...detailRequest,
      events: [
        { event_id: "e1", action: "REQUEST_SUBMITTED", revision: 0, created_at: "2026-12-08T09:14:00.000Z", performed_by_name: "Mateo Herrera Solís" },
        { event_id: "e2", action: "REQUEST_REJECTED", revision: 1, created_at: "2026-12-09T10:00:00.000Z", comment: "Foto cortada", performed_by_name: "Iván Peña Ortiz" },
      ],
    });
    const state = screen.getByRole("region", { name: "Estado" });
    expect(within(state).getByText("Por validar")).toBeInTheDocument();
    expect(within(state).getByText("Enviada hace 9 días")).toBeInTheDocument();
    expect(within(state).queryByText("Envió la solicitud")).not.toBeInTheDocument();

    await user.click(within(state).getByRole("button", { name: "Historial (2)" }));
    const sheet = await screen.findByRole("dialog");
    expect(sheet).toHaveClass("data-[side=right]:w-full");
    const items = within(sheet).getAllByRole("listitem");
    // Latest first, each with who did it.
    expect(items[0]).toHaveTextContent("Rechazó la solicitud · Iván Peña Ortiz");
    expect(items[0]).toHaveTextContent("«Foto cortada»");
    expect(items[1]).toHaveTextContent("Envió la solicitud · Mateo Herrera Solís");
    expect(within(sheet).getByText(/2 movimientos/)).toBeInTheDocument();
  });

  it("shows who decided and the reason the person received on a rejected request", () => {
    renderDetail({
      ...detailRequest,
      status: "REJECTED",
      can_decide: false,
      cannot_decide_reason: "DECIDED",
      decision_reason: "La foto está cortada.",
      reviewed_at: "2026-12-09T10:40:00.000Z",
      reviewed_by: { user_id: "a", name: "Iván Peña Ortiz" },
    });
    const state = screen.getByRole("region", { name: "Estado" });
    expect(state).toHaveTextContent("Rechazado por Iván Peña Ortiz el 09 dic 2026");
    expect(state).toHaveTextContent("Motivo que recibió");
    expect(state).toHaveTextContent("«La foto está cortada.»");
    expect(screen.queryByRole("button", { name: "Validar certificado" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rechazar…" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Coteja/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Al validar" })).not.toBeInTheDocument();
  });

  it("shows the comment of an approval", () => {
    renderDetail({
      ...detailRequest,
      status: "APPROVED",
      can_decide: false,
      cannot_decide_reason: "DECIDED",
      reviewed_at: "2026-12-01T10:12:00.000Z",
      reviewed_by: { user_id: "a", name: "Iván Peña Ortiz" },
      events: [
        { event_id: "e1", action: "REQUEST_SUBMITTED", revision: 0, created_at: "2026-11-25T10:00:00.000Z" },
        { event_id: "e2", action: "REQUEST_APPROVED", revision: 1, created_at: "2026-12-01T10:12:00.000Z", comment: "Firma y sello legibles." },
      ],
    });
    expect(screen.getByRole("region", { name: "Estado" })).toHaveTextContent("«Firma y sello legibles.»");
  });

  describe("cotejo", () => {
    it("lists the four points with what the person declared", () => {
      renderDetail();
      const cotejo = screen.getByRole("region", { name: /Coteja con el documento/ });
      expect(cotejo).toHaveTextContent("0 de 4");
      expect(within(cotejo).getByText("Mateo Herrera Solís")).toBeInTheDocument();
      expect(within(cotejo).getByText("Guía Mayor Avanzado")).toBeInTheDocument();
      expect(within(cotejo).getByText("24 de noviembre de 2018")).toBeInTheDocument();
      expect(within(cotejo).getByText("Del departamento de Jóvenes del Campo")).toBeInTheDocument();
    });

    it("counts the marks, keeps the main action while all match, and toggles a mark off", async () => {
      const user = userEvent.setup();
      renderDetail();
      const nameGroup = screen.getByRole("group", { name: "Nombre" });
      await user.click(within(nameGroup).getByRole("button", { name: "Coincide" }));
      expect(screen.getByRole("region", { name: /Coteja/ })).toHaveTextContent("1 de 4");
      expect(within(nameGroup).getByRole("button", { name: "Coincide" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("button", { name: "Validar certificado" })).toBeInTheDocument();
      await user.click(within(nameGroup).getByRole("button", { name: "Coincide" }));
      expect(screen.getByRole("region", { name: /Coteja/ })).toHaveTextContent("0 de 4");
    });

    it("turns the main action into the rejection with the reason written when a point does not match", async () => {
      const user = userEvent.setup();
      renderDetail();
      await user.click(within(screen.getByRole("group", { name: "Clase" })).getByRole("button", { name: "No" }));
      await user.click(within(screen.getByRole("group", { name: "Firmas y sello" })).getByRole("button", { name: "No" }));

      expect(screen.getByText("No coincide.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Validar certificado" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Validar de todos modos" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Rechazar con este motivo…" }));
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveValue(
        "El documento no es el certificado de Guía Mayor Avanzado. No se ven las firmas o el sello del Campo. Envía una foto completa del certificado.",
      );
    });

    it("writes the reason of a different date and name, and goes back to the normal action when the mark is cleared", async () => {
      const user = userEvent.setup();
      renderDetail();
      await user.click(within(screen.getByRole("group", { name: "Fecha" })).getByRole("button", { name: "No" }));
      await user.click(screen.getByRole("button", { name: "Rechazar con este motivo…" }));
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveValue(
        "La fecha registrada (24 nov 2018) no coincide con la del certificado. Corrígela y envíala otra vez.",
      );
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await user.click(within(screen.getByRole("group", { name: "Fecha" })).getByRole("button", { name: "No" }));
      expect(screen.getByRole("button", { name: "Validar certificado" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Rechazar con este motivo…" })).not.toBeInTheDocument();
    });

    it("can still validate anyway, opening the validation dialog", async () => {
      const user = userEvent.setup();
      renderDetail();
      await user.click(within(screen.getByRole("group", { name: "Nombre" })).getByRole("button", { name: "No" }));
      await user.click(screen.getByRole("button", { name: "Validar de todos modos" }));
      expect(await screen.findByRole("heading", { name: "Validar certificado" })).toBeInTheDocument();
    });
  });

  describe("what SACDIA already checked", () => {
    it("shows birthday, age against the minimum, year and the Guía Mayor investiture", () => {
      renderDetail();
      const checks = screen.getByRole("region", { name: "Lo que SACDIA ya revisó" });
      expect(checks).toHaveTextContent("Nació el 02 may 1994");
      expect(checks).toHaveTextContent("23 años al inicio de 2018");
      expect(checks).toHaveTextContent("La clase pide 18 como mínimo");
      expect(checks).toHaveTextContent("Año eclesiástico 2018-2019 registrado");
      expect(checks).toHaveTextContent("Investido de Guía Mayor en 2014");
      expect(checks.querySelectorAll('[data-tone="ok"]')).toHaveLength(4);
    });

    it("says there is no Guía Mayor record as information that does not stop validating", () => {
      renderDetail({ ...detailRequest, guide_major: null });
      const checks = screen.getByRole("region", { name: "Lo que SACDIA ya revisó" });
      expect(checks).toHaveTextContent("Sin registro de Guía Mayor en SACDIA");
      expect(checks).toHaveTextContent("No impide validar");
      expect(checks.querySelector('[data-tone="info"]')).not.toBeNull();
      expect(screen.getByRole("button", { name: "Validar certificado" })).toBeEnabled();
    });

    it("flags what SACDIA could not confirm", () => {
      renderDetail({
        ...detailRequest,
        applicant: { ...detailRequest.applicant, birthday: null },
        age_at_year_start: null,
        year: null,
      });
      const checks = screen.getByRole("region", { name: "Lo que SACDIA ya revisó" });
      expect(checks).toHaveTextContent("Sin fecha de nacimiento completa");
      expect(checks).toHaveTextContent("No se pudo calcular la edad");
      expect(checks).toHaveTextContent("La fecha cae fuera de los años del catálogo");
      expect(checks.querySelectorAll('[data-tone="bad"]')).toHaveLength(3);
    });
  });

  describe("previous attempt", () => {
    it("is absent on a first attempt", () => {
      renderDetail();
      expect(screen.queryByRole("region", { name: "Intento anterior" })).not.toBeInTheDocument();
    });

    it("shows who rejected it, when and why, and opens its file in a sheet", async () => {
      const user = userEvent.setup();
      renderDetail(detailWithPredecessor);
      const block = screen.getByRole("region", { name: "Intento anterior" });
      expect(block).toHaveTextContent("1.º intento · rechazado el 30 oct 2026 por Iván Peña Ortiz");
      expect(block).toHaveTextContent("«La foto está cortada: no se ve la firma del Campo.»");

      await user.click(within(block).getByRole("button", { name: "Ver el comprobante de ese intento" }));
      const sheet = await screen.findByRole("dialog");
      expect(sheet).toHaveClass("data-[side=right]:w-full");
      await waitFor(() => expect(mockDownload).toHaveBeenCalledWith("batch-1", "file-0"));
      expect(await within(sheet).findByRole("img", { name: "IMG_4398.jpg" })).toHaveAttribute(
        "src",
        "https://files.example/sealed/proof.jpg?signature=1",
      );
      expect(within(sheet).getByText("Motivo que recibió")).toBeInTheDocument();
    });
  });

  it("lists the request data and what validating does", () => {
    renderDetail();
    const data = screen.getByRole("region", { name: "Solicitud" });
    expect(data).toHaveTextContent("24 de noviembre de 2018");
    expect(data).toHaveTextContent("Club Orión");
    expect(data).toHaveTextContent("Campo Valle Alto");
    expect(data).toHaveTextContent("Investido en 2014");
    expect(data).toHaveTextContent("Leído del documento");
    expect(screen.getByRole("region", { name: "Al validar" })).toHaveTextContent(
      "Queda registrado el certificado de Guía Mayor Avanzado de Mateo Herrera, del 24 nov 2018. No crea inscripción a la clase ni investidura.",
    );
  });

  it("says the request was typed by hand when it was", () => {
    renderDetail({ ...detailRequest, source: "MANUAL" });
    expect(screen.getByRole("region", { name: "Solicitud" })).toHaveTextContent("Capturado a mano");
  });

  describe("who can decide", () => {
    it("shows the reason instead of the buttons when it is the reviewer's own request", () => {
      renderDetail({ ...detailRequest, can_decide: false, cannot_decide_reason: "SELF_REVIEW" });
      expect(screen.getByRole("note")).toHaveTextContent("No puedes decidir tu propia solicitud.");
      expect(screen.queryByRole("button", { name: "Validar certificado" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Rechazar…" })).not.toBeInTheDocument();
      expect(screen.queryByRole("region", { name: /Coteja/ })).not.toBeInTheDocument();
    });

    it("hides the decisions from someone without the capability", () => {
      session.capabilities = [];
      renderDetail();
      expect(screen.queryByRole("button", { name: "Validar certificado" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Rechazar…" })).not.toBeInTheDocument();
    });
  });

  describe("deciding", () => {
    it("validates, then refreshes the page so the next one can be opened", async () => {
      const user = userEvent.setup();
      renderDetail();
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Validar certificado" }));
      await waitFor(() =>
        expect(mockApprove).toHaveBeenCalledWith(detailRequest.request_id, { expected_revision: 0, comment: undefined }),
      );
      await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
      expect(mockReject).not.toHaveBeenCalled();
    });

    it("rejects with a reason and refreshes", async () => {
      const user = userEvent.setup();
      renderDetail();
      await user.click(screen.getByRole("button", { name: "Rechazar…" }));
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Ilegible o cortado" }));
      await user.click(within(dialog).getByRole("button", { name: "Rechazar" }));
      await waitFor(() => expect(mockReject).toHaveBeenCalledTimes(1));
      expect(mockReject.mock.calls[0]?.[1]).toMatchObject({ expected_revision: 0 });
      await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    });
  });

  describe("next request", () => {
    it("offers the next waiting request before and after deciding", () => {
      const next = toNextSummary({ ...secondPending, submitted_at: daysAgoIso(3) });
      const { unmount } = renderDetail(detailRequest, { next });
      expect(screen.getByText("Después: Lucía Montoya · Guía Mayor Instructor · lleva 3 días")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Abrir la siguiente" })).toHaveAttribute(
        "href",
        "/dashboard/institutional-certificate-requests/33333333-3333-3333-3333-333333333333",
      );
      unmount();

      renderDetail(
        { ...detailRequest, status: "APPROVED", can_decide: false, cannot_decide_reason: "DECIDED" },
        { next },
      );
      expect(screen.getByText("Sigue: Lucía Montoya · Guía Mayor Instructor · lleva 3 días")).toBeInTheDocument();
    });

    it("says it is the only one, or that nothing is left, and goes back to the queue", () => {
      const { unmount } = renderDetail(detailRequest, { next: null });
      expect(screen.getByText("Es la única por validar.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Volver a la bandeja" })).toHaveAttribute(
        "href",
        "/dashboard/institutional-certificate-requests",
      );
      unmount();
      renderDetail({ ...detailRequest, status: "REJECTED", can_decide: false, cannot_decide_reason: "DECIDED" }, { next: null });
      expect(screen.getByText("No queda nada por validar.")).toBeInTheDocument();
    });
  });

  it("keeps the forbidden marks out: no side stripes, no segmented steps, no ranking", () => {
    const { container } = renderDetail(detailWithPredecessor);
    expect(container.innerHTML).not.toMatch(/border-l-4|border-l-\[|ranking/i);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("renders in English", () => {
    renderDetail(detailRequest, {}, en, "en");
    expect(screen.getByRole("button", { name: "Reject…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Validate certificate" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "What SACDIA already checked" })).toBeInTheDocument();
  });
});
