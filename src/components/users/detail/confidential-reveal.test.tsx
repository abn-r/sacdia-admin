import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/components/users/detail/test-utils";
import {
  ConfidentialLocked,
  ConfidentialReveal,
} from "@/components/users/detail/confidential-reveal";

describe("ConfidentialReveal", () => {
  afterEach(cleanup);

  it("keeps the content folded behind «Mostrar» until asked", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ConfidentialReveal title="Salud y emergencia" hiddenText="Se muestra solo cuando la necesitas.">
        <p>Tipo de sangre O+</p>
      </ConfidentialReveal>,
    );
    expect(screen.queryByText("Tipo de sangre O+")).not.toBeInTheDocument();
    expect(screen.getByText("Confidencial")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(screen.getByText("Tipo de sangre O+")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ocultar" }));
    expect(screen.queryByText("Tipo de sangre O+")).not.toBeInTheDocument();
  });

  it("a role without access says so and offers no button", () => {
    renderWithIntl(<ConfidentialLocked title="Salud y emergencia" text="Tu rol no incluye información médica." />);
    expect(screen.getByText("Sin acceso a datos de salud.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
