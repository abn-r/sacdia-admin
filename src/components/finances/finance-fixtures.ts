import type { Finance } from "@/lib/api/finances";

/** Fictional movement for tests (Club Orión, Unión Sierra Norte). */
export function makeFinance(overrides: Partial<Finance> = {}): Finance {
  return {
    finance_id: 1,
    year: 2026,
    month: 11,
    amount: 1200,
    description: "Cuotas de noviembre",
    club_type_id: 1,
    finance_category_id: 1,
    finance_date: "2026-11-10T00:00:00.000Z",
    club_section_id: 10,
    active: true,
    period_closed: false,
    finances_categories: { name: "Cuotas", type: 0 },
    created_by_name: "Mateo Herrera",
    created_at: "2026-11-10T16:20:00.000Z",
    evidence_count: 0,
    evidences: [],
    post_closing_change_count: 0,
    deleted: false,
    ...overrides,
  } as Finance;
}
