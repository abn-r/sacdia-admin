import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { AdminQuarterlyReport, PeriodicReportsPage } from "@/lib/api/reports";

window.HTMLElement.prototype.scrollIntoView = vi.fn();

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
  usePathname: () => "/dashboard/reports/quarterly",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/shared/selectors/club-select", () => ({
  ClubSelect: ({ placeholder, onChange }: { placeholder?: string; onChange: (id: number | null) => void }) => (
    <div>
      {placeholder}
      <button type="button" onClick={() => onChange(9)}>
        pick club 9
      </button>
    </div>
  ),
}));

vi.mock("@/components/shared/selectors/club-section-select", () => ({
  ClubSectionSelect: ({
    clubId,
    onChange,
  }: {
    clubId: number | null;
    onChange: (id: number | null) => void;
  }) => (
    <div data-testid="section-select" data-club={clubId ?? ""}>
      <button type="button" onClick={() => onChange(3)}>
        pick section 3
      </button>
      <button type="button" onClick={() => onChange(null)}>
        reset section
      </button>
    </div>
  ),
}));

import { QuarterlyReportsListClient } from "./quarterly-reports-list-client";

function report(overrides: Partial<AdminQuarterlyReport> = {}): AdminQuarterlyReport {
  return {
    quarterly_report_id: 11,
    club_id: 4,
    club_section_id: 7,
    year: 2026,
    quarter: 2,
    status: "draft",
    auto_generated_at: "2026-07-02T15:00:00.000Z",
    finalized_at: null,
    club: { club_id: 4, name: "Club Águilas" },
    ...overrides,
  };
}

function page(items: AdminQuarterlyReport[]): PeriodicReportsPage<AdminQuarterlyReport> {
  return { total: items.length, page: 1, limit: 20, items };
}

function renderList(
  data: PeriodicReportsPage<AdminQuarterlyReport>,
  searchParams: React.ComponentProps<typeof QuarterlyReportsListClient>["searchParams"] = {},
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <QuarterlyReportsListClient data={data} searchParams={searchParams} canDownload />
    </NextIntlClientProvider>,
  );
}

describe("QuarterlyReportsListClient", () => {
  beforeEach(() => pushMock.mockClear());
  afterEach(cleanup);

  it("renders a row per report with club, period, status and a link to the detail", () => {
    renderList(
      page([
        report(),
        report({
          quarterly_report_id: 12,
          quarter: 1,
          status: "finalized",
          finalized_at: "2026-04-10T12:00:00.000Z",
          finalized_by_user: { user_id: "u1", name: "Ana", paternal_last_name: "García" },
          club: { club_id: 5, name: "Club Pioneros" },
        }),
      ]),
    );

    const rows = screen.getAllByRole("row");
    // header + 2 body rows
    expect(rows).toHaveLength(3);

    const first = within(rows[1]);
    expect(first.getByRole("link", { name: "Club Águilas" })).toHaveAttribute(
      "href",
      "/dashboard/reports/quarterly/11",
    );
    expect(first.getByText("Trimestre 2 de 2026")).toBeInTheDocument();
    expect(first.getByText("En curso")).toBeInTheDocument();

    const second = within(rows[2]);
    expect(second.getByText("Cerrado")).toBeInTheDocument();
    expect(second.getByText("Ana García")).toBeInTheDocument();
  });

  it("shows the empty state when there are no reports", () => {
    renderList(page([]));

    expect(screen.getByText("Aún no hay informes trimestrales")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("explains an empty result caused by filters", () => {
    renderList(page([]), { status: "finalized" });

    expect(screen.getByText("Sin resultados")).toBeInTheDocument();
    expect(screen.queryByText("Aún no hay informes trimestrales")).not.toBeInTheDocument();
  });

  it("shows a failed load inside the table with its headers, never as an empty list", () => {
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <QuarterlyReportsListClient data={null} error={{ kind: "rateLimited" }} searchParams={{}} canDownload />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Club" })).toBeInTheDocument();
    expect(screen.queryByText("Aún no hay informes trimestrales")).not.toBeInTheDocument();
  });

  it("writes its filters under the quarterly tab of the single reports entry", () => {
    renderList(page([]));

    fireEvent.click(screen.getByLabelText("Estado"));
    fireEvent.click(screen.getByRole("option", { name: "Cerrado" }));

    expect(pushMock).toHaveBeenCalledWith("/dashboard/reports?tab=quarterly&status=finalized");
  });

  it("lists the reports as two-line rows on small screens", () => {
    renderList(page([report()]));

    const list = screen.getByRole("list", { name: "Informes" });
    expect(within(list).getByRole("link", { name: "Club Águilas" })).toBeInTheDocument();
    expect(within(list).getByText("En curso")).toBeInTheDocument();
  });
  it("filters by section of the chosen club", () => {
    renderList(page([]), { club_id: "4" });
    expect(screen.getByTestId("section-select").getAttribute("data-club")).toBe("4");
    fireEvent.click(screen.getByText("pick section 3"));
    expect(pushMock).toHaveBeenCalledTimes(1);
    const url = String(pushMock.mock.calls[0]?.[0]);
    expect(url).toContain("club_id=4");
    expect(url).toContain("club_section_id=3");
  });

  it("clears the section in the same update when the club changes", () => {
    renderList(page([]), { club_id: "4", club_section_id: "3" });
    fireEvent.click(screen.getByText("pick club 9"));
    expect(pushMock).toHaveBeenCalledTimes(1);
    const url = String(pushMock.mock.calls[0]?.[0]);
    expect(url).toContain("club_id=9");
    expect(url).not.toContain("club_section_id");
  });

  it("ignores the selector's own reset when no section is filtered", () => {
    renderList(page([]), { club_id: "9" });
    fireEvent.click(screen.getByText("reset section"));
    expect(pushMock).not.toHaveBeenCalled();
  });
});
