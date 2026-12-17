import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import ptBR from "../../../messages/pt-BR.json";
import { ApiError } from "@/lib/api/client";

const mockApprove = vi.hoisted(() => vi.fn());
const mockReject = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/institutional-certificate-requests", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/institutional-certificate-requests")>();
  return {
    ...original,
    approveInstitutionalCertificateRequest: (...args: unknown[]) => mockApprove(...args),
    rejectInstitutionalCertificateRequest: (...args: unknown[]) => mockReject(...args),
  };
});

vi.mock("sonner", () => ({
  toast: { success: (message: string) => mockToastSuccess(message), error: vi.fn() },
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

import { InstitutionalCertificateRequestActionDialog } from "@/components/institutional-certificate-requests/institutional-certificate-request-action-dialog";
import { DECISION_ERRORS } from "@/components/institutional-certificate-requests/institutional-request-errors";
import { pendingRequest } from "@/components/institutional-certificate-requests/institutional-request-fixtures";

function apiError(code: string, status = 409) {
  return new ApiError("backend text", status, { code });
}

function renderDialog(
  props: Partial<React.ComponentProps<typeof InstitutionalCertificateRequestActionDialog>> = {},
  messages: Record<string, unknown> = es,
  locale = "es",
) {
  const onOpenChange = vi.fn();
  const onSuccess = vi.fn();
  const onReload = vi.fn();
  const onRejectInstead = vi.fn();
  render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <InstitutionalCertificateRequestActionDialog
        open
        action="reject"
        request={{ ...pendingRequest, revision: 1 }}
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
        onReload={onReload}
        onRejectInstead={onRejectInstead}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { onOpenChange, onSuccess, onReload, onRejectInstead };
}

describe("InstitutionalCertificateRequestActionDialog", () => {
  beforeEach(() => {
    mockApprove.mockResolvedValue({ status: "APPROVED" });
    mockReject.mockResolvedValue({ status: "REJECTED" });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  describe("rejection", () => {
    it("summarises the request and offers the four quick reasons", () => {
      renderDialog();
      expect(screen.getByRole("heading", { name: "Rechazar solicitud" })).toBeInTheDocument();
      expect(screen.getByText("Mateo Herrera Solís")).toBeInTheDocument();
      expect(screen.getByText("Guía Mayor Avanzado · certificado del 24 nov 2018")).toBeInTheDocument();
      const quick = screen.getByRole("group", { name: "Motivos rápidos" });
      for (const label of ["Ilegible o cortado", "Otra clase", "Fecha distinta", "Otro nombre"]) {
        expect(quick).toHaveTextContent(label);
      }
    });

    it("writes the reason of a quick button into the field", async () => {
      const user = userEvent.setup();
      renderDialog();
      await user.click(screen.getByRole("button", { name: "Otra clase" }));
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveValue(
        "El documento no es el certificado de Guía Mayor Avanzado.",
      );
      await user.click(screen.getByRole("button", { name: "Fecha distinta" }));
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveValue(
        "La fecha registrada (24 nov 2018) no coincide con la del certificado. Corrígela y envíala otra vez.",
      );
      await user.click(screen.getByRole("button", { name: "Otro nombre" }));
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveValue(
        "El nombre del certificado no coincide con Mateo Herrera Solís.",
      );
    });

    it("starts with the reason the cotejo wrote", () => {
      renderDialog({ initialReason: "No se ven las firmas o el sello del Campo." });
      expect(screen.getByLabelText("Motivo del rechazo")).toHaveValue("No se ven las firmas o el sello del Campo.");
    });

    it("does not send an empty or too short reason and says why, with the counter", async () => {
      const user = userEvent.setup();
      renderDialog();
      await user.click(screen.getByRole("button", { name: "Rechazar" }));
      expect(await screen.findByText(/Escribe el motivo: entre 5 y 500 caracteres\. Mateo lo va a leer\./)).toBeInTheDocument();
      expect(mockReject).not.toHaveBeenCalled();

      await user.type(screen.getByLabelText("Motivo del rechazo"), "  abcd  ");
      expect(screen.getByText("8/500")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Rechazar" }));
      expect(await screen.findByText(/Escribe el motivo/)).toBeInTheDocument();
      expect(mockReject).not.toHaveBeenCalled();
    });

    it("says when a written reason is longer than 500 characters", async () => {
      const user = userEvent.setup();
      renderDialog({ initialReason: "x".repeat(520) });
      await user.click(screen.getByRole("button", { name: "Rechazar" }));
      expect(await screen.findByText("El motivo no puede pasar de 500 caracteres. Acórtalo para enviarlo.")).toBeInTheDocument();
      expect(mockReject).not.toHaveBeenCalled();
    });

    it("sends the trimmed reason with the revision, then a toast and onSuccess", async () => {
      const user = userEvent.setup();
      const { onSuccess } = renderDialog();
      await user.type(screen.getByLabelText("Motivo del rechazo"), "  Comprobante ilegible  ");
      await user.click(screen.getByRole("button", { name: "Rechazar" }));
      await waitFor(() =>
        expect(mockReject).toHaveBeenCalledWith(pendingRequest.request_id, {
          expected_revision: 1,
          reason: "Comprobante ilegible",
        }),
      );
      expect(mockToastSuccess).toHaveBeenCalledWith("Solicitud de Mateo Herrera rechazada.");
      expect(onSuccess).toHaveBeenCalledOnce();
      expect(mockApprove).not.toHaveBeenCalled();
    });
  });

  describe("validation", () => {
    it("says what validating does and sends the optional comment", async () => {
      const user = userEvent.setup();
      const { onSuccess } = renderDialog({ action: "approve" });
      expect(screen.getByRole("heading", { name: "Validar certificado" })).toBeInTheDocument();
      expect(
        screen.getByText(
          "Queda registrado el certificado de Guía Mayor Avanzado de Mateo Herrera, del 24 nov 2018. No crea inscripción a la clase ni investidura.",
        ),
      ).toBeInTheDocument();
      await user.type(screen.getByLabelText(/Comentario/), "  Firma legible  ");
      expect(screen.getByText("17 / 1000")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      await waitFor(() =>
        expect(mockApprove).toHaveBeenCalledWith(pendingRequest.request_id, {
          expected_revision: 1,
          comment: "Firma legible",
        }),
      );
      expect(mockToastSuccess).toHaveBeenCalledWith("Certificado de Mateo Herrera validado.");
      expect(onSuccess).toHaveBeenCalledOnce();
    });

    it("validates without a comment and does not send an empty one", async () => {
      const user = userEvent.setup();
      renderDialog({ action: "approve" });
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      await waitFor(() =>
        expect(mockApprove).toHaveBeenCalledWith(pendingRequest.request_id, {
          expected_revision: 1,
          comment: undefined,
        }),
      );
    });

    it("caps the comment at 1000 characters", () => {
      renderDialog({ action: "approve" });
      expect(screen.getByLabelText(/Comentario/)).toHaveAttribute("maxlength", "1000");
      fireEvent.change(screen.getByLabelText(/Comentario/), { target: { value: "a".repeat(1000) } });
      expect(screen.getByText("1000 / 1000")).toBeInTheDocument();
    });
  });

  describe("errors", () => {
    async function failWith(code: string, action: "approve" | "reject" = "approve", extra = {}) {
      const user = userEvent.setup();
      (action === "approve" ? mockApprove : mockReject).mockRejectedValueOnce(apiError(code));
      const handlers = renderDialog({ action, initialReason: "Motivo de prueba", ...extra });
      await user.click(screen.getByRole("button", { name: action === "approve" ? "Validar certificado" : "Rechazar" }));
      return { user, ...handlers, alert: await screen.findByRole("alert") };
    }

    const PHRASES: Record<string, RegExp> = {
      CERTIFICATE_IMPORT_BIRTHDAY_REQUIRED: /Falta la fecha de nacimiento completa de Mateo/,
      CERTIFICATE_IMPORT_DATE_REQUIRED: /no trae la fecha del certificado/,
      CERTIFICATE_IMPORT_CLASS_MINIMUM_AGE_REQUIRED: /no tiene edad mínima en el catálogo/,
      CERTIFICATE_IMPORT_AGE_BELOW_MINIMUM: /no tenía la edad mínima de la clase/,
      CERTIFICATE_IMPORT_YEAR_NOT_FOUND: /no cae en ningún año eclesiástico/,
      CERTIFICATE_IMPORT_YEAR_AMBIGUOUS: /cae en más de un año eclesiástico/,
      CERTIFICATE_IMPORT_AUTHORIZATION_PENDING: /solicitud de investidura pendiente en ese año/,
      CERTIFICATE_IMPORT_REVISION_CONFLICT: /Otra persona cambió esta solicitud/,
      CERTIFICATE_IMPORT_DECISION_IMMUTABLE: /ya tiene una decisión final/,
      CERTIFICATE_IMPORT_INSTITUTIONAL_SELF_REVIEW: /No puedes decidir tu propia solicitud/,
      CERTIFICATE_IMPORT_INSTITUTIONAL_FORBIDDEN: /no tiene acceso para decidir/,
      CERTIFICATE_IMPORT_FILE_NOT_CONFIRMED: /no terminó de subirse/,
      CERTIFICATE_IMPORT_STATUS_INVALID: /ya no está por validar/,
      CERTIFICATE_IMPORT_REQUEST_NOT_FOUND: /ya no existe/,
      CERTIFICATE_IMPORT_REJECTION_REASON_REQUIRED: /El rechazo necesita un motivo/,
      CERTIFICATE_IMPORT_CATALOG_NOT_FOUND: /no se encontró en el catálogo/,
    };

    it.each(Object.keys(DECISION_ERRORS))("gives %s its own phrase, never the backend text or a generic one", async (code) => {
      const { alert } = await failWith(code);
      expect(alert).toHaveTextContent(PHRASES[code] ?? /^$/);
      expect(alert).not.toHaveTextContent("backend text");
      expect(alert).not.toHaveTextContent("No se pudo completar la acción");
      // The dialog stays open so the reviewer can act.
      expect(screen.getByRole("heading", { name: "Validar certificado" })).toBeInTheDocument();
    });

    it("reads the code of a plain exception from its message string too", async () => {
      const user = userEvent.setup();
      mockApprove.mockRejectedValueOnce(
        new ApiError("CERTIFICATE_IMPORT_REVISION_CONFLICT", 409, {
          status: "error",
          statusCode: 409,
          message: "CERTIFICATE_IMPORT_REVISION_CONFLICT",
        }),
      );
      renderDialog({ action: "approve" });
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(/Otra persona cambió esta solicitud/);
      expect(screen.getByRole("button", { name: "Recargar la solicitud" })).toBeInTheDocument();
    });

    it("reads the code of a plain exception from details.message in development bodies", async () => {
      const user = userEvent.setup();
      mockApprove.mockRejectedValueOnce(
        new ApiError("Forbidden", 403, { message: "Forbidden", details: { message: "CERTIFICATE_IMPORT_INSTITUTIONAL_SELF_REVIEW" } }),
      );
      renderDialog({ action: "approve" });
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(/No puedes decidir tu propia solicitud/);
    });

    it("puts the age and the minimum in the phrase when the body carries them", async () => {
      const user = userEvent.setup();
      mockApprove.mockRejectedValueOnce(
        new ApiError("msg", 400, { code: "CERTIFICATE_IMPORT_AGE_BELOW_MINIMUM", details: { age: 16, minimumAge: 18 } }),
      );
      renderDialog({ action: "approve" });
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Mateo tenía 16 años al inicio del año de este certificado y la clase pide 18 como mínimo.",
      );
    });

    it("covers every code with a phrase in the test table", () => {
      expect(Object.keys(PHRASES).sort()).toEqual(Object.keys(DECISION_ERRORS).sort());
    });

    it("reloads the request when it was changed under the reviewer", async () => {
      const { user, onReload } = await failWith("CERTIFICATE_IMPORT_REVISION_CONFLICT");
      await user.click(screen.getByRole("button", { name: "Recargar la solicitud" }));
      expect(onReload).toHaveBeenCalledOnce();
    });

    it("reloads when the decision is already final", async () => {
      const { user, onReload } = await failWith("CERTIFICATE_IMPORT_DECISION_IMMUTABLE");
      await user.click(screen.getByRole("button", { name: "Recargar la solicitud" }));
      expect(onReload).toHaveBeenCalledOnce();
    });

    it("offers to reject with the reason written when the date is missing", async () => {
      const { user, onRejectInstead } = await failWith("CERTIFICATE_IMPORT_DATE_REQUIRED");
      await user.click(screen.getByRole("button", { name: "Rechazar con este motivo…" }));
      expect(onRejectInstead).toHaveBeenCalledWith(
        "La solicitud no trae la fecha del certificado. Escríbela y envíala otra vez.",
      );
    });

    it("offers to reject with the reason written when the age does not reach the minimum", async () => {
      const { user, onRejectInstead } = await failWith("CERTIFICATE_IMPORT_AGE_BELOW_MINIMUM");
      await user.click(screen.getByRole("button", { name: "Rechazar con este motivo…" }));
      expect(onRejectInstead).toHaveBeenCalledWith(
        "La edad que tenía la persona al inicio de ese año no alcanza el mínimo de la clase.",
      );
    });

    it("sends the reviewer to the profile when the birthday is missing", async () => {
      await failWith("CERTIFICATE_IMPORT_BIRTHDAY_REQUIRED");
      expect(screen.getByRole("link", { name: "Abrir el perfil" })).toHaveAttribute("href", "/dashboard/users/user-1");
    });

    it("says what to do about a pending authorization, without a way out button", async () => {
      await failWith("CERTIFICATE_IMPORT_AUTHORIZATION_PENDING");
      expect(screen.queryByRole("button", { name: "Recargar la solicitud" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Rechazar con este motivo…" })).not.toBeInTheDocument();
    });

    it("shows the same phrases when the rejection fails", async () => {
      const { alert } = await failWith("CERTIFICATE_IMPORT_REVISION_CONFLICT", "reject");
      expect(alert).toHaveTextContent(/Otra persona cambió esta solicitud/);
    });

    it("falls back to the panel wording of the status for a code it does not know", async () => {
      const user = userEvent.setup();
      mockApprove.mockRejectedValueOnce(new ApiError("Servidor en mantenimiento", 503, { code: "SOMETHING_NEW" }));
      renderDialog({ action: "approve" });
      await user.click(screen.getByRole("button", { name: "Validar certificado" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("El servicio no está disponible temporalmente");
    });
  });

  it("words the dialog in every locale the panel has", () => {
    for (const [messages, locale, title] of [
      [en, "en", "Reject request"],
      [fr, "fr", "Refuser la demande"],
      [ptBR, "pt-BR", "Rejeitar solicitação"],
    ] as const) {
      const { unmount } = render(
        <NextIntlClientProvider locale={locale} messages={messages}>
          <InstitutionalCertificateRequestActionDialog
            open
            action="reject"
            request={pendingRequest}
            onOpenChange={vi.fn()}
            onSuccess={vi.fn()}
          />
        </NextIntlClientProvider>,
      );
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
      unmount();
    }
  });
});
