import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENT_EVENTS,
  buildCriteria,
  conditionFromDraft,
  conditionWords,
  defaultConditions,
  draftFromCondition,
  eventOptions,
  firstInvalidCondition,
  lowerFirst,
  parseCriteria,
  ruleSummary,
  type RuleTranslate,
} from "./rules";

// Tiny stand-in for next-intl: returns "key|count|club" so the tests read the structure, not Spanish.
const t: RuleTranslate = (key, values) =>
  `${key}${values ? `:${Object.values(values).join(",")}` : ""}`;

describe("events", () => {
  it("knows exactly the seven events the backend registers", () => {
    expect([...ACHIEVEMENT_EVENTS].sort()).toEqual(
      [
        "activity.attended",
        "camporee.participated",
        "class.completed",
        "class.started",
        "honor.started",
        "honor.validated",
        "member_of_month.awarded",
      ].sort(),
    );
  });

  it("offers what the API lists when it is a known event, the static list otherwise", () => {
    expect(eventOptions(["honor.validated", "evidence_approved"])).toEqual(["honor.validated"]);
    expect(eventOptions([])).toHaveLength(7);
    expect(eventOptions(null)).toHaveLength(7);
  });
});

describe("parseCriteria", () => {
  it("reads a threshold with a club filter", () => {
    expect(
      parseCriteria({
        event: "class.completed",
        operator: "gte",
        target: 3,
        filters: { club_type_id: 1 },
      }),
    ).toEqual([{ event: "class.completed", target: 3, kind: "count", clubTypeId: 1 }]);
  });

  it("reads compound conditions of every kind", () => {
    const conditions = parseCriteria({
      logic: "AND",
      conditions: [
        { event: "honor.validated", operator: "gte", target: 10 },
        { event: "activity.attended", operator: "streak", target: 16, streak_unit: "week" },
      ],
    });
    expect(conditions.map((c) => c.kind)).toEqual(["count", "streak"]);
    expect(conditions[1]?.target).toBe(16);
  });

  it("reads collection and milestone", () => {
    expect(
      parseCriteria({
        event: "honor.validated",
        operator: "distinct_count",
        distinct_field: "category_id",
        target: 5,
      })[0]?.kind,
    ).toBe("distinct");
    expect(
      parseCriteria({ event: "member_of_month.awarded", operator: "eq" })[0]
        ?.kind,
    ).toBe("milestone");
  });

  it("accepts a JSON string and survives garbage", () => {
    expect(parseCriteria('{"event":"honor.validated","operator":"gte","target":1}')).toHaveLength(1);
    expect(parseCriteria("{")).toEqual([]);
    expect(parseCriteria(null)).toEqual([]);
    expect(parseCriteria({})).toEqual([]);
  });
});

describe("buildCriteria", () => {
  it("round-trips what the seeds store", () => {
    const stored = {
      logic: "AND",
      conditions: [
        { event: "class.completed", operator: "gte", target: 6, filters: { club_type_id: 1 } },
        { event: "class.completed", operator: "gte", target: 1, filters: { club_type_id: 2 } },
      ],
    };
    expect(buildCriteria("COMPOUND", parseCriteria(stored))).toEqual(stored);
  });

  it("builds each single-condition shape", () => {
    expect(buildCriteria("THRESHOLD", [{ event: "honor.validated", target: 15, kind: "count" }])).toEqual({
      event: "honor.validated",
      operator: "gte",
      target: 15,
    });
    expect(buildCriteria("STREAK", [{ event: "x", target: 8, kind: "streak" }])).toEqual({
      event: "activity.attended",
      operator: "streak",
      target: 8,
      streak_unit: "week",
    });
    expect(buildCriteria("COLLECTION", [{ event: "x", target: 3, kind: "distinct" }])).toEqual({
      event: "honor.validated",
      operator: "distinct_count",
      distinct_field: "category_id",
      target: 3,
    });
    expect(buildCriteria("MILESTONE", [])).toEqual({
      event: "member_of_month.awarded",
      operator: "eq",
    });
  });

  it("drops the club filter on events that do not carry one", () => {
    expect(
      buildCriteria("THRESHOLD", [
        { event: "activity.attended", target: 1, kind: "count", clubTypeId: 2 },
      ]),
    ).toEqual({ event: "activity.attended", operator: "gte", target: 1 });
  });

  it("only ever writes the seven real events from the defaults", () => {
    for (const type of ["THRESHOLD", "COMPOUND", "STREAK", "COLLECTION", "MILESTONE"] as const) {
      for (const condition of defaultConditions(type)) {
        expect(ACHIEVEMENT_EVENTS).toContain(condition.event);
      }
    }
  });
});

describe("conditionWords", () => {
  it("says counts with the event unit and the club", () => {
    expect(conditionWords({ event: "honor.validated", target: 15, kind: "count" }, t)).toBe(
      "words.honor_validated:15",
    );
    expect(
      conditionWords({ event: "class.completed", target: 3, kind: "count", clubTypeId: 1 }, t),
    ).toBe("withClub:words.class_completed:3,clubTypes.1");
  });

  it("says streaks, collections and milestones", () => {
    expect(conditionWords({ event: "activity.attended", target: 4, kind: "streak", streakUnit: "week" }, t)).toBe(
      "streak.week:4",
    );
    expect(conditionWords({ event: "honor.validated", target: 3, kind: "distinct" }, t)).toBe("distinct:3");
    expect(conditionWords({ event: "member_of_month.awarded", target: 1, kind: "milestone" }, t)).toBe(
      "milestone",
    );
  });

  it("shows the raw event when there is no sentence for it", () => {
    expect(
      conditionWords({ event: "weird.event", target: 2, kind: "count" }, t, () => false),
    ).toBe("weird.event ≥ 2");
  });

  it("lower-cases the first letter for a sentence", () => {
    expect(lowerFirst("Validar 15 especialidades")).toBe("validar 15 especialidades");
  });
});

describe("form drafts", () => {
  it("flags the first target that is not a whole number above zero", () => {
    const ok = { event: "activity.attended", target: "5", clubTypeId: "" };
    expect(firstInvalidCondition("THRESHOLD", [ok])).toBe(-1);
    expect(firstInvalidCondition("COMPOUND", [ok, { ...ok, target: "0" }])).toBe(1);
    expect(firstInvalidCondition("THRESHOLD", [{ ...ok, target: "2.5" }])).toBe(0);
    expect(firstInvalidCondition("MILESTONE", [{ ...ok, target: "" }])).toBe(-1);
  });

  it("turns a draft into the condition of its type", () => {
    expect(
      conditionFromDraft("THRESHOLD", { event: "class.completed", target: "3", clubTypeId: "2" }),
    ).toEqual({ event: "class.completed", target: 3, kind: "count", clubTypeId: 2 });
    expect(
      conditionFromDraft("STREAK", { event: "honor.started", target: "8", clubTypeId: "" }),
    ).toEqual({ event: "activity.attended", target: 8, kind: "streak", streakUnit: "week" });
  });

  it("summarises the rule as the first condition plus how many more", () => {
    const summary = ruleSummary({
      logic: "AND",
      conditions: [
        { event: "honor.validated", operator: "gte", target: 5 },
        { event: "camporee.participated", operator: "gte", target: 1 },
        { event: "activity.attended", operator: "gte", target: 20 },
      ],
    });
    expect(summary.first?.event).toBe("honor.validated");
    expect(summary.more).toBe(2);
  });
});

describe("streak conditions inside a compound rule", () => {
  const stored = {
    logic: "AND",
    conditions: [
      { event: "honor.validated", operator: "gte", target: 10 },
      { event: "activity.attended", operator: "streak", target: 16, streak_unit: "week" },
    ],
  };

  it("keeps the streak when the form saves the rule back", () => {
    const drafts = parseCriteria(stored).map(draftFromCondition);
    const conditions = drafts.map((draft) => conditionFromDraft("COMPOUND", draft));
    expect(buildCriteria("COMPOUND", conditions)).toEqual(stored);
  });

  it("reads the streak as a count when the rule stops being compound", () => {
    const draft = draftFromCondition(parseCriteria(stored)[1]);
    expect(conditionFromDraft("THRESHOLD", draft)).toEqual({
      event: "activity.attended",
      target: 16,
      kind: "count",
    });
  });
});
