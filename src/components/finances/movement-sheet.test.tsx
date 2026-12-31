import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { makeFinance } from "./finance-fixtures";
import { MovementSheet, type MovementSheetProps } from "./movement-sheet";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});

const mockChanges = vi.fn();
vi.mock("@/lib/api/finances", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/finances")>();
  return {
    ...actual,
    getFinancePostClosingChanges: (...a: unknown[]) => mockChanges(...a),
    getFinanceCategories: () => Promise.resolve([]),
    uploadFinanceEvidence: vi.fn(),
  };
});
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  mockChanges.mockResolvedValue([]);
});
afterEach(cleanup);

function renderSheet(props: Partial<MovementSheetProps> = {}) {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const onClose = vi.fn();
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <MovementSheet
        finance={makeFinance()}
        clubName="Club Orión"
        sectionName="Conquistadores"
        canWriteClosed={false}
        canUpdate
        canDelete
        onClose={onClose}
        onEdit={onEdit}
        onDelete={onDelete}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { onEdit, onDelete, onClose };
}

describe("MovementSheet", () => {
  it("is an accessible dialog with the detail, who captured it and a whole-peso amount", () => {
    renderSheet();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAccessibleName("Cuotas de noviembre");
    expect(dialog).toHaveTextContent("+$1,200");
    expect(dialog).toHaveTextContent("Mateo Herrera");
    expect(dialog).toHaveTextContent("Sin modificaciones");
    expect(dialog).toHaveTextContent("Conquistadores");
  });

  it("open month: edit and delete are enabled and call back", () => {
    const { onEdit, onDelete } = renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(onEdit).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Eliminar…" }));
    expect(onDelete).toHaveBeenCalled();
  });

  it("closed month, cannot write: disabled buttons WITH the visible reason, photos still addable", () => {
    renderSheet({ finance: makeFinance({ period_closed: true, period_closed_at: "2026-12-01T00:00:00.000Z" }) });
    expect(screen.getByRole("button", { name: "Editar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Eliminar" })).toBeDisabled();
    expect(
      screen.getByText("Mes cerrado: solo lectura. Administración corrige y elimina."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Añadir foto" })).toBeEnabled();
    expect(screen.getByText("Cerrado el 1 dic 2026")).toBeInTheDocument();
  });

  it("closed month, can write closed: enabled and warns that a note is needed", () => {
    renderSheet({ finance: makeFinance({ period_closed: true }), canWriteClosed: true });
    expect(screen.getByRole("button", { name: "Editar" })).toBeEnabled();
    expect(screen.getByText(/escribirás una nota de 5 a 500 caracteres/)).toBeInTheDocument();
  });

  it("no delete capability: the delete button is not offered (never a dead button)", () => {
    renderSheet({ canDelete: false, canWriteClosed: true, finance: makeFinance({ period_closed: true }) });
    expect(screen.queryByRole("button", { name: /Eliminar/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar" })).toBeEnabled();
  });

  it("empty history: says so, and never calls the endpoint", () => {
    renderSheet({ finance: makeFinance({ period_closed: true, post_closing_change_count: 0 }) });
    expect(screen.getByText("Sin cambios después del cierre.")).toBeInTheDocument();
    expect(mockChanges).not.toHaveBeenCalled();
  });

  it("non-empty history: loads the changes and shows who, when, note and previous → new", async () => {
    mockChanges.mockResolvedValue([
      {
        id: 1,
        action: "update",
        created_at: "2026-12-05T16:20:00.000Z",
        actor: { id: "u1", name: "Lucía Paredes" },
        note: "Se corrigió el monto del recibo",
        from_period: { year: 2026, month: 11 },
        to_period: { year: 2026, month: 11 },
        closed_periods: [],
        changes: { amount: { from: 1000, to: 1200 } },
      },
    ]);
    renderSheet({ finance: makeFinance({ period_closed: true, post_closing_change_count: 1 }), canWriteClosed: true });

    expect(await screen.findByText("Corregido después del cierre")).toBeInTheDocument();
    expect(screen.getByText(/Lucía Paredes/)).toBeInTheDocument();
    expect(screen.getByText("Monto: $1,000 → $1,200")).toBeInTheDocument();
    expect(screen.getByText("Se corrigió el monto del recibo")).toBeInTheDocument();
    expect(mockChanges).toHaveBeenCalledWith(1);
  });

  it("has no loose closing-note block: the note lives in the history list", () => {
    renderSheet({ finance: makeFinance({ period_closed: true, post_closing_note: "Recibo reemplazado" }) });
    expect(screen.queryByText("Nota de cierre")).not.toBeInTheDocument();
    expect(screen.queryByText("Recibo reemplazado")).not.toBeInTheDocument();
  });

  it("uses the prototype labels: Capturó, Modificó, Evidencias, Añadir foto", () => {
    renderSheet();
    expect(screen.getByText("Capturó")).toBeInTheDocument();
    expect(screen.getByText("Modificó")).toBeInTheDocument();
    expect(screen.getByText("Evidencias")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Añadir foto" })).toBeInTheDocument();
  });

  it("closes with Escape", async () => {
    const { onClose } = renderSheet();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
