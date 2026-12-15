import { describe, expect, it } from "vitest";
import type { NotificationCategoryRow } from "@/lib/api/notifications";
import { categoriesFinding, categoryChangeKinds, categoryNavigationOrder, splitCategories } from "./categories";

const row = (id: string, patch: Partial<NotificationCategoryRow> = {}): NotificationCategoryRow => ({
  id,
  mobileEnabled: true,
  defaultEnabled: true,
  mobileAppVisible: true,
  legacy: false,
  legacy_target: null,
  sources: [],
  reach: 0,
  sent_30d: { people: 0, read: 0 },
  last_change: null,
  ...patch,
});

const rows = [
  row("camporees", { legacy: true, legacy_target: "reminders", mobileEnabled: false }),
  row("reminders"),
  row("activities", { mobileEnabled: false }),
  row("investiture", { legacy: true, legacy_target: "approvals", mobileEnabled: false }),
];

describe("categories", () => {
  it("splits live and legacy in catalog order", () => {
    const { live, legacy } = splitCategories(rows);
    expect(live.map((r) => r.id)).toEqual(["activities", "reminders"]);
    expect(legacy.map((r) => r.id)).toEqual(["investiture", "camporees"]);
    expect(categoryNavigationOrder(rows)).toEqual(["activities", "reminders", "investiture", "camporees"]);
  });

  it("counts the finding over live categories only", () => {
    expect(categoriesFinding(rows)).toEqual({ on: 1, live: 2, legacy: 2 });
  });

  it("reads one change per switch that moved", () => {
    expect(
      categoryChangeKinds({
        before: { mobileEnabled: true, defaultEnabled: true },
        after: { mobileEnabled: false, defaultEnabled: true },
      }),
    ).toEqual(["appOff"]);
    expect(categoryChangeKinds({ before: {}, after: { defaultEnabled: true } })).toEqual(["defaultOn"]);
  });
});
