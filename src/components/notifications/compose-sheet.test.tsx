import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "../../../messages/es.json";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, back: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));
const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (m: string) => toastSuccess(m), error: (m: string) => toastError(m) } }));
const send = vi.fn();
vi.mock("@/lib/notifications/actions", () => ({ sendNotificationAction: (input: unknown) => send(input) }));
const audience = vi.fn();
vi.mock("@/lib/api/notifications", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/notifications")>()),
  getNotificationAudience: (q: unknown) => audience(q),
  searchNotificationPeople: vi.fn().mockResolvedValue([]),
  getNotificationDestinations: vi.fn(),
}));

import { ComposeSheet } from "./compose-sheet";

// Radix radio items measure themselves; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

function renderSheet(kinds: Array<"user" | "territory_role" | "all">) {
  render(
    <NextIntlClientProvider
      locale="es"
      messages={{ notifications: esMessages.notifications, shared: esMessages.shared }}
      timeZone="America/Mexico_City"
    >
      <ComposeSheet kinds={kinds} anchor={null} place="Campo Valle Alto" isSystem={false} prefill={null} />
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ComposeSheet", () => {
  it("offers only the destinations the viewer may use", () => {
    audience.mockResolvedValue({ people: 3, with_app: 2, inbox_only: 1, by_audience: null });
    renderSheet(["user", "all"]);
    expect(screen.getByRole("radio", { name: /Una persona/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Todos/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Por territorio y rol/ })).not.toBeInTheDocument();
  });

  it("asks for title and message before confirming", async () => {
    audience.mockResolvedValue({ people: 3, with_app: 2, inbox_only: 1, by_audience: null });
    renderSheet(["all"]);
    await screen.findByText(/Llega a 3 personas/);
    fireEvent.click(screen.getByRole("button", { name: "Enviar…" }));
    expect(await screen.findByText("Escribe un título.")).toBeInTheDocument();
    expect(screen.getByText("Escribe el mensaje.")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("confirms with the number of people, sends once and opens the new send", async () => {
    audience.mockResolvedValue({ people: 3, with_app: 2, inbox_only: 1, by_audience: null });
    send.mockResolvedValue({ ok: true, logId: 77, people: 3, queued: false });
    renderSheet(["all"]);
    await screen.findByText(/Llega a 3 personas/);
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Cambio de horario" } });
    fireEvent.change(screen.getByLabelText("Mensaje"), { target: { value: "El sábado empezamos a las 9." } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar…" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("¿Enviar a 3 personas?");
    fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]![0]).toMatchObject({ kind: "all", title: "Cambio de horario" });
    expect(toastSuccess).toHaveBeenCalledWith("Enviada a 3 personas");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard/notifications?send=77"));
  });

  it("shows the backend message in a toast when the queue is down", async () => {
    audience.mockResolvedValue({ people: 3, with_app: 2, inbox_only: 1, by_audience: null });
    send.mockResolvedValue({ ok: false, error: "Cola no disponible", code: "NOTIF_BROADCAST_QUEUE_UNAVAILABLE" });
    renderSheet(["all"]);
    await screen.findByText(/Llega a 3 personas/);
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Hola" } });
    fireEvent.change(screen.getByLabelText("Mensaje"), { target: { value: "Mensaje" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar…" }));
    fireEvent.click(await screen.findByRole("button", { name: "Enviar ahora" }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Cola no disponible"));
    expect(replace).not.toHaveBeenCalled();
  });
});
