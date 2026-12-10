import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { FinanceByCategory } from "@/lib/api/finances";
import { FinancesByCategory } from "./finances-by-category";

afterEach(cleanup);

const DATA: FinanceByCategory = {
  club_id: 7,
  club_section_id: null,
  period: "2026-03",
  income: [
    { category_id: 1, name: "Cuotas", total: 800, count: 4 },
    { category_id: 2, name: "Donativos", total: 200, count: 1 },
  ],
  expenses: [{ category_id: 3, name: "Material", total: 300, count: 2 }],
  totals: { income: 1000, expenses: 300 },
};

function renderBlock(props: Partial<React.ComponentProps<typeof FinancesByCategory>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <FinancesByCategory data={DATA} periodLabel="marzo 2026" {...props} />
    </NextIntlClientProvider>,
  );
}

describe("FinancesByCategory (props-based)", () => {
  it("renders income and expense lists with name, count, whole-peso total and share", () => {
    renderBlock();

    const income = screen.getByTestId("by-category-income");
    expect(within(income).getByText("$1,000")).toBeInTheDocument();
    expect(within(income).getByText("$800")).toBeInTheDocument();
    expect(within(income).getByText("80%")).toBeInTheDocument();
    expect(within(income).getByText(/Cuotas/)).toBeInTheDocument();
    const expense = screen.getByTestId("by-category-expense");
    expect(within(expense).getAllByText("$300")).toHaveLength(2);
    expect(screen.getByText("marzo 2026")).toBeInTheDocument();
  });

  it("sizes the bars proportionally to the largest category", () => {
    renderBlock();
    const bars = screen
      .getByTestId("by-category-income")
      .querySelectorAll<HTMLElement>("[style*='width']");
    expect(bars[0].style.width).toBe("100%");
    expect(bars[1].style.width).toBe("25%");
  });

  it("shows the empty state of a list", () => {
    renderBlock({ data: { ...DATA, income: [], totals: { income: 0, expenses: 300 } } });
    expect(
      within(screen.getByTestId("by-category-income")).getByText("Sin movimientos en este periodo."),
    ).toBeInTheDocument();
  });

  it("shows an error with retry and no data", () => {
    const onRetry = vi.fn();
    renderBlock({ data: null, error: true, onRetry });
    expect(screen.getByText("No se pudo cargar el desglose por categoría.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /reintentar/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("shows a loading state while there is nothing to show", () => {
    renderBlock({ data: null, loading: true });
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
  });
});
