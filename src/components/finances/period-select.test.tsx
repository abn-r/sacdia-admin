import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { PeriodSelect } from "./period-select";
import { PeriodState } from "./period-state";

afterEach(cleanup);

const wrap = (node: React.ReactNode) => (
  <NextIntlClientProvider locale="es" messages={messages}>
    {node}
  </NextIntlClientProvider>
);

describe("PeriodSelect", () => {
  it("is ONE selector with the whole year and each month with its state", () => {
    const onChange = vi.fn();
    render(
      wrap(
        <PeriodSelect
          value={{ year: 2026, month: 11 }}
          onChange={onChange}
          options={[{ year: 2026 }, { year: 2026, month: 12 }, { year: 2026, month: 11 }]}
          monthState={({ month }) => (month === 12 ? "open" : "closed")}
        />,
      ),
    );
    const select = screen.getByRole("combobox", { name: "Periodo" }) as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.text)).toEqual([
      "2026 · año completo",
      "Diciembre 2026 · abierto",
      "Noviembre 2026 · cerrado",
    ]);
    expect(select.value).toBe("2026-11");
    fireEvent.change(select, { target: { value: "2026" } });
    expect(onChange).toHaveBeenCalledWith({ year: 2026 });
  });
});

describe("PeriodState", () => {
  const base = { period: { year: 2026, month: 11 }, closedAt: "2026-12-01T00:00:00.000Z", lineId: "x", canAddEvidence: true };

  it("closed month, cannot write: chip plus the read-only reason and the photo hint", () => {
    render(wrap(<PeriodState {...base} closed canWriteClosed={false} canWrite />));
    expect(screen.getByText("Cerrado el 1 dic 2026")).toBeInTheDocument();
    expect(screen.getByText(/Mes cerrado: solo lectura\. Administración corrige y elimina\. Aún puedes agregar fotos/)).toBeInTheDocument();
  });

  it("closed month, can write: explains the note", () => {
    render(wrap(<PeriodState {...base} closed canWriteClosed canWrite />));
    expect(screen.getByText(/nota de 5 a 500 caracteres/)).toBeInTheDocument();
  });

  it("open month: says when it closes by itself", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10));
    try {
      render(wrap(<PeriodState {...base} period={{ year: 2026, month: 12 }} closed={false} canWriteClosed={false} canWrite />));
      expect(screen.getByText("Mes abierto")).toBeInTheDocument();
      expect(screen.getByText(/Se cierra solo el 1 ene 2027/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("renders nothing while the state of a month is unknown", () => {
    const { container } = render(wrap(<PeriodState {...base} closed={null} canWriteClosed={false} canWrite />));
    expect(container).toBeEmptyDOMElement();
  });

  it("an open month whose closing day already passed says the automatic closing is pending (no past date)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10));
    try {
      render(wrap(<PeriodState {...base} closed={false} canWriteClosed={false} canWrite />));
      expect(screen.getByText("Mes abierto")).toBeInTheDocument();
      expect(screen.getByText("El cierre automático de este mes está pendiente.")).toBeInTheDocument();
      expect(screen.queryByText(/Se cierra solo el/)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
