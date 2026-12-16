import { describe, expect, it } from "vitest";
import type { InvestitureRequest, InvestitureRequestPerson } from "@/lib/api/investiture-requests";
import {
  buildAgenda,
  buildLead,
  buildSections,
  daysSincePresented,
  defaultOrder,
  instantDay,
  nextToDecide,
  orderOf,
  resolveView,
  sharedWindow,
  splitByTab,
  todayFromNow,
  viewToParam,
  windowStatus,
} from "./agenda-model";

function person(id: string, date: string, status: InvestitureRequestPerson["status"] = "PENDING") {
  return {
    person_id: id,
    user_id: `u-${id}`,
    user_name: id,
    class_id: 1,
    class_name: "Amigo",
    section_name: null,
    enrollment_id: 1,
    investiture_date: date,
    status,
    can_authorize: true,
    authorization_comment: null,
    rejection_reason: null,
    system_reason: null,
    resolution_code: null,
    resolved_by_id: null,
    resolved_by_name: null,
    date_changed_by_id: null,
    date_changed_at: null,
  } satisfies InvestitureRequestPerson;
}

function request(id: string, club: string, people: InvestitureRequestPerson[], extra: Partial<InvestitureRequest> = {}) {
  return {
    request_id: id,
    club_section_id: 1,
    ecclesiastical_year_id: 7,
    club_name: club,
    section_name: "Conquistadores",
    district_name: "Norte",
    district_id: 1,
    created_at: "2026-12-01T10:00:00.000Z",
    people,
    ...extra,
  } satisfies InvestitureRequest;
}

const TODAY = "2026-12-15";
const OPEN_WINDOW = { start_date: "2026-12-01", end_date: "2026-12-20", state: "open" as const };

const overdue = request("r-over", "Cedros", [person("a", "2026-12-12"), person("b", "2026-12-12")]);
const soon = request("r-soon", "Orión", [person("c", "2026-12-19"), person("d", "2026-12-26", "INVESTED")]);
const later = request("r-later", "Faro", [person("e", "2026-12-26")]);
const done = request("r-done", "Roble", [person("f", "2026-12-05", "INVESTED"), person("g", "2026-12-05", "REJECTED_BY_PERSON")]);

describe("view param", () => {
  it("the URL wins over the saved choice, and the agenda is the default", () => {
    expect(resolveView("seccion", "agenda")).toBe("section");
    expect(resolveView(null, "seccion")).toBe("section");
    expect(resolveView("nonsense", null)).toBe("agenda");
    expect(viewToParam("section")).toBe("seccion");
  });
});

describe("today", () => {
  it("reads the civil day in the display zone", () => {
    expect(todayFromNow("2026-12-15T03:00:00.000Z")).toBe("2026-12-14");
    expect(todayFromNow("2026-12-15T18:00:00.000Z")).toBe("2026-12-15");
  });
});

describe("buildAgenda", () => {
  const window = windowStatus(OPEN_WINDOW, TODAY);

  it("groups by the real investiture day of whoever still waits, with their people count", () => {
    const items = buildAgenda([later, soon, overdue], "pending", { today: TODAY, window });
    const days = items.filter((item) => item.kind === "day");
    expect(days.map((d) => d.date)).toEqual(["2026-12-12", "2026-12-19", "2026-12-26"]);
    // `soon` has a resolved person on 26/12: only the pending one on the 19th places it.
    expect(days.map((d) => d.people)).toEqual([2, 1, 1]);
    expect(days[0]).toMatchObject({ overdue: true, offset: -3 });
    expect(days[1]).toMatchObject({ overdue: false, offset: 4 });
  });

  it("places the Hoy line before today's group and the window line after the day it closes", () => {
    const items = buildAgenda([later, soon, overdue], "pending", { today: TODAY, window });
    expect(items.map((item) => item.kind)).toEqual(["day", "today", "day", "window", "day"]);
    const line = items.find((item) => item.kind === "window");
    expect(line).toMatchObject({ date: "2026-12-20", closed: false });
    const last = items[items.length - 1];
    expect(last).toMatchObject({ kind: "day", date: "2026-12-26", afterWindow: true });
  });

  it("puts a request due today after the Hoy line", () => {
    const dueToday = request("r-today", "Pino", [person("h", TODAY)]);
    const items = buildAgenda([dueToday, soon], "pending", { today: TODAY, window: null });
    expect(items.map((item) => item.kind)).toEqual(["today", "day", "day"]);
  });

  it("goes by day descending with no lines in Resueltas", () => {
    const older = request("r-older", "Abeto", [person("x", "2026-11-01", "INVESTED")]);
    const items = buildAgenda([older, done], "resolved", { today: TODAY, window });
    expect(items.map((item) => item.kind)).toEqual(["day", "day"]);
    expect(items.map((item) => (item.kind === "day" ? item.date : ""))).toEqual(["2026-12-05", "2026-11-01"]);
    expect(items[0]).toMatchObject({ people: 2 });
  });
});

describe("buildSections", () => {
  it("groups by district, alphabetical, keeping who authorizes", () => {
    const south = request("r-s", "Sur", [person("s", "2026-12-20")], {
      district_id: 2,
      district_name: "Sur",
      authorizers: { field: true, pastors: [{ user_id: "p", name: "Ptr. Ruiz" }] },
    });
    const groups = buildSections([south, overdue, later], "pending");
    expect(groups.map((g) => g.districtName)).toEqual(["Norte", "Sur"]);
    expect(groups[0].rows).toHaveLength(2);
    expect(groups[1].authorizers?.pastors[0].name).toBe("Ptr. Ruiz");
  });
});

describe("lead and tabs", () => {
  it("counts people and sections that wait and the ones already past", () => {
    const all = [overdue, soon, later, done];
    expect(buildLead(all, TODAY)).toEqual({ people: 4, sections: 3, overdue: 1, presented: 4 });
    const { pending, resolved } = splitByTab(all);
    expect(pending).toHaveLength(3);
    expect(resolved).toEqual([done]);
  });
});

describe("window", () => {
  it("warns when it closes within a week and reports closed", () => {
    expect(windowStatus(OPEN_WINDOW, TODAY)).toMatchObject({ kind: "closing", left: 5 });
    expect(windowStatus({ ...OPEN_WINDOW, end_date: "2027-01-20" }, TODAY)).toMatchObject({ kind: "open" });
    expect(windowStatus({ ...OPEN_WINDOW, state: "closed" }, TODAY)).toMatchObject({ kind: "closed" });
  });

  it("is shared only when every request has the same one", () => {
    const a = request("a", "A", [], { window: OPEN_WINDOW });
    const b = request("b", "B", [], { window: { ...OPEN_WINDOW, end_date: "2026-12-30" } });
    expect(sharedWindow([a, a])).toEqual(OPEN_WINDOW);
    expect(sharedWindow([a, b])).toBeNull();
  });
});

describe("order and next to decide", () => {
  const window = windowStatus(OPEN_WINDOW, TODAY);

  it("follows the list order, wraps around and never offers the same one", () => {
    const order = defaultOrder([later, soon, overdue, done], "pending", { today: TODAY, window });
    expect(order.map((entry) => entry.id)).toEqual(["r-over", "r-soon", "r-later"]);
    expect(nextToDecide(order, "r-over")?.id).toBe("r-soon");
    expect(nextToDecide(order, "r-later")?.id).toBe("r-over");
    expect(nextToDecide([{ id: "only", where: "x", date: null, open: true }], "only")).toBeNull();
  });

  it("skips resolved entries", () => {
    const order = [
      { id: "a", where: "A", date: null, open: true },
      { id: "b", where: "B", date: null, open: false },
      { id: "c", where: "C", date: null, open: true },
    ];
    expect(nextToDecide(order, "a")?.id).toBe("c");
    expect(orderOf([])).toEqual([]);
  });
});

describe("instantDay", () => {
  it("reads a timestamp in Mexico City, not by its UTC prefix", () => {
    // 02:45 UTC on Dec 16 is still Tuesday Dec 15, 20:45 in Mexico City.
    expect(instantDay("2026-12-16T02:45:00.000Z")).toBe("2026-12-15");
    expect(instantDay("2026-12-15T18:00:00.000Z")).toBe("2026-12-15");
  });

  it("keeps an empty or unreadable value out", () => {
    expect(instantDay(null)).toBeNull();
    expect(instantDay("")).toBeNull();
  });

  it("counts the days since a request was presented in the same zone", () => {
    expect(daysSincePresented("2026-12-13T02:45:00.000Z", "2026-12-15")).toBe(3);
  });
});
