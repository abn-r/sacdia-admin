import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { makeFinance } from "./finance-fixtures";
import { TransactionsTable } from "./transactions-table";

afterEach(cleanup);

function renderTable(props: Partial<React.ComponentProps<typeof TransactionsTable>> = {}, items = [makeFinance()]) {
  const onOpen = vi.fn();
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <TransactionsTable items={items} sectionLabels={{ 10: "Conquistadores" }} onOpen={onOpen} {...props} />
    </NextIntlClientProvider>,
  );
  return { onOpen };
}

describe("TransactionsTable", () => {
  it("opens the sheet from a real button in the movement cell (keyboard friendly)", () => {
    const { onOpen } = renderTable();
    const [button] = screen.getAllByRole("button", { name: /Abrir Cuotas de noviembre, \+\$1,200/ });
    button.focus();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ finance_id: 1 }), button);
  });

  it("prints whole pesos and truncates long names instead of wrapping", () => {
    renderTable({}, [makeFinance({ description: "Compra de material ".repeat(12) })]);
    const [button] = screen.getAllByRole("button");
    expect(button.className).toContain("truncate");
    expect(screen.getAllByText("+$1,200").length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/\.00/);
  });

  it("a deleted movement is inert: chip, strikethrough, reason line, no button, not counted", () => {
    const { onOpen } = renderTable({ afterClosing: true }, [
      makeFinance({
        finance_id: 2,
        deleted: true,
        deletion: { deleted_at: "2026-12-04T10:00:00.000Z", deleted_by_name: "Lucía Paredes", note: "Duplicado" },
      } as never),
    ]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByText("Eliminado").length).toBeGreaterThan(0);
    expect(document.querySelector("del")).not.toBeNull();
    expect(screen.getAllByText(/Eliminado por Lucía Paredes/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/no suma/).length).toBeGreaterThan(0);
    const row = document.querySelector("tr[data-deleted]")!;
    fireEvent.click(row);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("marks a closed row only when asked and marks rows with changes after closing", () => {
    renderTable({ markClosed: true }, [makeFinance({ period_closed: true, post_closing_change_count: 2 })]);
    expect(screen.getAllByText("Mes cerrado").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tiene cambios después del cierre").length).toBeGreaterThan(0);
  });

  it("does not mark closed rows when the whole view is one closed month", () => {
    renderTable({ markClosed: false }, [makeFinance({ period_closed: true })]);
    expect(screen.queryByText("Mes cerrado")).not.toBeInTheDocument();
  });

  it("shows the section column only when requested", () => {
    renderTable({ showSection: true });
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Sección" })).toBeInTheDocument();
  });
});
