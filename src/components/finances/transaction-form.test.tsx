import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { Finance, FinanceCategory } from "@/lib/api/finances";
import { TransactionForm } from "./transaction-form";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => {});

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh, replace: vi.fn(), back: vi.fn() }),
}));

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    error: (msg: string) => mockToastError(msg),
    success: (msg: string) => mockToastSuccess(msg),
  },
}));

const mockCategories = vi.fn();
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockSummary = vi.fn();
vi.mock("@/lib/api/finances", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/finances")>();
  return {
    ...actual,
    getFinanceCategories: () => mockCategories(),
    createFinance: (...args: unknown[]) => mockCreate(...args),
    updateFinance: (...args: unknown[]) => mockUpdate(...args),
    getFinanceSummary: (...args: unknown[]) => mockSummary(...args),
    uploadFinanceEvidence: vi.fn(),
  };
});

const CATEGORIES: FinanceCategory[] = [
  { finance_category_id: 1, name: "Cuotas", type: 0 },
  { finance_category_id: 2, name: "Donativos", type: 0 },
  { finance_category_id: 3, name: "Material", type: 1 },
];

const SECTIONS = [
  { club_section_id: 10, club_type_id: 2, name: "Conquistadores", club_type: { name: "Conquistadores" } },
  { club_section_id: 11, club_type_id: 1, name: "Aventureros", club_type: { name: "Aventureros" } },
];

const EXISTING: Finance = {
  finance_id: 42,
  year: 2026,
  month: 10,
  amount: 450,
  description: "Inscripción al campamento",
  club_type_id: 2,
  finance_category_id: 3,
  finance_date: "2026-10-05T00:00:00.000Z",
  club_section_id: 10,
  active: true,
  period_closed: true,
  finances_categories: { name: "Material", type: 1 },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockCategories.mockResolvedValue(CATEGORIES);
  mockCreate.mockResolvedValue({ finance_id: 99 });
  mockUpdate.mockResolvedValue({ finance_id: 42 });
  // Default: every month open, viewer cannot write closed months.
  mockSummary.mockResolvedValue({ period_closed: false, viewer: { can_write_closed_period: false } });
});

/** Months listed here are closed; `canWriteClosed` is the viewer capability. */
function closedMonths(months: number[], canWriteClosed: boolean) {
  mockSummary.mockImplementation(async (_club: number, _year: number, month: number) => ({
    period_closed: months.includes(month),
    viewer: { can_write_closed_period: canWriteClosed },
  }));
}
afterEach(cleanup);

function renderForm(props: Partial<React.ComponentProps<typeof TransactionForm>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <TransactionForm
        clubId={7}
        sections={SECTIONS}
        defaultSectionId={10}
        listHref="/dashboard/finances?club=7"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

async function chooseCategory(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("combobox", { name: /Categoría/ }));
  await user.click(await screen.findByRole("option", { name }));
}

describe("TransactionForm", () => {
  it("starts with Ingreso / Egreso and filters the categories by the chosen kind", async () => {
    const user = userEvent.setup();
    renderForm();
    await waitFor(() => expect(mockCategories).toHaveBeenCalled());

    const kind = screen.getByRole("radiogroup", { name: "Tipo de movimiento" });
    expect(within(kind).getByRole("radio", { name: "Egreso" })).toBeChecked();

    await user.click(screen.getByRole("combobox", { name: /Categoría/ }));
    expect(await screen.findByRole("option", { name: "Material" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Cuotas" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(within(kind).getByRole("radio", { name: "Ingreso" }));
    await user.click(screen.getByRole("combobox", { name: /Categoría/ }));
    expect(await screen.findByRole("option", { name: "Cuotas" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Material" })).not.toBeInTheDocument();
  });

  it("the help and the footer follow the CHOSEN date, with no manual Año/Mes fields", async () => {
    renderForm();
    await waitFor(() => expect(mockCategories).toHaveBeenCalled());

    expect(screen.queryByRole("combobox", { name: /^Año/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cambiar mes" })).not.toBeInTheDocument();
    expect(screen.getByText("Si la fecha cae en otro mes, el movimiento pasa a ese mes.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-03-15" } });
    expect(screen.getByText("Se guarda en marzo 2026")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-05-02" } });
    expect(screen.getByText("Se guarda en mayo 2026")).toBeInTheDocument();
  });

  it("edit: «Se guarda en» follows a date moved to another month and the section is read-only", async () => {
    renderForm({ finance: { ...EXISTING, period_closed: false } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    expect(screen.getByText("Se guarda en octubre 2026")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-11-03" } });
    expect(screen.getByText("Se guarda en noviembre 2026")).toBeInTheDocument();
    expect(screen.getByTestId("section-readonly")).toHaveTextContent("Conquistadores");
    expect(screen.getByText("Editar no cambia la sección.")).toBeInTheDocument();
  });

  it("creates the movement with the year and month of the date, then leaves through the modal", async () => {
    const user = userEvent.setup();
    renderForm();
    await waitFor(() => expect(mockCategories).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    await user.type(screen.getByLabelText(/Monto/), "640");
    await chooseCategory(user, "Material");
    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-11-24" } });
    await act(async () => {
      fireEvent.submit(document.querySelector("form")!);
    });

    await waitFor(() => expect(mockCreate).toHaveBeenCalledOnce());
    const [clubId, payload] = mockCreate.mock.calls[0] as [number, Record<string, unknown>];
    expect(clubId).toBe(7);
    expect(payload).toMatchObject({
      year: 2026,
      month: 11,
      amount: 640,
      finance_category_id: 3,
      finance_date: "2026-11-24",
      club_section_id: 10,
      club_type_id: 2,
    });
    expect(mockToastSuccess).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/dashboard/finances?club=7");
  });

  it("explains the missing fields in the person's language, not Zod's", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: /^(Guardar|Crear|Registrar)/ }));

    expect(await screen.findByText(messages.finances.validation.amount_invalid)).toBeInTheDocument();
    expect(screen.getByText(messages.finances.validation.category_required)).toBeInTheDocument();
    expect(screen.queryByText(/Invalid input/)).not.toBeInTheDocument();
  });

  it("asks for the reason when the backend says the month is closed", async () => {
    mockUpdate.mockRejectedValueOnce(
      Object.assign(new Error("closed"), {
        status: 400,
        payload: { code: "FINANCE_CLOSED_PERIOD_NOTE_REQUIRED" },
      }),
    );
    renderForm({ finance: { ...EXISTING, period_closed: false } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    expect(screen.queryByLabelText(/Nota de cierre/)).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.submit(document.querySelector("form")!);
    });
    await waitFor(() => expect(mockToastError).toHaveBeenCalled());
    expect(screen.getByLabelText(new RegExp(messages.finances.form.noteLabel))).toBeInTheDocument();
  });

  it("requires a reason up front when editing a movement of a closed month (admin)", async () => {
    closedMonths([10], true);
    renderForm({ finance: EXISTING });
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    const note = await screen.findByLabelText(new RegExp(messages.finances.form.noteLabel));
    expect(note).toBeInTheDocument();
    // Edit does not offer to change the month nor the section.
    expect(screen.queryByRole("button", { name: "Cambiar mes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Sección/ })).not.toBeInTheDocument();

    // The visible counter follows what is typed.
    expect(screen.getByTestId("note-counter")).toHaveTextContent("0 / 500");
    fireEvent.change(note, { target: { value: "Ajuste" } });
    expect(screen.getByTestId("note-counter")).toHaveTextContent("6 / 500");

    fireEvent.change(note, { target: { value: "" } });
    await act(async () => {
      fireEvent.submit(document.querySelector("form")!);
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("blocks with a visible reason when the user cannot write in a closed month", async () => {
    closedMonths([10], false);
    renderForm({ finance: EXISTING });

    const blocked = await screen.findByTestId("closed-blocked");
    expect(blocked).toHaveTextContent("Mes cerrado: solo lectura. Administración corrige y elimina.");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    expect(screen.queryByLabelText(new RegExp(messages.finances.form.noteLabel))).not.toBeInTheDocument();
  });

  it("warns BEFORE saving that changing the date moves the movement to another month", async () => {
    closedMonths([], false);
    renderForm({ finance: { ...EXISTING, period_closed: false } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    expect(screen.queryByTestId("month-move-notice")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-11-03" } });

    const notice = await screen.findByTestId("month-move-notice");
    expect(notice).toHaveTextContent("Este movimiento pasará de Octubre 2026 a Noviembre 2026.");
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("asks for the note when the destination month is closed and the user can write there", async () => {
    closedMonths([11], true);
    renderForm({ finance: { ...EXISTING, period_closed: false } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-11-03" } });
    expect(
      await screen.findByLabelText(new RegExp(messages.finances.form.noteLabel)),
    ).toBeInTheDocument();
    expect(screen.getByTestId("closing-note-block")).toHaveTextContent("Mover un movimiento desde un mes cerrado pide una nota.");
    expect(screen.getByText("Obligatoria, de 5 a 500 caracteres.")).toBeInTheDocument();
  });

  it("blocks a move into a closed month for users who cannot write there", async () => {
    closedMonths([11], false);
    renderForm({ finance: { ...EXISTING, period_closed: false } });
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Categoría/ })).toBeEnabled());

    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: "2026-11-03" } });
    expect(await screen.findByTestId("closed-blocked")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  });
});
