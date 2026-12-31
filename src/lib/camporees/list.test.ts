import { describe, expect, it } from "vitest";
import {
  countOpenRegistration,
  filterCamporeeRows,
  filterHubRows,
  groupHubRows,
  sortHubRows,
  matchesRange,
  registrationStateOf,
  toLocalListRow,
  toUnionListRow,
} from "./list";

const open = toLocalListRow({
  local_camporee_id: 1,
  name: "Camporee Valle Alto 2027",
  start_date: "2027-02-10",
  end_date: "2027-02-12",
  local_camporee_place: "Rancho El Encino",
  active: true,
});
const closed = toLocalListRow({
  local_camporee_id: 2,
  name: "Camporee Valle Alto 2026",
  start_date: "2026-02-12",
  end_date: "2026-02-14",
  club_registration_closed_at: "2026-01-10T00:00:00Z",
});
const inactive = toUnionListRow({
  union_camporee_id: 3,
  name: "Camporee de Unión",
  start_date: "2027-04-17",
  end_date: "2027-04-18",
  union_name: "Unión Norte",
  active: false,
});

describe("registrationStateOf", () => {
  it("marks inactive over closed over open", () => {
    expect(registrationStateOf({ active: false, closedAt: "2026-01-01" })).toBe("inactive");
    expect(registrationStateOf({ active: true, closedAt: "2026-01-01" })).toBe("closed");
    expect(registrationStateOf({ active: true, closedAt: null })).toBe("open");
  });
});

describe("rows", () => {
  it("maps ids, owner and place for both kinds", () => {
    expect(open).toMatchObject({ id: 1, kind: "local", place: "Rancho El Encino" });
    expect(inactive).toMatchObject({ id: 3, kind: "union", owner: "Unión Norte" });
  });

  it("counts only open registrations", () => {
    expect(countOpenRegistration([open, closed, inactive])).toBe(1);
  });
});

describe("filterCamporeeRows", () => {
  const rows = [open, closed, inactive];

  it("keeps upcoming and in-progress camporees by end date", () => {
    expect(matchesRange(open, "upcoming", "2027-02-11")).toBe(true);
    expect(matchesRange(open, "upcoming", "2027-02-13")).toBe(false);
    expect(matchesRange(open, "past", "2027-02-13")).toBe(true);
  });

  it("searches name, place and owner ignoring accents and case", () => {
    const result = filterCamporeeRows(rows, { query: "union norte", range: "all", today: "2027-01-01" });
    expect(result).toEqual([inactive]);
    expect(
      filterCamporeeRows(rows, { query: "encino", range: "all", today: "2027-01-01" }),
    ).toEqual([open]);
  });

  it("combines range and query", () => {
    expect(
      filterCamporeeRows(rows, { query: "valle alto", range: "past", today: "2027-01-01" }),
    ).toEqual([closed]);
  });
});

describe("hub rows (phase, filter, group)", () => {
  const today = "2027-03-01";
  const mk = (id: number, name: string, start: string, end: string, extra = {}) =>
    toLocalListRow(
      { local_camporee_id: id, name, start_date: start, end_date: end, local_camporee_place: "Lugar", ...extra },
      today,
    );
  const finished = mk(1, "Sendas", "2026-11-01", "2026-11-03");
  const running = mk(2, "Raíces", "2027-02-28", "2027-03-02");
  const reg = mk(3, "Horizonte", "2027-04-15", "2027-04-19");
  const prep = mk(4, "Cumbre", "2027-06-01", "2027-06-02", { club_registration_opens_at: "2027-04-01" });
  const fromApi = mk(5, "Api", "2027-06-01", "2027-06-02", { phase: "registration_closed" });
  const union = toUnionListRow(
    { union_camporee_id: 6, name: "Unión Grande", start_date: "2027-05-01", end_date: "2027-05-02", union_id: 9, local_fields_count: 3, unions: { union_id: 9, name: "Unión Sur" } } as never,
    today,
  );
  const all = [finished, running, reg, prep, fromApi, union];

  it("resolves the phase (API wins, fallback otherwise) and owner ids", () => {
    expect(finished.phase).toBe("finished");
    expect(running.phase).toBe("in_progress");
    expect(prep.phase).toBe("preparation");
    expect(fromApi.phase).toBe("registration_closed");
    expect(union).toMatchObject({ unionId: 9, owner: "Unión Sur", fieldsCount: 3, enrolledClubs: null, pending: null });
  });

  it("filters by phase, scope and name or place", () => {
    const base = { query: "", phase: "all" as const, scope: "all" as const };
    expect(filterHubRows(all, { ...base, phase: "current" })).toHaveLength(5);
    expect(filterHubRows(all, { ...base, phase: "done" })).toEqual([finished]);
    expect(filterHubRows(all, { ...base, scope: "union" })).toEqual([union]);
    expect(filterHubRows(all, { ...base, query: "raices" })).toEqual([running]);
    expect(filterHubRows(all, { ...base, query: "lugar" })).toHaveLength(5);
  });

  it("sorts current ascending and groups in display order", () => {
    const current = sortHubRows(filterHubRows(all, { query: "", phase: "current", scope: "all" }));
    expect(current.map((r) => r.id)).toEqual([2, 3, 6, 4, 5]);
    expect(groupHubRows(all).map((g) => g.key)).toEqual(["in_progress", "registration", "preparation", "finished"]);
    expect(groupHubRows(all).find((g) => g.key === "registration")?.rows.map((r) => r.id).sort()).toEqual([3, 5, 6]);
  });
});
