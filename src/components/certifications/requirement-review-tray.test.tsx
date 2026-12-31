import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  cleanup,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { TrayItem } from "@/lib/api/certification-reviews";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Radix Select needs these in jsdom.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

const mockGetRequirementTray = vi.fn();
const mockGetRequirementDetail = vi.fn();
const mockApproveRequirement = vi.fn();
const mockRequestRequirementChanges = vi.fn();
const mockGetRequirementEvidenceDownload = vi.fn();

// The detail sheet gates approve / request-changes through the screen catalog
// (`certifications-reviews`), which reads the session via useAuth.
vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "reviewer-1",
      email: "reviewer@example.com",
      roles: ["director-lf"],
      authorization: {
        grants: { global_roles: [{ role_name: "director-lf" }] },
        effective: { permissions: ["certifications:review"] },
      },
    },
  }),
}));

vi.mock("@/lib/api/certification-reviews", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/certification-reviews")>();
  return {
    ...original,
    getRequirementTray: (...args: unknown[]) => mockGetRequirementTray(...args),
    getRequirementDetail: (...args: unknown[]) =>
      mockGetRequirementDetail(...args),
    approveRequirement: (...args: unknown[]) => mockApproveRequirement(...args),
    requestRequirementChanges: (...args: unknown[]) =>
      mockRequestRequirementChanges(...args),
    getRequirementEvidenceDownload: (...args: unknown[]) =>
      mockGetRequirementEvidenceDownload(...args),
  };
});

const navReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: navReplace }),
  usePathname: () => "/dashboard/certifications/reviews",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

import { RequirementReviewTray } from "@/components/certifications/requirement-review-tray";

const STUB_ITEM: TrayItem = {
  progress_id: 1000,
  enrollment_id: 42,
  certification_id: 1,
  certification_name: "Capacitación básica",
  module_id: 10,
  module_name: "Módulo 1",
  section_id: 20,
  section_name: "Sección 1",
  status: "SUBMITTED",
  submitted_at: "2026-01-02T00:00:00.000Z",
  participant: {
    user_id: "user-1",
    name: "Ana",
    paternal_last_name: "López",
  },
};

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();
const OLDER: TrayItem = {
  ...STUB_ITEM,
  progress_id: 1001,
  section_name: "Sección 2",
  submitted_at: daysAgo(30),
  participant: { user_id: "user-2", name: "Bruno", paternal_last_name: "Salas" },
};
const NEWER: TrayItem = {
  ...STUB_ITEM,
  progress_id: 1002,
  section_name: "Sección 3",
  submitted_at: daysAgo(1),
  participant: { user_id: "user-3", name: "Carla", paternal_last_name: "Vega" },
};

function renderTray() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <RequirementReviewTray />
    </NextIntlClientProvider>,
  );
}

describe("RequirementReviewTray", () => {
  beforeEach(() => {
    mockGetRequirementTray.mockReset();
    mockGetRequirementDetail.mockReset();
    mockApproveRequirement.mockReset();
    mockRequestRequirementChanges.mockReset();
    mockGetRequirementEvidenceDownload.mockReset();
    mockGetRequirementTray.mockResolvedValue([STUB_ITEM]);
    mockGetRequirementDetail.mockResolvedValue({
      ...STUB_ITEM,
      lock_version: 3,
      components: [],
      history: [],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("loads SUBMITTED tray by default and renders participant rows", async () => {
    renderTray();

    await waitFor(() => {
      expect(mockGetRequirementTray).toHaveBeenCalledWith("SUBMITTED");
    });
    expect(await screen.findByText("Ana López")).toBeInTheDocument();
    expect(screen.getByText("Capacitación básica")).toBeInTheDocument();
    expect(screen.getByText("Sección 1")).toBeInTheDocument();
  });

  it("refetches when the status filter changes", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findByText("Ana López");

    await user.click(screen.getByRole("combobox", { name: "Estado" }));
    await user.click(await screen.findByRole("option", { name: "Aprobado" }));

    await waitFor(() => {
      expect(mockGetRequirementTray).toHaveBeenCalledWith("APPROVED");
    });
  });

  it("opens the detail sheet when Revisar is clicked", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findByText("Ana López");

    await user.click(screen.getByRole("button", { name: "Revisar" }));

    await waitFor(() => {
      expect(mockGetRequirementDetail).toHaveBeenCalledWith(1000);
    });
    expect(await screen.findByRole("dialog")).toHaveTextContent("Sección 1");
  });
});

describe("RequirementReviewTray queue behaviour", () => {
  beforeEach(() => {
    navReplace.mockReset();
    mockGetRequirementTray.mockReset();
    mockGetRequirementDetail.mockReset();
    mockGetRequirementTray.mockResolvedValue([NEWER, OLDER]);
    mockGetRequirementDetail.mockImplementation((id: number) =>
      Promise.resolve({
        ...(id === 1001 ? OLDER : NEWER),
        lock_version: 1,
        components: [],
        history: [],
      }),
    );
  });
  afterEach(() => cleanup());

  it("has one Enviada column with the age and orders the oldest first", async () => {
    renderTray();
    await screen.findByText("Bruno Salas");
    expect(screen.getByRole("columnheader", { name: "Enviada" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Fecha de envío" })).not.toBeInTheDocument();
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Bruno Salas");
    expect(rows[0]).toHaveTextContent("Hace 30 d");
    expect(rows[1]).toHaveTextContent("Ayer");
    // No deadline: never amber.
    expect(rows[0]!.querySelector("[data-late]")).toBeNull();
  });

  it("offers the sort without the deadline option and keeps it in the URL", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findByText("Bruno Salas");
    const select = screen.getByLabelText("Ordenar");
    expect(screen.queryByRole("option", { name: "Atrasadas primero" })).not.toBeInTheDocument();
    await user.selectOptions(select, "new");
    expect(navReplace).toHaveBeenCalledWith("/dashboard/certifications/reviews?sort=new", { scroll: false });
  });

  it("opens the review from anywhere on the row and walks the tray with previous and next", async () => {
    const user = userEvent.setup();
    renderTray();
    await screen.findByText("Bruno Salas");

    await user.click(screen.getByText("Bruno Salas"));
    await waitFor(() => expect(mockGetRequirementDetail).toHaveBeenCalledWith(1001));
    const sheet = await screen.findByRole("dialog");
    expect(await within(sheet).findByText("1 de 2")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Anterior" })).toBeDisabled();

    await user.click(within(sheet).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(mockGetRequirementDetail).toHaveBeenCalledWith(1002));
    expect(await within(screen.getByRole("dialog")).findByText("2 de 2")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  it("moves on to the next requirement after approving instead of closing", async () => {
    const user = userEvent.setup();
    mockApproveRequirement.mockResolvedValue({});
    renderTray();
    await screen.findByText("Bruno Salas");

    await user.click(screen.getByText("Bruno Salas"));
    const sheet = await screen.findByRole("dialog");
    const approve = await within(sheet).findByRole("button", { name: "Aprobar" });
    await waitFor(() => expect(approve).toBeEnabled());
    await user.click(approve);

    await waitFor(() => expect(mockApproveRequirement).toHaveBeenCalledWith(1001, 1));
    await waitFor(() => expect(mockGetRequirementDetail).toHaveBeenCalledWith(1002));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("RequirementReviewTray errors", () => {
  it("shows the failure inside the table (headers kept) and never an empty state", async () => {
    mockGetRequirementTray.mockReset();
    mockGetRequirementTray.mockRejectedValue(new Error("boom"));
    renderTray();

    expect(await screen.findByText("No pudimos cargar esta información")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Participante" })).toBeInTheDocument();
    expect(screen.queryByText("No hay requisitos pendientes con el filtro actual.")).not.toBeInTheDocument();
    cleanup();
  });
});
