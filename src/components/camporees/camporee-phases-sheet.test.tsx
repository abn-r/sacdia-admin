import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { CamporeePhaseButton } from "@/components/camporees/camporee-phases-sheet";

const dates = {
  start: "2026-12-04",
  end: "2026-12-07",
  registrationOpensAt: "2026-09-01T00:00:00Z",
  clubDeadline: "2026-11-15T23:59:00Z",
};

afterEach(cleanup);

describe("CamporeePhaseButton", () => {
  it("opens a sheet with the five phases and marks the current one", async () => {
    const user = userEvent.setup();
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <CamporeePhaseButton phase="in_progress" dates={dates} />
      </NextIntlClientProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Fase: En curso. Ver todas las fases" }));
    expect(screen.getByText("Fases del camporee")).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);
    const current = items.filter((li) => li.getAttribute("aria-current") === "step");
    expect(current).toHaveLength(1);
    expect(current[0]!.textContent).toContain("Ahora");
    expect(current[0]!.textContent).toContain("En curso");
    expect(screen.getByText(/El cierre manual de la inscripción/)).toBeTruthy();
  });
});
