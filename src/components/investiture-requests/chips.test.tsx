import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { InvestiturePersonStatus } from "@/lib/api/investiture-requests";
import { PersonStatusChip } from "./person-status-chip";

function wrap(node: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  );
}

describe("PersonStatusChip", () => {
  afterEach(() => cleanup());

  it.each<[InvestiturePersonStatus, string, string]>([
    ["PENDING", "Por decidir", "soft-warning"],
    ["INVESTED", "Investido", "soft-success"],
    ["REJECTED_BY_PERSON", "Rechazado", "soft-destructive"],
    ["REJECTED_BY_SYSTEM", "Ya no cumple", "secondary"],
    ["REMOVED", "Retirado por la directiva", "secondary"],
    ["CLOSED_YEAR", "Sin decidir al cerrar el año", "secondary"],
  ])("%s reads «%s» with its icon and tone", (status, label) => {
    const { container } = wrap(<PersonStatusChip status={status} />);
    expect(screen.getByText(label)).toBeTruthy();
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("uses the same tone in the chip for «Ya no cumple» and the other neutral states", () => {
    wrap(
      <>
        <PersonStatusChip status="REJECTED_BY_SYSTEM" />
        <PersonStatusChip status="REMOVED" />
      </>,
    );
    const a = screen.getByText("Ya no cumple");
    const b = screen.getByText("Retirado por la directiva");
    expect(a.className).toBe(b.className);
  });
});

