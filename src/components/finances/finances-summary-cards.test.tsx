import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { FinanceSummary } from "@/lib/api/finances";
import { ChurchYearLine, FinancesSummaryCards } from "./finances-summary-cards";

afterEach(cleanup);

const SUMMARY: FinanceSummary = {
  club_id: 7,
  period: "2026-11",
  total_income: 12400,
  total_expense: 3250,
  net: 9150,
  balance: 14250,
  movement_count: 9,
  year_income: 30000,
  year_expenses: 9000,
  period_closed: false,
  ecclesiastical_year: {
    year_id: 1,
    name: "2026-2027",
    start_date: "2026-07-01",
    end_date: "2027-06-30",
  },
};

function renderCards(summary: FinanceSummary, counts: { income: number; expense: number } | null = null, month = 11) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <FinancesSummaryCards summary={summary} period={{ year: 2026, month }} counts={counts} />
      <ChurchYearLine summary={summary} />
    </NextIntlClientProvider>,
  );
}

describe("FinancesSummaryCards (five figures)", () => {
  it("shows opening balance, income, expenses, net and cumulative balance in whole pesos", () => {
    renderCards(SUMMARY, { income: 4, expense: 5 });

    const strip = screen.getByRole("list", { name: "Cifras del periodo" });
    for (const label of ["Saldo inicial", "Ingresos", "Egresos", "Neto del mes", "Saldo acumulado"]) {
      expect(within(strip).getByText(label)).toBeInTheDocument();
    }
    // opening = balance - net, never invented
    expect(within(strip).getByText("$5,100")).toBeInTheDocument();
    expect(within(strip).getByText("$12,400")).toBeInTheDocument();
    expect(within(strip).getByText("$3,250")).toBeInTheDocument();
    expect(within(strip).getByText("+$9,150")).toBeInTheDocument();
    expect(within(strip).getByText("$14,250")).toBeInTheDocument();
    expect(strip.textContent).not.toMatch(/\.00/);
  });

  it("counts movements by type from the breakdown and omits them while unknown", () => {
    const { unmount } = renderCards(SUMMARY, { income: 1, expense: 5 });
    expect(screen.getByText("1 movimiento")).toBeInTheDocument();
    expect(screen.getByText("5 movimientos")).toBeInTheDocument();
    unmount();

    renderCards(SUMMARY, null);
    expect(screen.queryByText(/movimientos?$/)).not.toBeInTheDocument();
  });

  it("marks a negative net and balance with a minus sign and the destructive color", () => {
    renderCards({ ...SUMMARY, net: -300, balance: -50, total_income: 0, total_expense: 300 });
    const net = screen.getByText("−$300");
    const balance = screen.getByText("−$50");
    expect(net.className).toContain("text-destructive");
    expect(balance.className).toContain("text-destructive");
  });

  it("names the church year with its own range and totals", () => {
    renderCards(SUMMARY);
    const line = screen.getByTestId("church-year-line");
    expect(line).toHaveTextContent("Año eclesiástico 2026-2027");
    expect(line).toHaveTextContent("ingresos $30,000, egresos $9,000.");
  });

  it("does not render the church-year line when the backend sends no year", () => {
    renderCards({ ...SUMMARY, ecclesiastical_year: undefined });
    expect(screen.queryByTestId("church-year-line")).not.toBeInTheDocument();
  });
});
