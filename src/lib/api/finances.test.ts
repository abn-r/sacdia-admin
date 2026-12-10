import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...original, apiRequest: vi.fn() };
});

import { apiRequest } from "@/lib/api/client";
import {
  getFinanceOverview,
  getFinancePostClosingChanges,
  listFinances,
  normalizeFinance,
  normalizeFinanceOverview,
  normalizeFinancePostClosingChanges,
  normalizeFinanceSummary,
  normalizePaginatedFinances,
} from "./finances";

const mockRequest = vi.mocked(apiRequest);

beforeEach(() => {
  mockRequest.mockReset();
});

const LEGACY_ROW = {
  finance_id: 7,
  year: 2026,
  month: 11,
  amount: 480,
  description: "Material de campamento",
  club_type_id: 2,
  finance_category_id: 4,
  finance_date: "2026-11-09",
  club_section_id: 12,
  active: true,
  period_closed: false,
};

describe("normalizeFinance (finances rework fields)", () => {
  it("falls back to safe defaults when an older backend omits the new fields", () => {
    const finance = normalizeFinance({
      ...LEGACY_ROW,
      evidences: [
        { evidence_id: 1, finance_id: 7, url: "https://x/1.jpg", file_name: "1.jpg", file_type: "image/jpeg" },
      ],
    });

    expect(finance).toMatchObject({
      post_closing_note: null,
      created_by_name: null,
      modified_by_name: null,
      period_closed_at: null,
      post_closing_change_count: 0,
      deleted: false,
      deletion: null,
    });
    // No evidence_count from the server: it is derived from the evidences it did send.
    expect(finance?.evidence_count).toBe(1);
  });

  it("reads the new fields when the backend sends them", () => {
    const finance = normalizeFinance({
      ...LEGACY_ROW,
      period_closed: true,
      created_by_name: "  Mateo Herrera ",
      modified_by_name: "Lucía Vega",
      evidence_count: 2,
      period_closed_at: "2026-12-01T06:00:00.000Z",
      post_closing_change_count: 3,
      post_closing_note: "Corrección de monto",
      deleted: true,
      deletion: {
        deleted_at: "2026-12-04T10:00:00.000Z",
        deleted_by_name: "Lucía Vega",
        note: "Captura duplicada",
      },
    });

    expect(finance).toMatchObject({
      created_by_name: "Mateo Herrera",
      modified_by_name: "Lucía Vega",
      evidence_count: 2,
      period_closed_at: "2026-12-01T06:00:00.000Z",
      post_closing_change_count: 3,
      post_closing_note: "Corrección de monto",
      deleted: true,
      deletion: {
        deleted_at: "2026-12-04T10:00:00.000Z",
        deleted_by_name: "Lucía Vega",
        note: "Captura duplicada",
      },
    });
  });

  it("ignores malformed values instead of throwing", () => {
    const finance = normalizeFinance({
      ...LEGACY_ROW,
      created_by_name: 42,
      evidence_count: "many",
      post_closing_change_count: -1,
      deletion: "gone",
      period_closed_at: "",
    });

    expect(finance).toMatchObject({
      created_by_name: null,
      evidence_count: 0,
      post_closing_change_count: 0,
      deletion: null,
      period_closed_at: null,
    });
  });
});

describe("normalizePaginatedFinances", () => {
  it("reads meta.viewer and denies closed-month writes when it is missing", () => {
    const allowed = normalizePaginatedFinances({
      data: [LEGACY_ROW],
      meta: { total: 1, page: 1, limit: 20, viewer: { can_write_closed_period: true } },
    });
    const legacy = normalizePaginatedFinances({
      data: [LEGACY_ROW],
      meta: { total: 1, page: 1, limit: 20 },
    });

    expect(allowed.viewer).toEqual({ can_write_closed_period: true });
    expect(legacy.viewer).toEqual({ can_write_closed_period: false });
    expect(legacy.data).toHaveLength(1);
  });
});

describe("normalizeFinanceSummary", () => {
  it("adds closing instant, ecclesiastical year and viewer", () => {
    const summary = normalizeFinanceSummary(
      {
        club_id: 5,
        period: "2026-11",
        total_income: 1000,
        total_expense: 400,
        net: 600,
        balance: 2600,
        movement_count: 4,
        year_income: 9000,
        year_expenses: 4000,
        period_closed: true,
        period_closed_at: "2026-12-01T06:00:00.000Z",
        ecclesiastical_year: {
          year_id: 9,
          name: "2026",
          start_date: "2026-01-01",
          end_date: "2026-12-31",
        },
        viewer: { can_write_closed_period: true },
      },
      5,
    );

    expect(summary.period_closed_at).toBe("2026-12-01T06:00:00.000Z");
    expect(summary.ecclesiastical_year).toEqual({
      year_id: 9,
      name: "2026",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
    });
    expect(summary.viewer).toEqual({ can_write_closed_period: true });
  });

  it("keeps working with an older summary payload", () => {
    const summary = normalizeFinanceSummary({ total_income: 10, total_expense: 4 }, 5);

    expect(summary).toMatchObject({
      club_id: 5,
      net: 6,
      period_closed: null,
      period_closed_at: null,
      ecclesiastical_year: null,
      viewer: { can_write_closed_period: false },
    });
  });
});

describe("normalizeFinanceOverview", () => {
  const ROW = {
    club_id: 5,
    club_name: "Club Orión",
    local_field: { local_field_id: 2, name: "Campo Sierra Norte" },
    income: 1190,
    expenses: 3550,
    net: -2360,
    balance: 26310,
    movements: 4,
    months_without_movements: 1,
    missed_months: [3, 13],
    last_movement_at: "2026-12-09T00:00:00.000Z",
  };

  it("reads sections, closing state and closed months", () => {
    const overview = normalizeFinanceOverview({
      period: "2026-11",
      data: [
        {
          ...ROW,
          sections: [
            { club_section_id: 31, club_type_id: 1, club_type_name: "Aventureros", active: true },
            { club_section_id: 32, club_type_id: 2, club_type_name: "Conquistadores", active: false },
            { club_section_id: 0, club_type_id: 3, club_type_name: "Sin id", active: true },
          ],
          period_closed: true,
          period_closed_at: "2026-12-01T06:00:00.000Z",
          closed_months: [11, 2, 99, 1],
        },
      ],
      totals: { income: 1190, expenses: 3550, net: -2360, balance: 26310, movements: 4 },
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });

    const row = overview.data[0];
    expect(row.sections).toEqual([
      { club_section_id: 31, club_type_id: 1, club_type_name: "Aventureros", active: true },
      { club_section_id: 32, club_type_id: 2, club_type_name: "Conquistadores", active: false },
    ]);
    expect(row.period_closed).toBe(true);
    expect(row.period_closed_at).toBe("2026-12-01T06:00:00.000Z");
    expect(row.closed_months).toEqual([1, 2, 11]);
    expect(row.missed_months).toEqual([3]);
  });

  it("defaults the new columns for an older backend without breaking the row", () => {
    const overview = normalizeFinanceOverview({ data: [ROW] });
    const row = overview.data[0];

    expect(row.sections).toEqual([]);
    expect(row.period_closed).toBeNull();
    expect(row.period_closed_at).toBeNull();
    expect(row.closed_months).toEqual([]);
    expect(row.balance).toBe(26310);
    expect(overview.meta.total).toBe(1);
  });

  it("is what getFinanceOverview returns", async () => {
    mockRequest.mockResolvedValueOnce({ data: [ROW], meta: { total: 1 } });

    const overview = await getFinanceOverview({ year: 2026, month: 11, localFieldId: 2 });

    expect(mockRequest).toHaveBeenCalledWith("/finances/overview", {
      params: { local_field_id: 2, year: 2026, month: 11 },
    });
    expect(overview.data[0].sections).toEqual([]);
  });
});

describe("listFinances filters", () => {
  it("sends type, trimmed search and post_closing only when set", async () => {
    mockRequest.mockResolvedValue({ data: [], meta: { total: 0 } });

    await listFinances(5, {
      year: 2026,
      month: 11,
      type: "expense",
      search: "  lonas  ",
      postClosing: "changed",
    });
    expect(mockRequest).toHaveBeenLastCalledWith("/clubs/5/finances", {
      params: {
        year: 2026,
        month: 11,
        type: "expense",
        search: "lonas",
        post_closing: "changed",
      },
    });

    await listFinances(5, { year: 2026, search: "   " });
    expect(mockRequest).toHaveBeenLastCalledWith("/clubs/5/finances", {
      params: { year: 2026 },
    });
  });

  it("caps the search at the 200 characters the backend accepts", async () => {
    mockRequest.mockResolvedValue({ data: [] });

    await listFinances(5, { search: "a".repeat(250) });

    const call = mockRequest.mock.calls.at(-1);
    expect((call?.[1] as { params: { search: string } }).params.search).toHaveLength(200);
  });
});

describe("post-closing changes", () => {
  const RAW = {
    data: [
      {
        id: "12",
        action: "update",
        created_at: "2026-12-04T10:00:00.000Z",
        actor: { user_id: "u-1", name: "Lucía Vega" },
        note: "Corrección de monto",
        from_period: { year: 2026, month: 11 },
        to_period: { year: 2026, month: 11 },
        closed_periods: [{ year: 2026, month: 11, closed_at: "2026-12-01T06:00:00.000Z" }],
        changes: { amount: { from: 100, to: 120 }, description: { from: null, to: "Lonas" } },
      },
    ],
  };

  it("normalizes the history rows", () => {
    expect(normalizeFinancePostClosingChanges(RAW)).toEqual([
      {
        id: "12",
        action: "update",
        created_at: "2026-12-04T10:00:00.000Z",
        actor: { user_id: "u-1", name: "Lucía Vega" },
        note: "Corrección de monto",
        from_period: { year: 2026, month: 11 },
        to_period: { year: 2026, month: 11 },
        closed_periods: [{ year: 2026, month: 11, closed_at: "2026-12-01T06:00:00.000Z" }],
        changes: { amount: { from: 100, to: 120 }, description: { from: null, to: "Lonas" } },
      },
    ]);
  });

  it("survives empty, malformed and unknown rows", () => {
    expect(normalizeFinancePostClosingChanges(null)).toEqual([]);
    expect(normalizeFinancePostClosingChanges({ data: "nope" })).toEqual([]);

    const [row] = normalizeFinancePostClosingChanges({
      data: [null, { id: 3, action: "weird", changes: { amount: "bad" } }],
    });
    expect(row).toMatchObject({
      id: "3",
      action: "update",
      note: "",
      actor: { user_id: null, name: "" },
      closed_periods: [],
      changes: {},
    });
  });

  it("calls the post-closing-changes endpoint", async () => {
    mockRequest.mockResolvedValueOnce(RAW);

    const rows = await getFinancePostClosingChanges(42);

    expect(mockRequest).toHaveBeenCalledWith("/finances/42/post-closing-changes");
    expect(rows).toHaveLength(1);
  });
});
