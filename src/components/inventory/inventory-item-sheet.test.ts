import { describe, expect, it } from "vitest";
import type { InventoryHistoryEntry } from "@/lib/api/inventory";
import { historyRows } from "./inventory-item-sheet";

const MATEO = { user_id: "u-2", name: "Mateo", paternal_last_name: "Herrera", avatar_url: null };

function entry(overrides: Partial<InventoryHistoryEntry>): InventoryHistoryEntry {
  return {
    history_id: 1,
    action: "UPDATE",
    field_changed: null,
    old_value: null,
    new_value: null,
    performed_by: MATEO,
    created_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

describe("historyRows", () => {
  it("collapses the two CREATE rows of one creation into one", () => {
    const rows = historyRows([
      entry({ history_id: 1, action: "CREATE", field_changed: "name", new_value: "Linterna" }),
      entry({ history_id: 2, action: "CREATE", field_changed: "amount", new_value: "2" }),
    ]);
    expect(rows).toEqual([{ kind: "created", key: "create-2026-12-01T10:00:00Z", by: "Mateo Herrera", at: "2026-12-01T10:00:00Z" }]);
  });

  it("reads active true → false as a deletion and keeps field changes", () => {
    const rows = historyRows([
      entry({ history_id: 3, field_changed: "condition", old_value: "regular", new_value: "malo" }),
      entry({ history_id: 4, action: "DELETE", field_changed: "active", old_value: "true", new_value: "false", performed_by: null }),
    ]);
    expect(rows[0]).toMatchObject({ kind: "change", field: "condition", from: "regular", to: "malo", by: "Mateo Herrera" });
    expect(rows[1]).toMatchObject({ kind: "deleted", by: null });
  });
});
