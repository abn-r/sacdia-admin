import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import type { SystemConfig } from "@/lib/api/system-config";

const mockUpdate = vi.hoisted(() => vi.fn());
const mockHistory = vi.hoisted(() => vi.fn());
const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast: mockToast }));
vi.mock("@/lib/api/system-config", async (orig) => ({
  ...(await orig<typeof import("@/lib/api/system-config")>()),
  updateSystemConfig: (...args: unknown[]) => mockUpdate(...args),
  getSystemConfigHistory: (...args: unknown[]) => mockHistory(...args),
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { VariablesScreen } from "./variables-screen";

const CONFIGS: SystemConfig[] = [
  {
    config_key: "reports.auto_generate_enabled",
    config_value: "true",
    description: "Generar informes",
    config_type: "boolean",
    meta: { type: "boolean", topic: "reports", impact: "high", readers: ["cron"] },
    last_change: { at: "2026-10-30T18:22:00Z", actor_user_id: "u1", actor_name: "Mateo Herrera" },
    change_count: 1,
  },
  {
    config_key: "reports.auto_generate_day",
    config_value: "5",
    description: "Día",
    config_type: "integer",
    meta: { type: "integer", min: 1, max: 28, topic: "reports", impact: "normal", readers: ["cron", "panel"] },
    last_change: null,
  },
  {
    config_key: "membership.pending_timeout_days",
    config_value: "8",
    description: "Vence",
    config_type: "integer",
    meta: { type: "integer", min: 1, max: 90, topic: "membership", impact: "normal", readers: ["cron"] },
    last_change: null,
  },
];

function renderScreen(configs: SystemConfig[] = CONFIGS) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Mexico_City">
      <VariablesScreen
        initialConfigs={configs}
        fields={[]}
        canWrite
        currentUserName="Rebeca Saldívar"
        currentUserId="u2"
      />
    </NextIntlClientProvider>,
  );
}

describe("VariablesScreen", () => {
  beforeEach(() => {
    mockUpdate.mockReset().mockResolvedValue({});
    mockHistory.mockReset().mockResolvedValue([
      { at: "2026-10-30T18:22:00Z", actor_user_id: "u1", actor_name: "Mateo Herrera", before: "false", after: "true" },
    ]);
    mockToast.success.mockReset();
  });
  afterEach(() => cleanup());

  it("groups by topic and shows the effect sentence in words", () => {
    renderScreen();

    expect(screen.getByRole("heading", { name: "Informes" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Membresía" })).toBeInTheDocument();
    expect(
      screen.getByText(/Cada mes la tarea «Informes mensuales» arma el informe/),
    ).toBeInTheDocument();
  });

  it("says how many earlier changes there are without loading the history", () => {
    renderScreen();

    expect(screen.getByRole("button", { name: "1 cambio anterior" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /cambio/ })).toHaveLength(1);
    expect(mockHistory).not.toHaveBeenCalled();
  });

  it("filters by the text of a variable", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.type(screen.getByPlaceholderText("Buscar una variable"), "solicitud");

    expect(screen.queryByRole("heading", { name: "Informes" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Membresía" })).toBeInTheDocument();
  });

  it("follows the draft in the effect sentence and validates the range", async () => {
    const user = userEvent.setup();
    renderScreen();

    const input = screen.getByLabelText("Día del mes para generarlos");
    await user.clear(input);
    await user.type(input, "40");

    expect(screen.getByText("Debe estar entre 1 y 28.")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "12");
    expect(screen.getByText(/el día/)).toHaveTextContent("12");
  });

  it("saves one variable after a review that shows before and after", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("switch", { name: "Generar informes mensuales solos" }));
    const row = screen.getByRole("switch", { name: "Generar informes mensuales solos" }).closest("li, div[data-row], section") ?? document.body;
    await user.click(within(row as HTMLElement).getAllByRole("button", { name: "Guardar" })[0]!);

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Cambia el comportamiento para todos en SACDIA.")).toBeInTheDocument();
    expect(mockUpdate).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith("reports.auto_generate_enabled", { config_value: "false" }),
    );
  });

  describe("when the save fails", () => {
    async function saveWithError(error: unknown) {
      mockUpdate.mockRejectedValue(error);
      const user = userEvent.setup();
      renderScreen();

      await user.click(screen.getByRole("switch", { name: "Generar informes mensuales solos" }));
      const row = screen.getByRole("switch", { name: "Generar informes mensuales solos" }).closest("li, div[data-row], section") ?? document.body;
      await user.click(within(row as HTMLElement).getAllByRole("button", { name: "Guardar" })[0]!);
      const dialog = await screen.findByRole("alertdialog");
      await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
      return dialog;
    }

    it("shows the generic translated message for a 5xx, never the server text", async () => {
      const dialog = await saveWithError(new ApiError("Prisma exploded at line 42", 503, null));

      expect(await within(dialog).findByText("No se pudo guardar.")).toBeInTheDocument();
      expect(screen.queryByText(/Prisma exploded/)).not.toBeInTheDocument();
    });

    it("shows the server message for a 4xx", async () => {
      const dialog = await saveWithError(new ApiError("El valor está fuera de rango.", 400, null));

      expect(await within(dialog).findByText("El valor está fuera de rango.")).toBeInTheDocument();
      expect(screen.queryByText("No se pudo guardar.")).not.toBeInTheDocument();
    });
  });
});
