import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import esMessages from "../../../messages/es.json";
import type { MomSectionRow, MomWinner } from "@/lib/api/member-of-month";
import { flatEntries } from "@/lib/reports/delivery-model";

import { MomRowsTable } from "./mom-rows-table";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const MESSAGES = { reportsBoard: esMessages.reportsBoard, memberOfMonthBoard: esMessages.memberOfMonthBoard };

function winner(name: string, notified = true): MomWinner {
  return { user_id: name, name, image: null, points: 40, notified };
}

function row(overrides: Partial<MomSectionRow>): MomSectionRow {
  return {
    club_section_id: 1,
    club: { club_id: 10, name: "Club Orión" },
    club_type: { club_type_id: 1, name: "Conquistadores", slug: "pathfinders" },
    local_field: { id: 3, name: "Campo Norte" },
    kind: "winner",
    points: 40,
    notified: true,
    winners: [winner("Mateo Herrera")],
    evaluation: { evaluated_at: "2026-12-01T06:05:00Z", source: "auto", evaluated_by_name: null },
    ...overrides,
  };
}

function renderTable(rows: MomSectionRow[], onHistory = vi.fn()) {
  render(
    <NextIntlClientProvider locale="es" messages={MESSAGES} timeZone="America/Mexico_City">
      <MomRowsTable entries={flatEntries(rows)} caption="Secciones" target={null} onHistory={onHistory} />
    </NextIntlClientProvider>,
  );
  return onHistory;
}

afterEach(cleanup);

describe("MomRowsTable", () => {
  it("shows a section with no points as «Sin puntos» and nobody", () => {
    renderTable([row({ kind: "none", points: null, notified: null, winners: [] })]);
    expect(screen.getByText("Sin puntos")).toBeInTheDocument();
    expect(screen.getByText("Nadie sumó puntos")).toBeInTheDocument();
  });

  it("lists every winner of a tie, at most three names and the rest as «y N más»", () => {
    renderTable([
      row({
        kind: "tie",
        notified: false,
        winners: [winner("Ana"), winner("Beto"), winner("Carla"), winner("Dante", false)],
      }),
    ]);
    expect(screen.getByText("Empate")).toBeInTheDocument();
    expect(screen.getByText(/Ana, Beto, Carla/)).toHaveTextContent("Ana, Beto, Carla y 1 más");
    expect(screen.getByText("Sin avisar")).toBeInTheDocument();
  });

  it("shows a single winner without place numbers", () => {
    renderTable([row({})]);
    const table = screen.getByRole("table");
    expect(within(table).getByText("Mateo Herrera")).toBeInTheDocument();
    expect(within(table).getByText("Un ganador")).toBeInTheDocument();
    expect(within(table).getByText("Avisado")).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/1\.º|#1|1er lugar/);
  });

  it("opens the section's history", async () => {
    const onHistory = renderTable([row({ club_section_id: 77 })]);
    await userEvent.click(screen.getByRole("button", { name: "Historial de Club Orión · Conquistadores" }));
    expect(onHistory).toHaveBeenCalledWith(77);
  });

  it("shows «Sin evaluar» as a neutral chip", () => {
    renderTable([row({ kind: "not_evaluated", points: null, notified: null, winners: [], evaluation: null })]);
    const chip = screen.getByText("Sin evaluar").closest("[data-chip]");
    expect(chip).toHaveAttribute("data-chip", "notEvaluated");
  });
});
