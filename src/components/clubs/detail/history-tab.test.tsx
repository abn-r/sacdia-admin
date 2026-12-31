import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const getHistory = vi.fn();
vi.mock("@/lib/api/club-detail", () => ({
  getClubHistoryFromClient: (...args: unknown[]) => getHistory(...args),
}));

import messages from "../../../../messages/es.json";
import { buildClubDetail, installRadixPolyfills } from "./detail-test-data";
import { HistoryTab } from "./history-tab";

const sections = buildClubDetail().sectionMemberGroups;
const TODAY = "2026-12-05";

type Item = {
  audit_log_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  summary: string | null;
  actor: { user_id: string; name: string; paternal_last_name: string | null } | null;
  created_at: string;
  section_id?: number | null;
  kind?: string | null;
  details?: Record<string, string | number | boolean | null> | null;
};

const mateo = { user_id: "u", name: "Mateo", paternal_last_name: "Herrera" };

const roleAssigned: Item = {
  audit_log_id: "9",
  entity_type: "club_role_assignment",
  entity_id: "a1",
  action: "UPDATED",
  summary: "Asignado secretary: Carla Núñez",
  actor: mateo,
  created_at: "2026-12-05T18:40:00.000Z", // 12:40 in Mexico City
  section_id: 11,
  kind: "CLUB_ROLE_ASSIGNED",
  details: { role_name: "secretary", target_name: "Carla Núñez" },
};

const feeChanged: Item = {
  audit_log_id: "8",
  entity_type: "club_section",
  entity_id: "11",
  action: "UPDATED",
  summary: null,
  actor: null,
  created_at: "2026-12-04T18:00:00.000Z",
  section_id: 11,
  kind: "SECTION_UPDATED",
  details: { field: "fee", from: 250, to: 300 },
};

const clubUpdated: Item = {
  audit_log_id: "7",
  entity_type: "club",
  entity_id: "7",
  action: "UPDATED",
  summary: null,
  actor: { user_id: "u2", name: "Lucía", paternal_last_name: "Gómez" },
  created_at: "2026-11-21T18:40:00.000Z",
  section_id: null,
  kind: "CLUB_UPDATED",
  details: null,
};

const legacy: Item = {
  audit_log_id: "6",
  entity_type: "club_section",
  entity_id: "12",
  action: "UPDATED",
  summary: "Habilitó la sección Aventureros",
  actor: mateo,
  created_at: "2026-11-21T17:00:00.000Z",
};

const page = (items: Item[], nextCursor: string | null = null) => ({ items, next_cursor: nextCursor });

function renderTab() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <HistoryTab clubId={7} sections={sections} today={TODAY} />
    </NextIntlClientProvider>,
  );
}

const rowOf = (element: HTMLElement) => element.closest("li") as HTMLElement;

installRadixPolyfills();

beforeEach(() => getHistory.mockReset());
afterEach(cleanup);

describe("HistoryTab", () => {
  it("groups events by day with Hoy, Ayer and a dated heading", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned, feeChanged, clubUpdated]));
    renderTab();

    expect(await screen.findByRole("heading", { level: 3, name: "Hoy" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Ayer" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Sábado, 21 de noviembre" })).toBeInTheDocument();
  });

  it("writes the sentence from the event facts with the actor first and the time in Mexico City", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned]));
    renderTab();

    const target = await screen.findByText("Carla Núñez");
    expect(target.tagName).toBe("B");
    const row = rowOf(target);
    expect(target.closest("p")).toHaveTextContent(/^Mateo Herrera asignó a Carla Núñez como \S+/);
    expect(row.querySelector("time")).toHaveTextContent("12:40");
    expect(row.textContent).not.toContain("secretary");
  });

  it("shows the section name as a tag, and Club for club-wide events", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned, clubUpdated]));
    renderTab();

    const assigned = rowOf(await screen.findByText("Carla Núñez"));
    expect(assigned).toHaveTextContent("Conquistadores");
    const updated = rowOf(screen.getByText(/actualizó los datos del club/));
    expect(updated).toHaveTextContent("Lucía Gómez");
    expect(within(updated).getByText("Club")).toBeInTheDocument();
  });

  it("shows a fee change as a from-to chip and attributes system events to Sistema", async () => {
    getHistory.mockResolvedValueOnce(page([feeChanged]));
    renderTab();

    const row = rowOf(await screen.findByText(/cambió la cuota/));
    expect(row).toHaveTextContent(/Sistema cambió la cuota/);
    const chip = row.querySelector("s")?.parentElement as HTMLElement;
    expect(chip).toHaveTextContent(/250.*300/);
    expect(within(chip).getByLabelText("cambió a")).toBeInTheDocument();
    expect(row.querySelector("s")?.textContent).toMatch(/\$\s?250/);
  });

  it("falls back to the server summary for events without a known kind", async () => {
    getHistory.mockResolvedValueOnce(page([legacy]));
    renderTab();

    const row = rowOf(await screen.findByText(/Habilitó la sección Aventureros/));
    expect(row).toHaveTextContent("Mateo Herrera");
    expect(row).toHaveTextContent("Aventureros");
  });

  it("filters by section with pressed chips that carry their counts", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned, feeChanged, clubUpdated]));
    renderTab();
    await screen.findByText("Carla Núñez");

    const all = screen.getByRole("button", { name: /^Todo\s*3$/ });
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Club\s*1$/ })).toHaveAttribute("aria-pressed", "false");
    const conquistadores = screen.getByRole("button", { name: /^Conquistadores\s*2$/ });

    await userEvent.click(conquistadores);

    expect(conquistadores).toHaveAttribute("aria-pressed", "true");
    expect(all).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Carla Núñez")).toBeInTheDocument();
    expect(screen.queryByText(/actualizó los datos del club/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^Club\s*1$/ }));
    expect(screen.getByText(/actualizó los datos del club/)).toBeInTheDocument();
    expect(screen.queryByText("Carla Núñez")).not.toBeInTheDocument();
  });

  it("filters by type of change with the select", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned, feeChanged, clubUpdated]));
    renderTab();
    await screen.findByText("Carla Núñez");

    const select = screen.getByRole("combobox", { name: "Tipo de cambio" });
    expect(select).toHaveTextContent("Todos los cambios");
    await userEvent.click(select);
    expect(await screen.findByRole("option", { name: "Cargos" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Secciones" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: "Datos del club" }));

    expect(screen.getByText(/actualizó los datos del club/)).toBeInTheDocument();
    expect(screen.queryByText("Carla Núñez")).not.toBeInTheDocument();
    expect(screen.queryByText(/cambió la cuota/)).not.toBeInTheDocument();
  });

  it("shows a no-results state when the filters leave nothing", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned]));
    renderTab();
    await screen.findByText("Carla Núñez");

    await userEvent.click(screen.getByRole("button", { name: /^Club\s*0$/ }));

    expect(screen.getByText("Sin cambios con estos filtros")).toBeInTheDocument();
  });

  it("shows an error, never an empty history, when the first page fails", async () => {
    getHistory.mockRejectedValueOnce(new Error("boom"));
    renderTab();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("Sin cambios registrados")).not.toBeInTheDocument();

    getHistory.mockResolvedValueOnce(
      page([{ ...legacy, summary: "Creó el club", actor: null }]),
    );
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText(/Creó el club/)).toBeInTheDocument();
    expect(screen.getByText("Sistema")).toBeInTheDocument();
  });

  it("keeps the loaded events and warns when loading more fails", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned], "1"));
    renderTab();
    await screen.findByText("Carla Núñez");

    getHistory.mockRejectedValueOnce(new Error("boom"));
    await userEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    await waitFor(() => expect(screen.getByText(/No pudimos actualizar/)).toBeInTheDocument());
    expect(screen.getByText("Carla Núñez")).toBeInTheDocument();
  });

  it("warns that filters only cover loaded events, but only with a filter active and a next page", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned, clubUpdated], "1"));
    renderTab();
    await screen.findByText("Carla Núñez");
    // A next page exists but no filter is active.
    expect(screen.queryByRole("note")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^Conquistadores/ }));
    expect(screen.getByRole("note")).toHaveTextContent("Filtrando solo los eventos ya cargados");
  });

  it("does not warn when a filter is active but everything is loaded", async () => {
    getHistory.mockResolvedValueOnce(page([roleAssigned, clubUpdated]));
    renderTab();
    await screen.findByText("Carla Núñez");

    await userEvent.click(screen.getByRole("button", { name: /^Conquistadores/ }));

    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });
});
