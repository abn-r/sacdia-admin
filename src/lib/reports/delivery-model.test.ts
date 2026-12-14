import { describe, expect, it } from "vitest";

import type { MonthlyCounts } from "@/lib/api/reports-delivery";

import {
  exceptionTotal,
  groupByClub,
  momBreakdown,
  momKindChip,
  monthlyBreakdown,
  monthlyChip,
  orderByAttention,
  periodicBreakdown,
  periodicChip,
} from "./delivery-model";

const monthly: MonthlyCounts = {
  expected: 10,
  delivered_with_data: 5,
  delivered_empty: 2,
  late: 1,
  capture_with_data: 0,
  capture_empty: 1,
  not_opened: 1,
  generated_early: 0,
};

describe("chips", () => {
  it("uses the four visible monthly states", () => {
    expect(monthlyChip("late")).toEqual({ key: "late", tone: "destructive" });
    expect(monthlyChip("empty")).toEqual({ key: "empty", tone: "warning" });
    expect(monthlyChip("capture").key).toBe("capture");
    expect(monthlyChip("delivered").key).toBe("delivered");
  });

  it("tells running, closed and not generated apart", () => {
    expect(periodicChip({ report_id: null, status: null }).key).toBe("notGenerated");
    expect(periodicChip({ report_id: "4", status: "running" }).key).toBe("running");
    expect(periodicChip({ report_id: "4", status: "closed" }).key).toBe("closed");
  });

  it("shows no chip for a single winner and a neutral one for a section not evaluated", () => {
    expect(momKindChip("winner")).toBeNull();
    expect(momKindChip("not_evaluated")).toEqual({ key: "notEvaluated", tone: "neutral" });
  });
});

describe("breakdowns", () => {
  it("counts delivered with club data after the cut", () => {
    const b = monthlyBreakdown(monthly, false);
    expect(b.good).toBe(5);
    expect(b.parts.map((p) => [p.key, p.value])).toEqual([
      ["deliveredWithData", 5],
      ["deliveredEmpty", 2],
      ["capture", 2],
      ["late", 1],
    ]);
    expect(exceptionTotal(b)).toBe(3);
  });

  it("counts captured data while the month is open", () => {
    const b = monthlyBreakdown({ ...monthly, late: 0, capture_with_data: 4 }, true);
    expect(b.good).toBe(9);
    expect(b.parts.map((p) => p.key)).toEqual(["captured", "draftEmpty", "notOpened"]);
    expect(b.exceptions.map((e) => [e.key, e.value])).toEqual([
      ["notOpened", 1],
      ["draftEmpty", 1],
      ["late", 0],
    ]);
  });

  it("keeps not generated out of the periodic bar (it overlaps the others)", () => {
    const b = periodicBreakdown({ owed: 6, complete: 4, incomplete: 2, not_generated: 3, running: 2, closed: 1 });
    expect(b.parts.reduce((sum, p) => sum + p.value, 0)).toBe(6);
    expect(b.exceptions.find((e) => e.key === "notGenerated")?.value).toBe(3);
  });

  it("leaves pending sections out of the member of the month total", () => {
    const b = momBreakdown({
      sections: 10,
      evaluated: 7,
      winner: 5,
      tie: 1,
      none: 1,
      unnotified: 2,
      pending: 2,
      not_evaluated: 1,
    });
    expect(b.total).toBe(8);
    expect(b.good).toBe(6);
    expect(b.exceptions.map((e) => e.key)).toEqual(["notEvaluated", "none", "unnotified"]);
  });
});

describe("ordering", () => {
  it("puts children with pending work first", () => {
    const ordered = orderByAttention(
      [
        { name: "Campo Norte", section_count: 4, counts: { ...monthly, late: 0, delivered_empty: 0 } },
        { name: "Campo Sur", section_count: 4, counts: monthly },
        { name: "Campo Vacío", section_count: 0, counts: { ...monthly, expected: 0 } },
      ],
      (child) => monthlyBreakdown(child.counts, false),
    );
    expect(ordered.map((x) => x.child.name)).toEqual(["Campo Sur", "Campo Norte", "Campo Vacío"]);
  });

  it("groups sections by club with the clubs that need attention first", () => {
    const rows = [
      { id: 1, club: { club_id: 1, name: "Águilas" }, bad: false },
      { id: 2, club: { club_id: 2, name: "Orión" }, bad: false },
      { id: 3, club: { club_id: 2, name: "Orión" }, bad: true },
    ];
    const groups = groupByClub(rows, (row) => row.bad);
    expect(groups.map((g) => g.clubName)).toEqual(["Orión", "Águilas"]);
    expect(groups[0].rows.map((r) => r.id)).toEqual([3, 2]);
  });
});
