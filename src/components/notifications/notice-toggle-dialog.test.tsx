import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "../../../messages/es.json";

const impact = vi.fn();
vi.mock("@/lib/api/notifications", () => ({
  getNotificationCategoryImpact: (...args: unknown[]) => impact(...args),
}));

import { NoticeToggleDialog, type NoticeToggle } from "./notice-toggle-dialog";

function renderDialog(toggle: NoticeToggle, onConfirm = vi.fn().mockResolvedValue(undefined)) {
  render(
    <NextIntlClientProvider
      locale="es"
      messages={{ notifications: esMessages.notifications, shared: esMessages.shared }}
      timeZone="America/Mexico_City"
    >
      <NoticeToggleDialog toggle={toggle} actorName="Mateo Herrera" onCancel={vi.fn()} onConfirm={onConfirm} />
    </NextIntlClientProvider>,
  );
  return onConfirm;
}

afterEach(() => {
  cleanup();
  impact.mockReset();
});

describe("NoticeToggleDialog", () => {
  it("asks before turning a category off, with the people it reaches and the audit line", async () => {
    impact.mockResolvedValue({ current_reach: 120, next_reach: 0, delta: -120 });
    const onConfirm = renderDialog({ category: "reminders", name: "Recordatorios", field: "mobileEnabled", value: false });

    expect(screen.getByRole("alertdialog")).toHaveAccessibleName("¿Apagar Recordatorios en la app?");
    expect(screen.getByText(/Dejan de llegar a la app/)).toBeInTheDocument();
    expect(await screen.findByText(/personas dejan de recibir recordatorios/)).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByText("Queda registrado: Mateo Herrera, hoy.")).toBeInTheDocument();
    expect(impact).toHaveBeenCalledWith("reminders", "mobileEnabled", false);

    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  });

  it("states the real effect of «Activa al crear cuenta»", async () => {
    impact.mockResolvedValue({ current_reach: 35, next_reach: 0, delta: -35 });
    renderDialog({ category: "activities", name: "Actividades", field: "defaultEnabled", value: false });

    expect(screen.getByRole("alertdialog")).toHaveAccessibleName("¿Desactivar Actividades al crear cuenta?");
    expect(
      await screen.findByText("Cambia también para quien no la ha tocado en su perfil: 35 personas"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desactivar" })).toBeInTheDocument();
  });

  it("shows the save error inside the dialog", async () => {
    impact.mockResolvedValue({ current_reach: 0, next_reach: 40, delta: 40 });
    renderDialog(
      { category: "reminders", name: "Recordatorios", field: "mobileEnabled", value: true },
      vi.fn().mockRejectedValue(new Error("No se pudo guardar el cambio. Intenta de nuevo.")),
    );
    fireEvent.click(screen.getByRole("button", { name: "Encender" }));
    expect(await screen.findByText("No se pudo guardar el cambio. Intenta de nuevo.")).toBeInTheDocument();
  });
});
