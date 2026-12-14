import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import esMessages from "../../../../messages/es.json";
import { monthlyChip } from "@/lib/reports/delivery-model";

import { ExceptionChips, StateChip } from "./chips";

function withIntl(node: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={{ reportsBoard: esMessages.reportsBoard }} timeZone="America/Mexico_City">
      {node}
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("StateChip", () => {
  it.each([
    ["capture", "En captura"],
    ["delivered", "Entregado"],
    ["empty", "Entregado sin datos del club"],
    ["late", "Atrasado"],
  ] as const)("names the monthly state %s", (state, label) => {
    withIntl(<StateChip chip={monthlyChip(state)} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("never says «Generado»", () => {
    for (const state of ["capture", "delivered", "empty", "late"] as const) {
      withIntl(<StateChip chip={monthlyChip(state)} />);
    }
    expect(document.body.textContent).not.toMatch(/Generado/);
  });
});

describe("ExceptionChips", () => {
  it("shows only the exceptions with a count", () => {
    withIntl(
      <ExceptionChips
        exceptions={[
          { key: "late", value: 2, tone: "destructive" },
          { key: "empty", value: 0, tone: "warning" },
        ]}
      />,
    );
    expect(screen.getByText("2 atrasados")).toBeInTheDocument();
    expect(screen.queryByText(/sin datos del club/)).not.toBeInTheDocument();
  });

  it("says there is nothing to attend when every count is zero", () => {
    withIntl(<ExceptionChips exceptions={[{ key: "late", value: 0, tone: "destructive" }]} />);
    expect(screen.getByText("Nada por atender")).toBeInTheDocument();
  });
});
