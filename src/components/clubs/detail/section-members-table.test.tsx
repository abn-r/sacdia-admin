import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/clubs/7",
  useSearchParams: () => new URLSearchParams(),
}));

import messages from "../../../../messages/es.json";
import { buildClubDetail, installRadixPolyfills } from "./detail-test-data";
import { SectionMembersTable } from "./section-members-table";

installRadixPolyfills();

function renderTable(props: { canViewProfiles?: boolean; showSection?: boolean } = {}) {
  const { canViewProfiles = true, showSection = true } = props;
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <SectionMembersTable
        groups={buildClubDetail().sectionMemberGroups}
        showSection={showSection}
        canViewProfiles={canViewProfiles}
        classYearLabel="2026"
      />
    </NextIntlClientProvider>,
  );
}

function bodyRows() {
  const table = screen.getByRole("table");
  return within(table).getAllByRole("row").slice(1);
}

afterEach(cleanup);

describe("SectionMembersTable", () => {
  it("lists every person once with section, role, class of the year and investiture", () => {
    renderTable();

    expect(screen.getByRole("columnheader", { name: "Clase 2026" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Investidura" })).toBeInTheDocument();
    const rows = bodyRows();
    expect(rows).toHaveLength(6);
    const iker = rows.find((row) => row.textContent?.includes("Iker Montes"));
    expect(iker).toHaveTextContent("Conquistadores");
    expect(iker).toHaveTextContent("Amigo");
  });

  it("writes «Miembro» in muted text so the position stands out", () => {
    renderTable();

    const iker = bodyRows().find((row) => row.textContent?.includes("Iker Montes"));
    const plain = within(iker as HTMLElement).getByText("Miembro");
    expect(plain).toHaveClass("text-muted-foreground");
    const mateo = bodyRows().find((row) => row.textContent?.includes("Mateo Herrera"));
    expect(mateo).toHaveTextContent("Director");
  });

  it("splits the board from plain members", async () => {
    renderTable();

    await userEvent.click(screen.getByRole("radio", { name: "Directiva" }));
    expect(bodyRows().every((row) => !row.textContent?.includes("Iker Montes"))).toBe(true);
    expect(bodyRows().some((row) => row.textContent?.includes("Mateo Herrera"))).toBe(true);

    await userEvent.click(screen.getByRole("radio", { name: "Miembros" }));
    expect(bodyRows().every((row) => !row.textContent?.includes("Mateo Herrera"))).toBe(true);
  });

  it("filters by name and offers to clear when nothing matches", async () => {
    renderTable();

    await userEvent.type(screen.getByLabelText("Buscar miembro"), "tomás");
    expect(bodyRows()).toHaveLength(1);

    await userEvent.clear(screen.getByLabelText("Buscar miembro"));
    await userEvent.type(screen.getByLabelText("Buscar miembro"), "zzz");
    expect(screen.getByText("Sin resultados")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(bodyRows()).toHaveLength(6);
  });

  it("offers «Ver perfil» only to people who can open profiles", () => {
    renderTable({ canViewProfiles: false });

    expect(screen.queryByRole("button", { name: /^Acciones de/ })).not.toBeInTheDocument();
  });

  it("never shows contact data", () => {
    renderTable();

    const table = screen.getByRole("table");
    expect(table).not.toHaveTextContent("@");
    expect(within(table).queryByRole("columnheader", { name: /Correo|Teléfono/ })).toBeNull();
  });
});
