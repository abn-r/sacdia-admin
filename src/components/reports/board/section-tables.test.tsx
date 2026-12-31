import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import esMessages from "../../../../messages/es.json";
import type { MonthlyDeliveryRow } from "@/lib/api/reports-delivery";
import { flatEntries, monthlyNeedsAttention } from "@/lib/reports/delivery-model";

import { MonthlyRowsTable } from "./section-tables";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const row = (id: number, clubName: string, over: Partial<MonthlyDeliveryRow> = {}): MonthlyDeliveryRow => ({
  club_section_id: id,
  club: { club_id: id, name: clubName },
  club_type: { club_type_id: 2, slug: "conquistadores", name: "Conquistadores" },
  local_field: null,
  union: null,
  enrollment_status: "active",
  counts_in_totals: true,
  monthly_report_id: `r-${id}`,
  status: "submitted",
  state: "empty",
  capture_kind: null,
  has_club_data: false,
  cut_at: "2026-12-05T23:00:00.000Z",
  at_year_close: false,
  days_late: 0,
  late_reason: null,
  delivered_at: "2026-12-05T23:00:00.000Z",
  delivered_via: "cut",
  member_count: 10,
  activities_count: 2,
  ...over,
});

afterEach(cleanup);

describe("MonthlyRowsTable", () => {
  it("says which report does not add to the total, and only that one", () => {
    const enrolled = row(1, "Club Orión");
    const notEnrolled = row(2, "Club Alba", { enrollment_status: "rejected", counts_in_totals: false });
    render(
      <NextIntlClientProvider locale="es" messages={{ reportsBoard: esMessages.reportsBoard }} timeZone="America/Mexico_City">
        <MonthlyRowsTable
          entries={flatEntries([enrolled, notEnrolled], "club")}
          caption="Secciones"
          target={{ kind: "page", hrefOf: (id) => `/${id}` }}
          month={11}
          yearEnd={null}
        />
      </NextIntlClientProvider>,
    );

    const note = "Sin inscripción activa: no suma al total";
    expect(screen.getAllByText(note)).toHaveLength(1);
    const albaRow = screen.getByText("Club Alba").closest("tr")!;
    expect(within(albaRow).getByText(note)).toBeInTheDocument();
    expect(monthlyNeedsAttention(enrolled)).toBe(true);
    expect(monthlyNeedsAttention(notEnrolled)).toBe(false);
  });
});
