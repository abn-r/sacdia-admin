import { describe, expect, it } from "vitest";
import type { AnnualFolderEvaluationQueueItem } from "@/lib/api/annual-folders";
import {
  EMPTY_QUEUE_FILTERS,
  QUEUE_TABS,
  buildQueueParams,
  daysSince,
  daysUntil,
  defaultQueueTab,
  folderPathWithFocus,
  hasActiveQueueFilters,
  isLateInQueue,
  parseQueueTab,
  pointsGap,
  queueHeaderFacts,
  queueTotalPages,
  waitingSince,
} from "./queue";

const NOW = Date.parse("2026-12-15T12:00:00Z");

const item: AnnualFolderEvaluationQueueItem = {
  annual_folder_id: "f1",
  display_name: "Club Orión · Conquistadores · 2026",
  club_name: "Club Orión",
  club_section_name: "Conquistadores",
  club_type_name: "Conquistadores",
  local_field_name: "Campo Valle Norte",
  union_name: "Asociación Valle Alto",
  template_name: "Carpeta Conquistadores 2026",
  year_label: "2026",
  folder_status: "submitted",
  total_sections: 6,
  total_evidences: 9,
  submitted_sections_count: 3,
  preapproved_sections_count: 2,
  validated_sections_count: 1,
  rejected_sections_count: 1,
  pending_section_names: [],
  latest_submitted_at: "2026-12-10T10:00:00Z",
  created_at: null,
  situation: "por_evaluar",
  closable: false,
  closing_date: "2027-01-15",
  missing_required_sections_count: 0,
  closed_at: null,
  minimum_points: 250,
  total_earned_points: 126,
  total_max_points: 500,
  decided_sections_count: 2,
  requires_union_confirmation: true,
  oldest_submitted_at: "2026-12-01T10:00:00Z",
};

describe("queue tabs", () => {
  it("are the five exclusive situations, in the mockup order", () => {
    expect([...QUEUE_TABS]).toEqual([
      "por_evaluar",
      "en_union",
      "con_el_club",
      "lista_para_cerrar",
      "cerrada",
    ]);
  });

  it("parse falls back to the given default", () => {
    expect(parseQueueTab(null)).toBe("por_evaluar");
    expect(parseQueueTab("nope")).toBe("por_evaluar");
    expect(parseQueueTab("en_union")).toBe("en_union");
    expect(parseQueueTab("nope", "en_union")).toBe("en_union");
  });

  it("opens the union on its own tab and everyone else on «Por evaluar»", () => {
    expect(defaultQueueTab(true)).toBe("en_union");
    expect(defaultQueueTab(false)).toBe("por_evaluar");
  });
});

describe("buildQueueParams", () => {
  it("sends the situation of the tab and only the filters that are set", () => {
    expect(buildQueueParams("por_evaluar", EMPTY_QUEUE_FILTERS, 1, 20)).toEqual({
      situation: "por_evaluar",
      page: 1,
      limit: 20,
    });
    expect(buildQueueParams("cerrada", EMPTY_QUEUE_FILTERS, 2, 50).situation).toBe("cerrada");
  });

  it("serializes filters and clamps the page size to the API cap", () => {
    const params = buildQueueParams(
      "con_el_club",
      { search: " Orión ", clubTypeId: "2", unionId: "all", localFieldId: "4" },
      0,
      500,
    );
    expect(params).toEqual({
      situation: "con_el_club",
      page: 1,
      limit: 100,
      search: "Orión",
      club_type_id: 2,
      local_field_id: 4,
    });
  });
});

describe("hasActiveQueueFilters", () => {
  it("is false for the defaults and true once anything is set", () => {
    expect(hasActiveQueueFilters(EMPTY_QUEUE_FILTERS)).toBe(false);
    expect(hasActiveQueueFilters({ ...EMPTY_QUEUE_FILTERS, search: "x" })).toBe(true);
    expect(hasActiveQueueFilters({ ...EMPTY_QUEUE_FILTERS, clubTypeId: "3" })).toBe(true);
  });
});

describe("waiting and deadline", () => {
  it("counts whole days since a date and until a closing date", () => {
    expect(daysSince("2026-12-10T10:00:00Z", NOW)).toBe(5);
    expect(daysSince(null, NOW)).toBeNull();
    expect(daysUntil("2027-01-15", NOW)).toBe(31);
    expect(daysUntil("2026-12-15", NOW)).toBe(0);
    expect(daysUntil("2026-12-10", NOW)).toBe(-5);
  });

  it("waits since the oldest submitted apartado, else the latest submission", () => {
    expect(waitingSince(item)).toBe("2026-12-01T10:00:00Z");
    expect(waitingSince({ ...item, oldest_submitted_at: null })).toBe("2026-12-10T10:00:00Z");
    expect(waitingSince({ ...item, oldest_submitted_at: null, latest_submitted_at: null })).toBeNull();
  });

  it("is late from 10 days, only for folders that wait on a reviewer", () => {
    expect(isLateInQueue(item, NOW)).toBe(true); // 14 days
    expect(isLateInQueue({ ...item, oldest_submitted_at: "2026-12-10T00:00:00Z" }, NOW)).toBe(false);
    expect(isLateInQueue({ ...item, situation: "con_el_club" }, NOW)).toBe(false);
    expect(isLateInQueue({ ...item, situation: "en_union" }, NOW)).toBe(true);
  });

  it("only reports points missing for the minimum when below it", () => {
    expect(pointsGap(item)).toBe(124);
    expect(pointsGap({ ...item, total_earned_points: 300 })).toBe(0);
    expect(pointsGap({ ...item, minimum_points: null })).toBe(0);
  });
});

describe("queueTotalPages / folderPathWithFocus", () => {
  it("never returns less than one page", () => {
    expect(queueTotalPages(0, 20)).toBe(1);
    expect(queueTotalPages(41, 20)).toBe(3);
  });
  it("adds the union focus only on the union tab", () => {
    expect(folderPathWithFocus("/x/1", "en_union")).toBe("/x/1?focus=union");
    expect(folderPathWithFocus("/x/1", "por_evaluar")).toBe("/x/1");
  });
});

describe("queueHeaderFacts", () => {
  it("states the year and the deadline when every row agrees", () => {
    expect(queueHeaderFacts([item, item])).toEqual({ year: "2026", closingDate: "2027-01-15" });
  });
  it("omits the deadline when the rows differ or there are none", () => {
    expect(queueHeaderFacts([item, { ...item, closing_date: "2027-02-01" }]).closingDate).toBeNull();
    expect(queueHeaderFacts([])).toEqual({ year: null, closingDate: null });
  });
});
