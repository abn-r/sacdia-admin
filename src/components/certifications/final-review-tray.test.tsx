import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { FinalTrayItem } from "@/lib/api/certification-reviews";
import { toast } from "sonner";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Radix menus need these in jsdom.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

const mockGetFinalTray = vi.fn();
const mockApproveCloseoutEvidence = vi.fn();
const mockRequestCloseoutChanges = vi.fn();
const mockCertify = vi.fn();
const mockGetCloseoutEvidenceDownload = vi.fn();
const mockPermissions = new Set<string>();
const mockRoles = new Set<string>();

vi.mock("@/lib/api/certification-reviews", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/certification-reviews")>();
  return {
    ...original,
    getFinalTray: (...args: unknown[]) => mockGetFinalTray(...args),
    approveCloseoutEvidence: (...args: unknown[]) =>
      mockApproveCloseoutEvidence(...args),
    requestCloseoutChanges: (...args: unknown[]) =>
      mockRequestCloseoutChanges(...args),
    certify: (...args: unknown[]) => mockCertify(...args),
    getCloseoutEvidenceDownload: (...args: unknown[]) =>
      mockGetCloseoutEvidenceDownload(...args),
  };
});

vi.mock("@/lib/auth/use-permissions", () => ({
  usePermissions: () => ({
    can: (permission: string) => mockPermissions.has(permission),
    canAny: () => false,
    canAll: () => false,
    isSuperAdmin: false,
    hasCapability: () => false,
    permissions: mockPermissions,
    capabilities: new Set<string>(),
    roles: mockRoles,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

import { FinalReviewTray } from "@/components/certifications/final-review-tray";

const SUBMITTED_ITEM: FinalTrayItem = {
  enrollment_id: 42,
  certification_id: 1,
  certification_name: "Capacitación básica",
  status: "SUBMITTED_FOR_FINAL_REVIEW",
  submitted_at: "2026-01-02T00:00:00.000Z",
  participant: {
    user_id: "user-1",
    name: "Ana",
    paternal_last_name: "López",
  },
  closeout_evidence: {
    closeout_evidence_id: 7,
    review_status: "SUBMITTED",
    upload_status: "CONFIRMED",
    original_filename: "junta.pdf",
    mime_type: "application/pdf",
  },
};

const APPROVED_ITEM: FinalTrayItem = {
  ...SUBMITTED_ITEM,
  enrollment_id: 43,
  status: "APPROVED",
  closeout_evidence: {
    closeout_evidence_id: 8,
    review_status: "APPROVED",
    upload_status: "CONFIRMED",
    original_filename: "junta-ok.pdf",
    mime_type: "application/pdf",
  },
};

function renderTray() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <FinalReviewTray />
    </NextIntlClientProvider>,
  );
}

describe("FinalReviewTray", () => {
  const openSpy = vi.fn();

  beforeEach(() => {
    mockGetFinalTray.mockReset();
    mockApproveCloseoutEvidence.mockReset();
    mockRequestCloseoutChanges.mockReset();
    mockCertify.mockReset();
    mockGetCloseoutEvidenceDownload.mockReset();
    mockPermissions.clear();
    mockRoles.clear();
    mockPermissions.add("certifications:review");
    mockPermissions.add("certifications:certify");
    mockRoles.add("admin");
    vi.mocked(toast.error).mockReset();
    vi.mocked(toast.success).mockReset();
    mockGetFinalTray.mockResolvedValue([SUBMITTED_ITEM, APPROVED_ITEM]);
    mockApproveCloseoutEvidence.mockResolvedValue({
      enrollment_id: 42,
      status: "APPROVED",
    });
    mockRequestCloseoutChanges.mockResolvedValue({
      enrollment_id: 42,
      status: "CHANGES_REQUESTED",
    });
    mockCertify.mockResolvedValue({
      enrollment_id: 43,
      status: "CERTIFIED",
      already_certified: false,
    });
    mockGetCloseoutEvidenceDownload.mockResolvedValue({
      url: "https://signed.example/junta.pdf",
      expires_in: 900,
      original_filename: "junta.pdf",
      mime_type: "application/pdf",
    });
    openSpy.mockReset();
    vi.stubGlobal("open", openSpy);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the Enviada column with the age, never late (no deadline)", async () => {
    renderTray();
    expect((await screen.findAllByText("Ana López")).length).toBeGreaterThan(0);
    expect(screen.getByRole("columnheader", { name: "Enviada" })).toBeInTheDocument();
    expect(screen.getAllByText(/^Hace \d+ d/).length).toBeGreaterThan(0);
    expect(document.querySelector("[data-late]")).toBeNull();
  });

  it("renders closeout rows and requests signed URL from the row menu", async () => {
    const user = userEvent.setup();
    renderTray();

    expect((await screen.findAllByText("Ana López")).length).toBeGreaterThan(0);
    expect(mockGetCloseoutEvidenceDownload).not.toHaveBeenCalled();

    await user.click(
      screen.getAllByRole("button", { name: "Acciones de Ana López · Capacitación básica" })[0]!,
    );
    await user.click(await screen.findByRole("menuitem", { name: "Ver" }));

    await waitFor(() => {
      expect(mockGetCloseoutEvidenceDownload).toHaveBeenCalledWith(42);
    });
    expect(openSpy).toHaveBeenCalledWith(
      "https://signed.example/junta.pdf",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("approves closeout evidence for SUBMITTED_FOR_FINAL_REVIEW rows", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findAllByText("Ana López");

    await user.click(
      screen.getByRole("button", { name: "Aprobar comprobante" }),
    );

    await waitFor(() => {
      expect(mockApproveCloseoutEvidence).toHaveBeenCalledWith(42);
    });
    expect(toast.success).toHaveBeenCalled();
  });

  it("requires a comment before returning a closeout", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findAllByText("Ana López");

    await user.click(screen.getByRole("button", { name: "Devolver" }));
    const dialog = await screen.findByRole("alertdialog");
    const submit = within(dialog).getByRole("button", { name: "Devolver" });
    expect(submit).toBeDisabled();

    await user.type(
      within(dialog).getByLabelText("Comentario"),
      "Falta firma del director",
    );
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() => {
      expect(mockRequestCloseoutChanges).toHaveBeenCalledWith(
        42,
        "Falta firma del director",
      );
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  it("shows Certificar only with certifications:certify on APPROVED rows and confirms", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findAllByText("Ana López");

    expect(screen.getByRole("button", { name: "Certificar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Certificar" }));
    expect(
      await screen.findByText("Confirmar certificación"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sí, certificar" }));

    await waitFor(() => {
      expect(mockCertify).toHaveBeenCalledWith(43);
    });
  });

  it("hides Certificar when the user lacks certifications:certify", async () => {
    mockPermissions.delete("certifications:certify");
    renderTray();
    await screen.findAllByText("Ana López");
    expect(screen.queryByRole("button", { name: "Certificar" })).toBeNull();
  });
});
