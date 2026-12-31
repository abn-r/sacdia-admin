import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import esMessages from "../../../messages/es.json";
import type { MomCounts, MomCoverage, MomSectionRow } from "@/lib/api/member-of-month";

import { MomBoard } from "./mom-board";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard/member-of-month",
}));

const MESSAGES = { reportsBoard: esMessages.reportsBoard, memberOfMonthBoard: esMessages.memberOfMonthBoard };

const YEARS = [{ id: 1, start_date: "2026-01-01", end_date: "2026-12-31" }];

function counts(overrides: Partial<MomCounts>): MomCounts {
  return { sections: 0, evaluated: 0, winner: 0, tie: 0, none: 0, unnotified: 0, pending: 0, not_evaluated: 0, ...overrides };
}

function coverage(evaluatedAt: string | null, totals: MomCounts): MomCoverage {
  return {
    period: {
      year: 2026,
      month: 11,
      evaluated: true,
      evaluates_at: "2026-12-01T06:05:00Z",
      evaluated_at: evaluatedAt,
      at_year_close: false,
    },
    scope: { level: "local_field", id: 7, name: "Campo Valle", path: [{ level: "local_field", id: 7, name: "Campo Valle" }], club_count: 2, section_count: totals.sections },
    totals,
    children: [],
  };
}

const NOT_EVALUATED: MomSectionRow = {
  club_section_id: 1,
  club: { club_id: 10, name: "Club Orión" },
  club_type: { club_type_id: 1, name: "Conquistadores", slug: "pathfinders" },
  local_field: { id: 7, name: "Campo Valle" },
  kind: "not_evaluated",
  points: null,
  notified: null,
  winners: [],
  evaluation: null,
};

function renderBoard(data: MomCoverage, rows: MomSectionRow[]) {
  const page = { total: rows.length, page: 1, limit: 25, items: rows };
  render(
    <NextIntlClientProvider locale="es" messages={MESSAGES} timeZone="America/Mexico_City">
      <MomBoard
        period="2026-11"
        periodRef={{ kind: "monthly", year: 2026, month: 11 }}
        years={YEARS}
        view="territory"
        page={1}
        rootIsAll={false}
        coverage={data}
        attention={page}
        sections={page}
      />
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("MomBoard", () => {
  it("a due month without an evaluation on record never says «Evaluado el —»", () => {
    renderBoard(coverage(null, counts({ sections: 1, not_evaluated: 1 })), [NOT_EVALUATED]);

    expect(screen.getByText("Sin evaluación registrada")).toBeInTheDocument();
    expect(screen.getByText(/no tiene registrada la evaluación de noviembre/)).toBeInTheDocument();
    expect(screen.queryByText(/Evaluado el/)).not.toBeInTheDocument();
  });

  it("an evaluated month shows the date it was evaluated", () => {
    renderBoard(coverage("2026-12-01T06:05:00Z", counts({ sections: 1, evaluated: 1, none: 1 })), [
      { ...NOT_EVALUATED, kind: "none", evaluation: { evaluated_at: "2026-12-01T06:05:00Z", source: "auto", evaluated_by_name: null } },
    ]);

    expect(screen.getByText(/^Evaluado el /)).toBeInTheDocument();
    expect(screen.queryByText("Sin evaluación registrada")).not.toBeInTheDocument();
  });
});
