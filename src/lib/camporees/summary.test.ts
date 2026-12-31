import { describe, expect, it } from "vitest";
import {
  ahoraComposition,
  buildPendingItems,
  buildTabCounts,
  countEventsWithJudgeGaps,
  countOrdersToReview,
  countEventsWithoutJudge,
  setDeadlines,
} from "./summary";

describe("buildPendingItems", () => {
  it("is empty when nothing waits", () => {
    expect(
      buildPendingItems({
        pending: { clubs: [], members: [], payments: [] },
        eventsWithoutJudge: 0,
      }),
    ).toEqual([]);
  });

  it("names each pending thing with where it is solved", () => {
    const items = buildPendingItems({
      pending: {
        clubs: [{ camporee_club_id: 1 } as never],
        members: [{ user_id: "a" }, { user_id: "b" }, { user_id: "c" }],
        payments: [
          { camporee_payment_id: "p1", amount: "900.00", payment_type: "inscription" },
          { camporee_payment_id: "p2", amount: 450, payment_type: "inscription" },
        ],
      },
      eventsWithoutJudge: 2,
    });
    expect(items.map((i) => [i.key, i.count, i.tab, i.view])).toEqual([
      ["members", 3, "inscripciones", "pending"],
      ["clubs", 1, "inscripciones", "pending"],
      ["payments", 2, "inscripciones", "payments"],
      ["eventsWithoutJudge", 2, "puntuacion", null],
    ]);
    expect(items.find((i) => i.key === "payments")?.amount).toBe(1350);
  });
});

describe("countEventsWithoutJudge", () => {
  it("counts scoring events with no active assignment", () => {
    const events = [
      { camporee_event_id: 1, scoring_enabled: true },
      { camporee_event_id: 2, scoring_enabled: true },
      { camporee_event_id: 3, scoring_enabled: false },
    ];
    expect(
      countEventsWithoutJudge(events, { 1: [{ active: true }], 2: [{ active: false }] }),
    ).toBe(1);
  });
});

describe("setDeadlines", () => {
  it("lists only the deadlines that are set, in form order", () => {
    expect(
      setDeadlines({ payment_deadline: "2027-02-05T00:00:00Z", agenda_visible_from: null }).map(
        (d) => d.key,
      ),
    ).toEqual(["payment_deadline"]);
  });
});

describe("tab counters", () => {
  const base = { pendingRegistrations: 3, judgeGaps: 2, ordersToReview: 4, canReviewOrders: true };

  it("shows registrations only between opening and the end", () => {
    expect(buildTabCounts({ ...base, phase: "registration_open" }).inscripciones).toBe(3);
    expect(buildTabCounts({ ...base, phase: "preparation" }).inscripciones).toBeUndefined();
    expect(buildTabCounts({ ...base, phase: "finished" }).inscripciones).toBeUndefined();
  });

  it("shows judge gaps only once the sections are frozen and not finished", () => {
    expect(buildTabCounts({ ...base, phase: "registration_open" }).puntuacion).toBeUndefined();
    expect(buildTabCounts({ ...base, phase: "registration_closed" }).puntuacion).toBe(2);
    expect(buildTabCounts({ ...base, phase: "in_progress" }).puntuacion).toBe(2);
    expect(buildTabCounts({ ...base, phase: "finished" }).puntuacion).toBeUndefined();
  });

  it("shows orders only to whoever can review them", () => {
    expect(buildTabCounts({ ...base, phase: "in_progress" }).logistica).toBe(4);
    expect(
      buildTabCounts({ ...base, phase: "in_progress", canReviewOrders: false }).logistica,
    ).toBeUndefined();
  });

  it("counts events with sections lacking a primary judge, and orders to review", () => {
    const events = [
      { camporee_event_id: 1, scoring_enabled: true },
      { camporee_event_id: 2, scoring_enabled: true },
    ];
    const targets = { 1: [{ club_section_id: 10 }, { club_section_id: 11 }], 2: [{ club_section_id: 10 }] };
    const assignments = {
      1: [{ active: true, judge_role: "primary", club_section_id: 10 }],
      2: [{ active: true, judge_role: "primary", club_section_id: 10 }],
    };
    expect(countEventsWithJudgeGaps(events, assignments, targets)).toBe(1);
    expect(countOrdersToReview([{ status: "PROOF_SUBMITTED" }, { status: "PAID" }])).toBe(1);
    expect(countOrdersToReview(null)).toBe(0);
  });
});

describe("ahoraComposition", () => {
  it("composes each phase like the mockup", () => {
    expect(ahoraComposition("preparation")).toEqual({ left: ["checklist"], right: ["datos"] });
    expect(ahoraComposition("registration_open")).toEqual({
      left: ["pending", "sections"],
      right: ["dates"],
    });
    expect(ahoraComposition("registration_closed")).toEqual({
      left: ["pending", "judges"],
      right: ["dates"],
    });
    expect(ahoraComposition("in_progress")).toEqual({
      left: ["pending", "agendaToday"],
      right: ["standingsTop", "progress"],
    });
    expect(ahoraComposition("finished")).toEqual({ left: ["standings"], right: ["orders"] });
  });
});

describe("day helpers", () => {
  it("numbers the days of the camporee", async () => {
    const { dayNumberOn, totalDays, countUnpaidPlans } = await import("./summary");
    expect(dayNumberOn("2027-02-10", "2027-02-12", "2027-02-11")).toBe(2);
    expect(dayNumberOn("2027-02-10", "2027-02-12", "2027-02-13")).toBeNull();
    expect(totalDays("2027-02-10", "2027-02-12")).toBe(3);
    expect(countUnpaidPlans([{ payments: [{ status: "ISSUED" }] }, { payments: [{ status: "PAID" }] }])).toBe(1);
    expect(countUnpaidPlans(null)).toBe(0);
  });
});
