/** Fictional inventory data for tests (Club Orión, Mateo Herrera). */
import type {
  InventoryClubOverview,
  InventoryOverviewItem,
  InventoryOverviewSection,
  InventorySummary,
  InventorySummaryClub,
} from "@/lib/api/inventory";

const FIELD = { local_field_id: 3, name: "Campo Orión" };

export function summaryClub(overrides: Partial<InventorySummaryClub> = {}): InventorySummaryClub {
  return {
    club_id: 10,
    name: "Club Orión",
    local_field: FIELD,
    sections: [{ club_section_id: 101, club_type_id: 2, club_type_name: "Conquistadores" }],
    items: 12,
    pieces: 40,
    regular: 1,
    bad: 0,
    value_estimated: "15000.00",
    last_change_at: "2026-12-09T10:00:00Z",
    attention: false,
    ...overrides,
  };
}

export function summary(clubs: InventorySummaryClub[], multiField = false): InventorySummary {
  return {
    viewer: { multi_field: multiField, can_create: true, can_delete: true },
    totals: {
      clubs: clubs.length,
      attention_clubs: clubs.filter((c) => c.attention).length,
      bad_items: clubs.reduce((s, c) => s + c.bad, 0),
    },
    clubs,
  };
}

export function overviewItem(overrides: Partial<InventoryOverviewItem> = {}): InventoryOverviewItem {
  return {
    inventory_id: 1,
    name: "Casa de campaña 4 personas",
    description: null,
    inventory_category_id: 5,
    category: { category_id: 5, name: "Campamento" },
    amount: 4,
    club_section_id: 101,
    condition: "bueno",
    serial_number: null,
    purchase_date: null,
    estimated_value: 1500,
    location: "Bodega",
    assigned_to: "Mateo Herrera",
    notes: null,
    active: true,
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    evidences: [],
    last_change_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

export function overviewSection(
  items: InventoryOverviewItem[],
  overrides: Partial<InventoryOverviewSection> = {},
): InventoryOverviewSection {
  return {
    club_section_id: 101,
    club_type_id: 2,
    club_type_name: "Conquistadores",
    counts: {
      items: items.length,
      regular: items.filter((i) => i.condition === "regular").length,
      bad: items.filter((i) => i.condition === "malo").length,
    },
    items,
    ...overrides,
  };
}

export function clubOverview(
  sections: InventoryOverviewSection[],
  viewer: InventoryClubOverview["viewer"] = { can_create: true, can_update: true, can_delete: true },
): InventoryClubOverview {
  const items = sections.flatMap((s) => s.items);
  return {
    club: { club_id: 10, name: "Club Orión", local_field: FIELD },
    summary: {
      sections: sections.length,
      items: items.length,
      pieces: items.reduce((s, i) => s + i.amount, 0),
      regular: items.filter((i) => i.condition === "regular").length,
      bad: items.filter((i) => i.condition === "malo").length,
      value_estimated: "9000.00",
      last_change_at: "2026-12-09T10:00:00Z",
    },
    sections,
    viewer,
  };
}

/** Two sections: Conquistadores (tent Bueno, lantern Malo, rope Regular) and Aventureros (empty). */
export function orionOverview(viewer?: InventoryClubOverview["viewer"]): InventoryClubOverview {
  return clubOverview(
    [
      overviewSection([
        overviewItem(),
        overviewItem({
          inventory_id: 2,
          name: "Linterna recargable",
          condition: "malo",
          amount: 2,
          estimated_value: 300,
          inventory_category_id: 6,
          category: { category_id: 6, name: "Iluminación" },
          serial_number: "LT-778",
          assigned_to: null,
        }),
        overviewItem({ inventory_id: 3, name: "Cuerda de nylon", condition: "regular", amount: 10, estimated_value: null }),
      ]),
      overviewSection([], { club_section_id: 102, club_type_id: 1, club_type_name: "Aventureros" }),
    ],
    viewer,
  );
}
