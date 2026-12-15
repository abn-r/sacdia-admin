import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { enrollmentRow, enrollmentsPage } from "@/lib/certifications/enrollments.test-data";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/certifications/1",
  useSearchParams: () => new URLSearchParams(),
}));

const { toastSuccess, toastError } = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: toastError } }));

const mockList = vi.fn();
const mockProgress = vi.fn();
const mockWithdraw = vi.fn();
vi.mock("@/lib/api/certifications", () => ({
  listCertificationEnrollments: (...args: unknown[]) => mockList(...args),
  getUserCertificationProgress: (...args: unknown[]) => mockProgress(...args),
  withdrawUserFromCertification: (...args: unknown[]) => mockWithdraw(...args),
}));

import { CertificationFollowUp } from "@/components/certifications/certification-follow-up";

const CERT = {
  certification_id: 1,
  name: "Capacitación básica para el personal del Club de Conquistadores",
  version: { version_id: 3, version_number: 1, min_duration_months: 12, max_duration_months: 24, published_at: null },
  modules_count: 8,
  requirements_count: 19,
};

const rows = [
  enrollmentRow({
    enrollment_id: 1,
    user_id: "u-1",
    name: "Ismael",
    paternal_last_name: "Pineda",
    situation: "revision",
    summary: { total: 19, approved: 17, submitted: 1, changes_requested: 0, draft: 0, not_started: 1 },
    submitted_requirements: [{ section_id: 9, name: "Diez reglas de disciplina del club", submitted_at: "2026-11-22" }],
    waiting_since: "2026-11-22T12:00:00.000Z",
  }),
  enrollmentRow({
    enrollment_id: 2,
    user_id: "u-2",
    name: "Carolina",
    paternal_last_name: "Mejía",
    status: "SUBMITTED_FOR_FINAL_REVIEW",
    situation: "revision",
    waiting_since: "2026-12-09T12:00:00.000Z",
    submitted_at: "2026-12-09T12:00:00.000Z",
  }),
  enrollmentRow({
    enrollment_id: 3,
    user_id: "u-3",
    name: "Silvia",
    paternal_last_name: "Navarro",
    status: "READY_FOR_CLOSEOUT",
    situation: "participante",
    waiting_since: "2026-11-10T12:00:00.000Z",
  }),
  enrollmentRow({ enrollment_id: 4, user_id: "u-4", name: "Óscar", paternal_last_name: "Villegas", situation: "avanzando" }),
  enrollmentRow({
    enrollment_id: 5,
    user_id: "u-5",
    name: "Elena",
    paternal_last_name: "Vázquez",
    status: "CERTIFIED",
    situation: "cerrado",
    certified_at: "2026-09-01T12:00:00.000Z",
  }),
];

const progress = {
  status: "success",
  data: {
    status: "IN_PROGRESS",
    modules: [
      {
        module_id: 1,
        name: "Disciplina",
        sections: [
          { section_id: 9, name: "Diez reglas de disciplina del club", status: "SUBMITTED", submitted_at: "2026-11-22", required: true },
          { section_id: 10, name: "Plan de disciplina", status: "APPROVED", reviewed_at: "2026-10-01", required: true },
        ],
      },
    ],
  },
};

function renderFollowUp(props: Partial<React.ComponentProps<typeof CertificationFollowUp>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Mexico_City">
      <CertificationFollowUp certification={CERT} canReview canWithdraw canConfigure {...props} />
    </NextIntlClientProvider>,
  );
}

const desktopRow = (id: number) => screen.getByTestId(`cert-row-${id}`);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T18:00:00.000Z"));
  mockList.mockResolvedValue(enrollmentsPage(rows));
  mockProgress.mockResolvedValue(progress);
  mockWithdraw.mockResolvedValue({ status: "success" });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("CertificationFollowUp", () => {
  it("groups people by situation in the mockup order and folds «Cerrados»", async () => {
    renderFollowUp();
    await screen.findByTestId("cert-row-1");
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Esperan revisión 2", "Esperan al participante 1", "Avanzando 1", "Cerrados 1"]);
    // Longest wait first inside the group.
    const revision = screen.getByRole("region", { name: "Esperan revisión" });
    const order = within(revision).getAllByTestId(/cert-row-/).map((row) => row.dataset.testid);
    expect(order).toEqual(["cert-row-1", "cert-row-2"]);
    // The next step in words, the wait marked late (22 d ≥ 10 d).
    expect(within(desktopRow(1)).getByText("«Diez reglas de disciplina del club» espera revisión")).toBeTruthy();
    expect(within(desktopRow(1)).getByText("22 d")).toBeTruthy();
    expect(screen.queryByTestId("cert-row-5")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Cerrados/ }));
    expect(screen.getByTestId("cert-row-5")).toBeTruthy();
  });

  it("filters with a figure and clears it on the second press", async () => {
    renderFollowUp();
    await screen.findByTestId("cert-row-1");
    const ready = screen.getByRole("button", { name: /Listos para cierre/ });
    expect(ready.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(ready);
    expect(ready.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("cert-active-filter").textContent).toContain("Listos para cierre");
    expect(screen.getByTestId("cert-row-3")).toBeTruthy();
    expect(screen.queryByTestId("cert-row-1")).toBeNull();
    fireEvent.click(ready);
    expect(screen.getByTestId("cert-row-1")).toBeTruthy();
  });

  it("shows the late reviews under the lead figure and the way to the queue", async () => {
    renderFollowUp();
    await screen.findByTestId("cert-row-1");
    const figures = screen.getByRole("group", { name: /Situación de los inscritos/ });
    expect(within(figures).getByText("1 desde hace 10 d o más")).toBeTruthy();
    expect(within(figures).getByRole("link", { name: "Ir a la bandeja" }).getAttribute("href")).toBe(
      "/dashboard/certifications/reviews",
    );
  });

  it("hides the queue link for who cannot review", async () => {
    renderFollowUp({ canReview: false });
    await screen.findByTestId("cert-row-1");
    expect(screen.queryByRole("link", { name: /Ir a la bandeja/ })).toBeNull();
  });

  it("opens the person in a sheet and walks the list with j and k", async () => {
    renderFollowUp();
    await screen.findByTestId("cert-row-1");
    fireEvent.click(desktopRow(1));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Ismael Pineda")).toBeTruthy();
    expect(within(sheet).getByTestId("sheet-now").textContent).toContain("espera revisión desde hace 22 d");
    expect(await within(sheet).findByText("Por atender")).toBeTruthy();
    expect(within(sheet).getByRole("link", { name: /Abrir en la bandeja/ })).toBeTruthy();
    expect(within(sheet).getByText("1 de 4")).toBeTruthy();

    act(() => {
      fireEvent.keyDown(window, { key: "j" });
    });
    expect(within(screen.getByRole("dialog")).getByText("Carolina Mejía")).toBeTruthy();
    act(() => {
      fireEvent.keyDown(window, { key: "k" });
    });
    expect(within(screen.getByRole("dialog")).getByText("Ismael Pineda")).toBeTruthy();
  });

  it("shows «Retirar» disabled with its reason when the role cannot withdraw", async () => {
    renderFollowUp({ canWithdraw: false });
    await screen.findByTestId("cert-row-4");
    fireEvent.click(desktopRow(4));
    const sheet = await screen.findByRole("dialog");
    const button = within(sheet).getByTestId("cert-withdraw");
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(within(sheet).getByTestId("cert-withdraw-reason").textContent).toBe(
      "Tu rol consulta el avance, pero no retira inscripciones.",
    );
    expect(button.getAttribute("aria-describedby")).toBe("cert-withdraw-reason");
  });

  it("shows «Retirar» disabled with the state reason during the final review", async () => {
    renderFollowUp();
    await screen.findByTestId("cert-row-2");
    fireEvent.click(desktopRow(2));
    const sheet = await screen.findByRole("dialog");
    expect((within(sheet).getByTestId("cert-withdraw") as HTMLButtonElement).disabled).toBe(true);
    expect(within(sheet).getByTestId("cert-withdraw-reason").textContent).toBe(
      "No se puede retirar mientras el cierre está en revisión final.",
    );
  });

  it("withdraws with a reason, toasts and reloads the list", async () => {
    renderFollowUp();
    await screen.findByTestId("cert-row-4");
    fireEvent.click(desktopRow(4));
    const sheet = await screen.findByRole("dialog");
    const button = within(sheet).getByTestId("cert-withdraw");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(within(sheet).queryByTestId("cert-withdraw-reason")).toBeNull();
    fireEvent.click(button);

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("¿Retirar a Óscar Villegas?")).toBeTruthy();
    const confirm = within(dialog).getByRole("button", { name: "Retirar" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "  Se mudó de campo " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Retirar" }));

    await waitFor(() => expect(mockWithdraw).toHaveBeenCalledWith("u-4", 1, "Se mudó de campo"));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Óscar Villegas quedó retirado de la certificación."));
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));
  });

  it("shows a load failure inside the block, with Reintentar", async () => {
    mockList.mockRejectedValueOnce(new Error("boom"));
    renderFollowUp();
    expect(await screen.findByText("No se pudieron cargar los inscritos.")).toBeTruthy();
    expect(screen.queryByRole("group", { name: /Situación de los inscritos/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Reintentar/ }));
    expect(await screen.findByTestId("cert-row-1")).toBeTruthy();
  });

  it("says honestly when nobody enrolled", async () => {
    mockList.mockResolvedValue(enrollmentsPage([]));
    renderFollowUp();
    expect(await screen.findByText("Nadie se ha inscrito en Campo Valle Alto.")).toBeTruthy();
  });

  it("offers the field selector only with several local fields", async () => {
    mockList.mockResolvedValue(
      enrollmentsPage(rows, {
        scope: {
          type: "UNION",
          local_fields: [
            { local_field_id: 7, name: "Campo Valle Alto" },
            { local_field_id: 8, name: "Río Claro" },
          ],
        },
      }),
    );
    renderFollowUp();
    await screen.findByTestId("cert-row-1");
    expect(screen.getByRole("combobox", { name: "Campo local" })).toBeTruthy();
    // Each person says its field while every field is shown.
    expect(within(desktopRow(1)).getByText(/Campo Valle Alto/)).toBeTruthy();
  });
});
