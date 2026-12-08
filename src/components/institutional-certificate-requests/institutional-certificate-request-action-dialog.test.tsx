import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";

// ─── API mocks ────────────────────────────────────────────────────────────────

const mockApprove = vi.fn();
const mockReject = vi.fn();

vi.mock("@/lib/api/institutional-certificate-requests", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/institutional-certificate-requests")>();
  return {
    ...original,
    approveInstitutionalCertificateRequest: (...args: unknown[]) => mockApprove(...args),
    rejectInstitutionalCertificateRequest: (...args: unknown[]) => mockReject(...args),
  };
});

// ─── Toast mock ───────────────────────────────────────────────────────────────

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}));

// ─── Browser API stubs ───────────────────────────────────────────────────────

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// ─── Import after mocks ───────────────────────────────────────────────────────

import { InstitutionalCertificateRequestActionDialog } from "@/components/institutional-certificate-requests/institutional-certificate-request-action-dialog";

// ─── Helper ───────────────────────────────────────────────────────────────────

function renderDialog(
  props: Partial<
    React.ComponentProps<typeof InstitutionalCertificateRequestActionDialog>
  > = {},
) {
  const onOpenChange = vi.fn();
  const onSuccess = vi.fn();

  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <InstitutionalCertificateRequestActionDialog
        open
        action="reject"
        requestId="req-1"
        currentRevision={1}
        title="Rechazar validación"
        description="Esta solicitud será rechazada."
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
        {...props}
      />
    </NextIntlClientProvider>,
  );

  return { onOpenChange, onSuccess };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("InstitutionalCertificateRequestActionDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApprove.mockResolvedValue({ status: "APPROVED", enrollment_created: false });
    mockReject.mockResolvedValue({ status: "REJECTED", enrollment_created: false });
  });

  afterEach(() => cleanup());

  describe("rejection", () => {
    it("does not submit when reason is empty", async () => {
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole("button", { name: /rechazar/i }));

      expect(
        await screen.findByText(/escribe al menos 5 caracteres/i),
      ).toBeInTheDocument();
      expect(mockReject).not.toHaveBeenCalled();
    });

    it("refuses a 4-character or whitespace-padded reason and shows the counter", async () => {
      const user = userEvent.setup();
      renderDialog();

      await user.type(screen.getByLabelText(/motivo/i), "  abcd  ");
      expect(screen.getByText("8/500")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /rechazar/i }));

      expect(await screen.findByText(/escribe al menos 5 caracteres/i)).toBeInTheDocument();
      expect(mockReject).not.toHaveBeenCalled();
    });

    it("calls reject with trimmed reason and expected_revision", async () => {
      const user = userEvent.setup();
      const { onSuccess } = renderDialog();

      await user.type(
        screen.getByLabelText(/motivo de rechazo/i),
        "  Comprobante ilegible  ",
      );
      await user.click(screen.getByRole("button", { name: /rechazar/i }));

      await waitFor(() => {
        expect(mockReject).toHaveBeenCalledWith("req-1", {
          expected_revision: 1,
          reason: "Comprobante ilegible",
        });
      });
      expect(onSuccess).toHaveBeenCalledOnce();
    });
  });

  describe("approval", () => {
    it("calls approve with expected_revision and no enrollment_created message", async () => {
      const user = userEvent.setup();
      const { onSuccess } = renderDialog({
        action: "approve",
        title: "Aprobar validación",
        description: "Confirma la validación institucional.",
      });

      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      await waitFor(() => {
        expect(mockApprove).toHaveBeenCalledWith("req-1", {
          expected_revision: 1,
        });
      });

      // Success toast must say "validación institucional aprobada", NOT "clase registrada"
      const successCall = mockToastSuccess.mock.calls[0]?.[0] as string | undefined;
      expect(successCall).toBeTruthy();
      expect(String(successCall).toLowerCase()).not.toContain("clase registrada");
      expect(String(successCall).toLowerCase()).not.toContain("inscripción creada");

      expect(onSuccess).toHaveBeenCalledOnce();
    });

    it("passes optional comment when provided", async () => {
      const user = userEvent.setup();
      renderDialog({
        action: "approve",
        title: "Aprobar validación",
        description: "Confirma la validación.",
      });

      await user.type(
        screen.getByLabelText(/comentario/i),
        "Revisado contra registro físico",
      );
      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      await waitFor(() => {
        expect(mockApprove).toHaveBeenCalledWith("req-1", {
          expected_revision: 1,
          comment: "Revisado contra registro físico",
        });
      });
    });
  });

  describe("revision conflict", () => {
    it("shows conflict error inline and does not call onSuccess", async () => {
      const user = userEvent.setup();
      // The backend sends the code apart; its message is already translated.
      mockApprove.mockRejectedValue(
        new ApiError("La solicitud cambió.", 409, {
          code: "CERTIFICATE_IMPORT_REVISION_CONFLICT",
          message: "La solicitud cambió.",
        }),
      );
      const { onSuccess } = renderDialog({
        action: "approve",
        title: "Aprobar",
        description: "Desc.",
      });

      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      expect(
        await screen.findByText(/fue modificada por otro revisor/i),
      ).toBeInTheDocument();
      expect(mockToastSuccess).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
    });
  });

  describe("approval blocked by the backend", () => {
    function rejectApprove(code: string, message: string) {
      mockApprove.mockRejectedValue(
        new ApiError(message, 400, { code, message }),
      );
    }

    it("explains a missing date of birth inside the dialog and keeps it open", async () => {
      const user = userEvent.setup();
      rejectApprove(
        "CERTIFICATE_IMPORT_BIRTHDAY_REQUIRED",
        "Falta la fecha de nacimiento completa. No se puede acreditar la clase.",
      );
      const { onSuccess, onOpenChange } = renderDialog({
        action: "approve",
        title: "Aprobar",
        description: "Desc.",
      });

      await user.type(screen.getByRole("textbox"), "Revisado");
      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(/agregarla en su perfil/i);
      expect(screen.getByRole("textbox")).toHaveValue("Revisado");
      expect(mockToastError).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it("explains a class without a minimum age", async () => {
      const user = userEvent.setup();
      rejectApprove("CERTIFICATE_IMPORT_CLASS_MINIMUM_AGE_REQUIRED", "x");
      renderDialog({ action: "approve", title: "Aprobar", description: "Desc." });

      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(/catálogo de clases/i);
    });

    it("shows the backend's own message for a code it does not explain", async () => {
      const user = userEvent.setup();
      rejectApprove(
        "CERTIFICATE_IMPORT_AGE_BELOW_MINIMUM",
        "Al inicio del año eclesiástico la persona tenía 9 años y la clase exige 10.",
      );
      renderDialog({ action: "approve", title: "Aprobar", description: "Desc." });

      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(/tenía 9 años/i);
      expect(mockToastError).not.toHaveBeenCalled();
    });

    it("clears the error when the dialog is retried successfully", async () => {
      const user = userEvent.setup();
      rejectApprove("CERTIFICATE_IMPORT_DATE_REQUIRED", "x");
      const { onSuccess } = renderDialog({
        action: "approve",
        title: "Aprobar",
        description: "Desc.",
      });

      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));
      expect(await screen.findByRole("alert")).toHaveTextContent(/fecha del certificado/i);

      mockApprove.mockResolvedValueOnce({ status: "APPROVED" });
      await user.click(screen.getByRole("button", { name: /aprobar validación/i }));

      await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });
});
