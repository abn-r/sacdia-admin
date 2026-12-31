import { describe, expect, it } from "vitest";
import {
  calendarMonth,
  changePeriodKind,
  monthGridDays,
  periodContains,
  periodMonths,
  periodOf,
  readBoardView,
  readPeriod,
  shiftPeriod,
} from "./period";

const TODAY = "2026-11-24";

describe("readBoardView", () => {
  it("lands on «Por sección» on a first visit", () => {
    expect(readBoardView(undefined)).toBe("seccion");
    expect(readBoardView("otra", null)).toBe("seccion");
  });

  it("prefers the URL, then the remembered choice", () => {
    expect(readBoardView("lista", "calendario")).toBe("lista");
    expect(readBoardView(undefined, "calendario")).toBe("calendario");
    expect(readBoardView(["calendario", "lista"])).toBe("calendario");
  });
});

describe("readPeriod", () => {
  it("defaults to the quarter that holds today", () => {
    expect(readPeriod(undefined, undefined, TODAY)).toMatchObject({
      kind: "trimestre",
      from: "2026-10-01",
      to: "2026-12-31",
    });
  });

  it("reads a month and a year, and ignores an impossible date", () => {
    expect(readPeriod("mes", "2026-02-10", TODAY)).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(readPeriod("anio", "2025-06-01", TODAY)).toMatchObject({ from: "2025-01-01", to: "2025-12-31" });
    expect(readPeriod("mes", "2026-02-31", TODAY)).toMatchObject({ from: "2026-11-01" });
  });
});

describe("shiftPeriod", () => {
  it("moves by a quarter, a month or a year", () => {
    expect(shiftPeriod(periodOf("trimestre", TODAY), 1)).toBe("2027-01-01");
    expect(shiftPeriod(periodOf("mes", "2026-01-15"), -1)).toBe("2025-12-01");
    expect(shiftPeriod(periodOf("anio", TODAY), -1)).toBe("2025-01-01");
  });
});

describe("calendar month", () => {
  const quarter = periodOf("trimestre", TODAY);

  it("lists the months of the period", () => {
    expect(periodMonths(quarter)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(periodMonths(periodOf("anio", TODAY))).toHaveLength(12);
  });

  it("keeps ?cal= inside the period, else today's month, else the first", () => {
    expect(calendarMonth(quarter, "2026-12", TODAY)).toBe("2026-12");
    expect(calendarMonth(quarter, "2027-01", TODAY)).toBe("2026-11");
    expect(calendarMonth(periodOf("trimestre", "2026-04-02"), undefined, TODAY)).toBe("2026-04");
    expect(calendarMonth(periodOf("mes", "2026-02-02"), "2026-03", TODAY)).toBe("2026-02");
  });

  it("keeps the shown month when the calendar changes the period kind", () => {
    expect(changePeriodKind(quarter, "mes", TODAY, "2026-12")).toEqual({ fecha: "2026-12-01", cal: null });
    expect(changePeriodKind(periodOf("mes", "2026-12-01"), "anio", TODAY, "2026-12")).toEqual({
      fecha: "2026-12-01",
      cal: "2026-12",
    });
  });

  it("outside the calendar keeps today when the period held it", () => {
    expect(changePeriodKind(quarter, "mes", TODAY, null)).toEqual({ fecha: TODAY, cal: null });
    expect(changePeriodKind(periodOf("mes", "2026-02-01"), "anio", TODAY, null)).toEqual({
      fecha: "2026-02-01",
      cal: null,
    });
  });

  it("builds whole weeks from Monday", () => {
    const days = monthGridDays("2026-11");
    expect(days[0]).toBe("2026-10-26");
    expect(days.at(-1)).toBe("2026-12-06");
    expect(days.length % 7).toBe(0);
  });

  it("knows whether a day is in the period", () => {
    expect(periodContains(quarter, TODAY)).toBe(true);
    expect(periodContains(quarter, "2027-01-01")).toBe(false);
  });
});
