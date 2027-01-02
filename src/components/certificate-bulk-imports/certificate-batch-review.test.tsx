import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { ApiError } from "@/lib/api/client";
import type {
  CertificateBulkImportBatch,
  CertificateBulkImportEvent,
  CertificateBulkImportFile,
  CertificateBulkImportItem,
} from "@/lib/api/certificate-bulk-imports";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import ptBR from "../../../messages/pt-BR.json";

const messagesByLocale = { es, en, fr, "pt-BR": ptBR };

const mockDownload = vi.hoisted(() => vi.fn());
const mockApproveItem = vi.hoisted(() => vi.fn());
const mockRejectItem = vi.hoisted(() => vi.fn());
const mockRefresh = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
const access = vi.hoisted(() => ({ approve: true, reject: true }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/certificate-bulk-imports/batch-1",
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("@/lib/auth/screen-catalog/use-screen-access", () => ({
  useScreenAccess: () => ({
    canCapability: (_screen: string, capability: string) => (capability === "approve" ? access.approve : access.reject),
  }),
}));

vi.mock("@/lib/api/certificate-bulk-imports", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/certificate-bulk-imports")>();
  return {
    ...original,
    getCertificateBulkImportFileDownloadUrl: (...args: unknown[]) => mockDownload(...args),
    approveCertificateBulkImportItem: (...args: unknown[]) => mockApproveItem(...args),
    rejectCertificateBulkImportItem: (...args: unknown[]) => mockRejectItem(...args),
  };
});

// The real viewer fetches the blob; here only the props it receives matter.
vi.mock("@/components/shared/pdf-inline-viewer", () => ({
  PdfInlineViewer: ({ src, initialPage }: { src: string; initialPage?: number }) => (
    <div data-testid="pdf-viewer" data-src={src} data-page={initialPage} />
  ),
}));

vi.mock("sonner", () => ({ toast: toastMock }));

import { CertificateBatchReview } from "@/components/certificate-bulk-imports/certificate-batch-review";

const PDF: CertificateBulkImportFile = {
  file_id: "file-a",
  batch_id: "batch-1",
  file_url: "private",
  file_name: "constancia.pdf",
  file_type: "application/pdf",
  uploaded_at: "2026-11-13T10:00:00Z",
  page_count: 3,
};
const PHOTO: CertificateBulkImportFile = {
  file_id: "file-b",
  batch_id: "batch-1",
  file_url: "private",
  file_name: "IMG_3301.jpg",
  file_type: "image/jpeg",
  uploaded_at: "2026-11-13T10:00:00Z",
  page_count: 1,
};

function honor(overrides: Partial<CertificateBulkImportItem> = {}): CertificateBulkImportItem {
  return {
    item_id: "i1",
    batch_id: "batch-1",
    item_type: "HONOR",
    detected_name: "NUDOS Y AMARRES",
    completed_at: "2025-03-14",
    status: "SUBMITTED",
    source_file_id: "file-a",
    source_page: 1,
    honor: { honor_id: 1, name: "Nudos y amarres", honor_image: null, category: { honor_category_id: 1, name: "Campismo" } },
    instructor: { kind: "USER", user_id: "u9", display_name: "Ana Pérez" },
    ...overrides,
  };
}

function klass(overrides: Partial<CertificateBulkImportItem> = {}): CertificateBulkImportItem {
  return honor({
    item_id: "i2",
    item_type: "CLASS",
    detected_name: "ORIENTADOR",
    honor: null,
    instructor: null,
    class: { class_id: 4, name: "Orientador", asset_code: "CQ-04", club_type: { club_type_id: 2, name: "Conquistadores" } },
    source_page: 2,
    ...overrides,
  });
}

function batchOf(
  items: CertificateBulkImportItem[],
  extra: Partial<CertificateBulkImportBatch> = {},
): CertificateBulkImportBatch {
  return {
    batch_id: "batch-1",
    user_id: "u1",
    status: "SUBMITTED",
    submitted_at: "2026-12-05T10:00:00Z",
    user: { user_id: "u1", name: "Sofía", paternal_last_name: "Ramos" },
    local_field: { local_field_id: 1, name: "Campo Valle Alto" },
    member_club: { club_id: 1, club_name: "Club Orión", club_section_id: 3, club_type: { club_type_id: 2, name: "Conquistadores" } },
    files: [PDF],
    items,
    events: [],
    ...extra,
  };
}

function renderReview(
  batch: CertificateBulkImportBatch,
  props: { nextBatchId?: string | null } = {},
  locale: keyof typeof messagesByLocale = "es",
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messagesByLocale[locale]}>
      <CertificateBatchReview batch={batch} {...props} />
    </NextIntlClientProvider>,
  );
}

const card = (name: string) => within(screen.getByRole("article", { name }));

beforeEach(() => {
  // Dates of the current year are shown without the year.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T18:00:00Z"));
  access.approve = true;
  access.reject = true;
  mockDownload.mockImplementation(async (_batch: string, fileId: string) => ({
    file_id: fileId,
    download_url: `https://r2.test/${fileId}`,
    expires_in: 300,
  }));
  mockApproveItem.mockResolvedValue({ status: "APPROVED" });
  mockRejectItem.mockResolvedValue({ status: "REJECTED" });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

describe("CertificateBatchReview: the page", () => {
  it("heads the page with the member, club, send date, files and what is left to decide", () => {
    renderReview(batchOf([honor(), klass()], { files: [PDF, PHOTO] }));
    expect(screen.getByRole("heading", { level: 1, name: "Sofía Ramos" })).toBeInTheDocument();
    const header = screen.getByRole("heading", { level: 1 }).closest("div")?.parentElement as HTMLElement;
    expect(header).toHaveTextContent("Club Orión");
    expect(header).toHaveTextContent("Campo Valle Alto");
    expect(header).toHaveTextContent("Enviada el 5 dic 2026");
    expect(header).toHaveTextContent("2 archivos, 4 páginas");
    expect(header).toHaveTextContent("Por decidir");
    expect(header).toHaveTextContent("2 certificados por decidir de 2");
    expect(screen.getByRole("button", { name: "Historial" })).toBeInTheDocument();
  });

  it("splits the certificates into «Por decidir» and «Decididos»", () => {
    renderReview(batchOf([honor(), klass({ status: "APPROVED", reviewed_by: { user_id: "r", name: "Mateo Herrera" }, reviewed_at: "2026-12-12T10:00:00Z", approval_comment: "Revisado" })]));
    expect(screen.getByRole("heading", { level: 2, name: /Por decidir/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Decididos/ })).toBeInTheDocument();
    const mini = screen.getByText("Orientador").closest("li") as HTMLElement;
    expect(mini).toHaveTextContent("Mateo Herrera, 12 dic");
    expect(mini).toHaveTextContent("«Revisado»");
    expect(mini).toHaveTextContent("Aprobada");
  });

  it("compares what the certificate says with what will be recorded", () => {
    renderReview(batchOf([honor()]));
    const c = card("Nudos y amarres");
    expect(c.getByText("Especialidad · Campismo")).toBeInTheDocument();
    expect(c.getByText("Dice el certificado")).toBeInTheDocument();
    expect(c.getByText("«NUDOS Y AMARRES»")).toBeInTheDocument();
    expect(c.getByRole("button", { name: /constancia\.pdf · pág\. 1/ })).toBeInTheDocument();
    expect(c.getByText("Coincide con la especialidad elegida")).toBeInTheDocument();
    expect(c.getByText("Se registrará al aprobar")).toBeInTheDocument();
    expect(c.getByText("14 mar 2025")).toBeInTheDocument();
    expect(c.getByText("Ana Pérez")).toBeInTheDocument();
  });

  it("says when the page does not match, and when it could not be read", () => {
    renderReview(batchOf([honor({ detected_name: "Cocina" }), klass({ detected_name: null })], { ocr_state: "failed" }));
    expect(card("Nudos y amarres").getByText("No coincide: confírmalo en la página")).toBeInTheDocument();
    expect(card("Orientador").getByText("No se pudo leer el texto de este archivo")).toBeInTheDocument();
    expect(screen.getByText("No se pudo leer el texto de este archivo. Compara con la imagen.")).toBeInTheDocument();
  });

  it("shows the class kind line with its club type and code", () => {
    renderReview(batchOf([klass()]));
    expect(card("Orientador").getByText("Clase de Conquistadores · CQ-04")).toBeInTheDocument();
  });

  it("tells that Guía Mayor advanced items are decided in Validación GM", () => {
    renderReview(batchOf([honor()], { institutional_item_count: 2 }));
    const note = screen.getByText(/de Guía Mayor avanzado o instructor/);
    expect(note).toHaveTextContent("Esta carga también trae 2 certificados");
    expect(within(note).getByRole("link", { name: "Validación GM" })).toHaveAttribute(
      "href",
      "/dashboard/institutional-certificate-requests",
    );
  });

  it("hides GM-02/GM-03 rows and counts them in the GM note", () => {
    renderReview(
      batchOf([honor(), klass({ item_id: "gm", class: { class_id: 9, name: "Avanzado", asset_code: "GM-02" } })]),
    );
    expect(screen.queryByRole("article", { name: "Avanzado" })).not.toBeInTheDocument();
    expect(screen.getByText(/Esta carga también trae 1 certificado/)).toBeInTheDocument();
  });
});

describe("CertificateBatchReview: notices", () => {
  it("explains AGE_BELOW_MINIMUM with the numbers and blocks the approval", () => {
    renderReview(
      batchOf([
        klass({
          approval_blockers: ["AGE_BELOW_MINIMUM"],
          approval_blocker_details: [{ code: "AGE_BELOW_MINIMUM", age_at_year_start: 11, minimum_age: 12 }],
        }),
      ]),
    );
    const c = card("Orientador");
    expect(c.getByText(/Con esta fecha, Sofía tenía 11 años al iniciar ese año; Orientador pide 12\./)).toBeInTheDocument();
    expect(c.getByText("No se puede aprobar.")).toBeInTheDocument();
    expect(c.getByRole("button", { name: "Aprobar" })).toBeDisabled();
    expect(c.queryByRole("button", { name: "Comentario" })).not.toBeInTheDocument();
    expect(c.getByRole("button", { name: "Devolver al miembro" })).toBeEnabled();
  });

  it("writes the age sentence without numbers when the details are absent", () => {
    renderReview(batchOf([klass({ approval_blockers: ["AGE_BELOW_MINIMUM"] })]));
    expect(card("Orientador").getByText(/no cumplía la edad mínima de Orientador al iniciar ese año/)).toBeInTheDocument();
  });

  it("links AUTHORIZATION_PENDING to Investiduras", () => {
    renderReview(
      batchOf([
        klass({
          approval_blockers: ["AUTHORIZATION_PENDING"],
          approval_blocker_details: [{ code: "AUTHORIZATION_PENDING", year_label: "2026-2027" }],
        }),
      ]),
    );
    const c = card("Orientador");
    expect(c.getByText(/No se puede aprobar todavía\./)).toBeInTheDocument();
    expect(c.getByText(/en trámite para 2026-2027/)).toBeInTheDocument();
    expect(c.getByRole("link", { name: "Investiduras" })).toHaveAttribute("href", "/dashboard/investiture-requests");
    expect(c.getByRole("button", { name: "Aprobar" })).toBeDisabled();
  });

  it("explains YEAR_NOT_FOUND with the date", () => {
    renderReview(batchOf([klass({ completed_at: "2016-10-15", approval_blockers: ["YEAR_NOT_FOUND"] })]));
    expect(
      card("Orientador").getByText(/No hay un año eclesiástico registrado que incluya el 15 oct 2016\./),
    ).toBeInTheDocument();
  });

  it("warns about an impossible date read from the page", () => {
    renderReview(batchOf([honor({ detected_date: "2052-08-30", completed_at: "2025-08-30" })]));
    expect(
      card("Nudos y amarres").getByText(
        /La lectura de la página dio 30 ago 2052, una fecha imposible\. Sofía puso 30 ago 2025: confírmala en la página\./,
      ),
    ).toBeInTheDocument();
  });

  it("tells that the operational enrollment will be invested", () => {
    renderReview(
      batchOf([
        klass({
          operational_reconciliation: {
            enrollment_id: 7,
            ecclesiastical_year_id: 3,
            ecclesiastical_year_label: "2025-2026",
            enrollment_date: "2025-03-01",
            investiture_status: "IN_PROGRESS",
            modified_at: "2026-12-01T00:00:00Z",
            record_kind: "operational",
          },
        }),
      ]),
    );
    expect(card("Orientador").getByText(/Su club ya inscribió a Sofía en Orientador 2025-2026\. Al aprobar, esa inscripción queda como investida/)).toBeInTheDocument();
  });

  it("tells what approving GM-01 does", () => {
    renderReview(batchOf([klass({ class: { class_id: 8, name: "Guía Mayor", asset_code: "GM-01" } })]));
    expect(
      card("Guía Mayor").getByText("Al aprobar, su inscripción en curso de Guía Mayor pasa a investida con la fecha del certificado."),
    ).toBeInTheDocument();
  });

  it("tells that the existing instructor is kept", () => {
    renderReview(batchOf([honor({ instructor_conflict: true })]));
    expect(
      card("Nudos y amarres").getByText("Ya tiene Nudos y amarres aprobada con otro instructor; se conservará el existente."),
    ).toBeInTheDocument();
  });

  it("shows a corrected row with who returned it and what it said before", () => {
    const events: CertificateBulkImportEvent[] = [
      {
        event_id: "e1",
        batch_id: "batch-1",
        item_id: "i1",
        action: "ITEM_REJECTED",
        comment: "La fecha no coincide.",
        performed_by: { user_id: "r", name: "Mateo Herrera" },
        created_at: "2026-12-03T10:00:00Z",
      },
    ];
    renderReview(
      batchOf(
        [
          honor({
            status: "RESUBMITTED",
            completed_at: "2023-09-30",
            last_correction: {
              at: "2026-12-14T10:00:00Z",
              changed_fields: ["completed_at"],
              previous: { completed_at: "2023-03-09" },
              previous_reason: "La fecha no coincide con el certificado.",
            },
          }),
        ],
        { events },
      ),
    );
    const c = card("Nudos y amarres");
    expect(c.getByText("Corregida y reenviada.")).toBeInTheDocument();
    expect(c.getByText(/Mateo Herrera la devolvió el 3 dic: «La fecha no coincide con el certificado\.»/)).toBeInTheDocument();
    expect(c.getByText(/Antes decía 9 mar 2023\./)).toBeInTheDocument();
    expect(c.getByText("(antes 9 mar 2023)")).toBeInTheDocument();
    expect(c.getByText("Corregida")).toBeInTheDocument();
  });
});

describe("CertificateBatchReview: decisions", () => {
  it("approves with no dialog and moves focus to the next card's primary action", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor(), klass()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Aprobar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(mockApproveItem).toHaveBeenCalledWith("batch-1", "i1", {}));
    expect(mockRefresh).toHaveBeenCalled();
    expect(toastMock.success).toHaveBeenCalledWith("Aprobada: Nudos y amarres. Ya cuenta en el perfil de Sofía.");
    await waitFor(() => expect(card("Orientador").getByRole("button", { name: "Aprobar" })).toHaveFocus());
    // The approved one moved to «Decididos».
    expect(screen.queryByRole("article", { name: "Nudos y amarres" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Decididos/ })).toBeInTheDocument();
  });

  it("sends the optional comment with the approval", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor(), klass()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Comentario" }));
    const field = card("Nudos y amarres").getByLabelText("Comentario (opcional)");
    expect(field).toHaveAttribute("maxlength", "1000");
    await user.type(field, "Todo en orden");
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(mockApproveItem).toHaveBeenCalledWith("batch-1", "i1", { comment: "Todo en orden" }));
  });

  it("passes the reconciliation when approving an operational enrollment", async () => {
    const user = userEvent.setup();
    renderReview(
      batchOf([
        klass({
          operational_reconciliation: {
            enrollment_id: 7,
            ecclesiastical_year_id: 3,
            enrollment_date: "2025-03-01",
            investiture_status: "IN_PROGRESS",
            modified_at: "2026-12-01T00:00:00Z",
            record_kind: "operational",
          },
        }),
      ]),
    );
    await user.click(card("Orientador").getByRole("button", { name: "Aprobar" }));
    await waitFor(() =>
      expect(mockApproveItem).toHaveBeenCalledWith("batch-1", "i2", {
        reconcile_enrollment_id: 7,
        expected_modified_at: "2026-12-01T00:00:00Z",
      }),
    );
  });

  it("closes the page with a banner and a link to the next upload after the last decision", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor({ item_id: "i1" }), klass({ status: "REJECTED", rejection_reason: "Foto borrosa" })]), {
      nextBatchId: "batch-2",
    });
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Aprobar" }));

    const banner = await screen.findByRole("status");
    await waitFor(() => expect(banner).toHaveFocus());
    expect(banner).toHaveTextContent("No queda nada por decidir en esta carga: 1 aprobado y 1 devuelto.");
    expect(banner).toHaveTextContent("Sofía ve el resultado en la app y puede corregir lo devuelto.");
    expect(within(banner).getByRole("link", { name: /Siguiente carga/ })).toHaveAttribute(
      "href",
      "/dashboard/certificate-bulk-imports/batch-2",
    );
  });

  it("omits the next-upload link when there is none", () => {
    renderReview(batchOf([honor({ status: "APPROVED" })]), { nextBatchId: null });
    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent("No queda nada por decidir en esta carga");
    expect(within(banner).queryByRole("link")).not.toBeInTheDocument();
  });

  it("opens an inline reason field to return a certificate, with a counter and quick reasons", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor(), klass()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));

    const c = card("Nudos y amarres");
    const field = c.getByLabelText("Motivo para Sofía");
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute("maxlength", "500");
    expect(c.getByText(/De 5 a 500 caracteres/)).toBeInTheDocument();
    expect(c.getAllByRole("button").map((b) => b.textContent)).toEqual(
      expect.arrayContaining([
        "La foto está cortada o borrosa",
        "La fecha no coincide con el certificado",
        "El certificado es de otra especialidad",
        "El certificado no tiene firma",
        "Devolver al miembro",
        "Cancelar",
      ]),
    );

    await user.click(c.getByRole("button", { name: "La fecha no coincide con el certificado" }));
    expect(field).toHaveValue("La fecha no coincide con el certificado.");
    await user.click(c.getByRole("button", { name: "El certificado no tiene firma" }));
    expect(field).toHaveValue("La fecha no coincide con el certificado. El certificado no tiene firma.");
  });

  it("asks for at least 5 characters before returning", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));
    await user.type(card("Nudos y amarres").getByLabelText("Motivo para Sofía"), "Mal");
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));

    expect(
      card("Nudos y amarres").getByText("Escribe un motivo de al menos 5 caracteres: el miembro lo necesita para corregir."),
    ).toBeInTheDocument();
    expect(mockRejectItem).not.toHaveBeenCalled();
  });

  it("returns the certificate with the reason and focuses the next card", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor(), klass()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));
    await user.type(card("Nudos y amarres").getByLabelText("Motivo para Sofía"), "Fecha ilegible");
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));

    await waitFor(() => expect(mockRejectItem).toHaveBeenCalledWith("batch-1", "i1", { reason: "Fecha ilegible" }));
    expect(toastMock.success).toHaveBeenCalledWith("Devuelta a Sofía: Nudos y amarres.");
    await waitFor(() => expect(card("Orientador").getByRole("button", { name: "Aprobar" })).toHaveFocus());
    const mini = screen.getByText("Nudos y amarres").closest("li") as HTMLElement;
    expect(mini).toHaveTextContent("«Fecha ilegible»");
    expect(mini).toHaveTextContent("Devuelta");
  });

  it("cancels the return and gives the focus back to the button", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Cancelar" }));
    expect(card("Nudos y amarres").queryByLabelText("Motivo para Sofía")).not.toBeInTheDocument();
    await waitFor(() => expect(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" })).toHaveFocus());
  });

  it("keeps the reason and offers a retry when the API fails", async () => {
    const user = userEvent.setup();
    mockRejectItem.mockRejectedValue(new ApiError("bad", 500, {}));
    renderReview(batchOf([honor()]));
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));
    await user.type(card("Nudos y amarres").getByLabelText("Motivo para Sofía"), "Fecha ilegible");
    await user.click(card("Nudos y amarres").getByRole("button", { name: "Devolver al miembro" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(card("Nudos y amarres").getByLabelText("Motivo para Sofía")).toHaveValue("Fecha ilegible");
  });

  it("explains a pending authorization found on approval and locks the button", async () => {
    const user = userEvent.setup();
    mockApproveItem.mockRejectedValue(new ApiError("pending", 409, { code: "CERTIFICATE_IMPORT_AUTHORIZATION_PENDING" }));
    renderReview(batchOf([klass()]));
    await user.click(card("Orientador").getByRole("button", { name: "Aprobar" }));
    expect(await card("Orientador").findByText(/en trámite\. Se decide cuando/)).toBeInTheDocument();
    expect(card("Orientador").getByRole("button", { name: "Aprobar" })).toBeDisabled();
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("shows no decision buttons without the capabilities", () => {
    access.approve = false;
    access.reject = false;
    renderReview(batchOf([honor()]));
    expect(card("Nudos y amarres").queryByRole("button", { name: "Aprobar" })).not.toBeInTheDocument();
    expect(card("Nudos y amarres").queryByRole("button", { name: "Devolver al miembro" })).not.toBeInTheDocument();
  });
});

describe("CertificateBatchReview: history", () => {
  const events: CertificateBulkImportEvent[] = [
    { event_id: "e0", batch_id: "batch-1", action: "DRAFT_CREATED", created_at: "2026-12-04T10:00:00Z" },
    { event_id: "e1", batch_id: "batch-1", action: "BATCH_SUBMITTED", created_at: "2026-12-05T10:00:00Z", performed_by: { user_id: "u1", name: "Sofía Ramos" } },
    { event_id: "e2", batch_id: "batch-1", item_id: "i1", action: "ITEM_APPROVED", comment: "Revisado con la lista", created_at: "2026-12-08T10:00:00Z", performed_by: { user_id: "r", name: "Mateo Herrera" } },
    { event_id: "e3", batch_id: "batch-1", item_id: "i2", action: "ITEM_REJECTED", comment: "Foto borrosa", created_at: "2026-12-09T10:00:00Z", performed_by: { user_id: "r", name: "Iván Torres" } },
    { event_id: "e4", batch_id: "batch-1", item_id: "i2", action: "ITEM_RESUBMITTED", created_at: "2026-12-10T10:00:00Z", performed_by: { user_id: "u1", name: "Sofía Ramos" } },
  ];

  it("lists the events newest first, in words, in a side sheet", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor({ status: "APPROVED" }), klass({ status: "RESUBMITTED" })], { events }));
    await user.click(screen.getByRole("button", { name: "Historial" }));

    const dialog = await screen.findByRole("dialog", { name: "Historial de la carga" });
    const entries = within(dialog).getAllByRole("listitem");
    expect(entries).toHaveLength(4);
    expect(entries[0]).toHaveTextContent("Sofía Ramos corrigió y reenvió Orientador.");
    expect(entries[0]).toHaveTextContent("10 dic");
    expect(entries[1]).toHaveTextContent("Iván Torres devolvió Orientador: «Foto borrosa»");
    expect(entries[2]).toHaveTextContent("Mateo Herrera aprobó Nudos y amarres. «Revisado con la lista»");
    expect(entries[3]).toHaveTextContent("Sofía Ramos envió la carga desde la app: 1 especialidad y 1 clase, 1 archivo.");
    expect(dialog.className).toMatch(/data-\[side=right\]:w-full/);
  });
});

describe("CertificateBatchReview: proof", () => {
  it("opens the page of the first open certificate and follows the page link", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor({ source_page: 1 }), klass({ source_page: 3 })]));
    expect((await screen.findByTestId("pdf-viewer")).getAttribute("data-page")).toBe("1");

    await user.click(card("Orientador").getByRole("button", { name: /pág\. 3/ }));
    await waitFor(() => expect(screen.getByTestId("pdf-viewer").getAttribute("data-page")).toBe("3"));
  });

  it("shows the certificate's page when its card is clicked", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor({ source_page: 1 }), klass({ source_page: 2 })]));
    await screen.findByTestId("pdf-viewer");
    await user.click(card("Orientador").getByText("Dice el certificado"));
    await waitFor(() => expect(screen.getByTestId("pdf-viewer").getAttribute("data-page")).toBe("2"));
  });

  it("pages through a PDF and shows one thumbnail per file", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor({ source_page: 1 }), klass({ source_page: 1, source_file_id: "file-b" })], { files: [PDF, PHOTO] }));
    await screen.findByTestId("pdf-viewer");
    const strip = screen.getByRole("list", { name: "Archivos de la carga" });
    expect(within(strip).getAllByRole("button")).toHaveLength(2);

    const region = screen.getByRole("region", { name: "Comprobante" });
    expect(within(region).getByText("pág. 1 de 3")).toBeInTheDocument();
    await user.click(within(region).getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(screen.getByTestId("pdf-viewer").getAttribute("data-page")).toBe("2"));
    expect(within(region).getByRole("button", { name: "Página anterior" })).toBeEnabled();

    await user.click(within(strip).getByRole("button", { name: /IMG_3301\.jpg/ }));
    expect(await within(region).findByRole("img", { name: "IMG_3301.jpg" })).toHaveAttribute("src", "https://r2.test/file-b");
  });

  it("zooms the page in a dialog", async () => {
    const user = userEvent.setup();
    renderReview(batchOf([honor()]));
    await screen.findByTestId("pdf-viewer");
    await user.click(screen.getByRole("button", { name: "Ampliar la página" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/constancia\.pdf · página 1 de 3/)).toBeInTheDocument();
    expect(within(dialog).getByTestId("pdf-viewer")).toBeInTheDocument();
  });

  it("shows an error with retry when the file link cannot be fetched", async () => {
    mockDownload.mockRejectedValueOnce(new Error("boom"));
    renderReview(batchOf([honor()]));
    expect(await screen.findByText("Comprobante no disponible")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reintentar/i })).toBeInTheDocument();
  });
});

describe("CertificateBatchReview: languages", () => {
  it.each(["en", "fr", "pt-BR"] as const)("renders cards, notices and the banner in %s", (locale) => {
    renderReview(
      batchOf([klass({ approval_blockers: ["AGE_BELOW_MINIMUM"] }), honor({ item_id: "i9", status: "APPROVED" })]),
      {},
      locale,
    );
    expect(screen.getByRole("article")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/certificate_bulk_imports\./);
  });
});
