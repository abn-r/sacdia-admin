import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/components/users/detail/test-utils";
import { UserSummaryCells } from "@/components/users/detail/summary-cells";
import { resolveUserStatus } from "@/lib/users/status";

const club = { clubName: "Club Orión", sectionName: "Conquistadores", roleName: "Miembro", logoSrc: null };
const currentClass = { name: "Amigo", logoSrc: null, yearLabel: "2026–2027", status: "CLUB_APPROVED" };

function renderCells(props: Partial<React.ComponentProps<typeof UserSummaryCells>> = {}) {
  return renderWithIntl(
    <UserSummaryCells
      club={club}
      currentClass={currentClass}
      status={resolveUserStatus({ active: true, postRegistration: { complete: true } })}
      isFamilyProfile={false}
      registeredOn="2 abr 2026"
      contact={{ kind: "email", email: "mateo@correo.test" }}
      {...props}
    />,
  );
}

describe("UserSummaryCells", () => {
  afterEach(cleanup);

  it("shows the four cells: club and cargo, current class, account, contact", () => {
    renderCells();
    expect(screen.getByText("Club y cargo")).toBeInTheDocument();
    expect(screen.getByText("Club Orión")).toBeInTheDocument();
    expect(screen.getByText("Conquistadores · Miembro")).toBeInTheDocument();
    expect(screen.getByText("Clase actual")).toBeInTheDocument();
    expect(screen.getByText("Amigo")).toBeInTheDocument();
    expect(screen.getByText("2026–2027")).toBeInTheDocument();
    expect(screen.getByText("Cuenta")).toBeInTheDocument();
    expect(screen.getByText("Activa")).toBeInTheDocument();
    expect(screen.getByText("Al día")).toBeInTheDocument();
    expect(screen.getByText("Contacto")).toBeInTheDocument();
    expect(screen.getByText("mateo@correo.test")).toBeInTheDocument();
  });

  it("a minor without email shows the guardian instead of a dash", () => {
    renderCells({
      isFamilyProfile: true,
      contact: {
        kind: "guardian",
        guardian: { name: "Marta Ríos", relationship: "Madre", email: "marta@correo.test", consentPending: false },
      },
    });
    expect(screen.getByText("Contacto por su tutor")).toBeInTheDocument();
    expect(screen.getByText("Marta Ríos")).toBeInTheDocument();
    expect(screen.getByText("Madre · marta@correo.test")).toBeInTheDocument();
    expect(screen.getByText("Perfil familiar: entra su tutor")).toBeInTheDocument();
    expect(screen.queryByText("—")).not.toBeInTheDocument();
  });

  it("says plainly when there is no guardian to reach", () => {
    renderCells({ contact: { kind: "no_email_only" } });
    expect(screen.getByText("Sin tutor registrado")).toBeInTheDocument();
  });

  it("an account to complete is flagged with its state and the «Por completar» chip", () => {
    renderCells({ status: resolveUserStatus({ active: true, postRegistration: { profile_picture_complete: true } }) });
    expect(screen.getByText("Post-registro 1 de 3")).toBeInTheDocument();
    expect(screen.getByText("Por completar")).toBeInTheDocument();
  });

  it("no class and no club read as such", () => {
    renderCells({ club: null, currentClass: null });
    expect(screen.getByText("Sin club")).toBeInTheDocument();
    expect(screen.getByText("Sin clase")).toBeInTheDocument();
  });

  it("tapping the investiture chip lists every state with the current one marked", async () => {
    const user = userEvent.setup();
    renderCells();

    await user.click(screen.getByRole("button", { name: /Investidura: Aprobada por club/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Estados de la investidura")).toBeInTheDocument();
    for (const label of ["En progreso", "Enviada a validación", "Aprobada por club", "Aprobada por campo", "Investido"]) {
      expect(within(dialog).getByText(label)).toBeInTheDocument();
    }
    expect(within(dialog).getByText("Estado actual")).toBeInTheDocument();
  });
});
