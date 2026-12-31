import { describe, expect, it } from "vitest";
import type { InvestitureRequestPerson } from "@/lib/api/investiture-requests";
import {
  buildPayload,
  checkConfirm,
  markAllInvest,
  patchMark,
  tally,
  toggleMark,
  type Marks,
} from "./decision-model";

function person(id: string): InvestitureRequestPerson {
  return {
    person_id: id,
    user_id: `u-${id}`,
    user_name: id,
    class_id: 1,
    class_name: "Amigo",
    section_name: null,
    enrollment_id: 1,
    investiture_date: "2026-12-20",
    status: "PENDING",
    can_authorize: true,
    authorization_comment: null,
    rejection_reason: null,
    system_reason: null,
    resolution_code: null,
    resolved_by_id: null,
    resolved_by_name: null,
    date_changed_by_id: null,
    date_changed_at: null,
  };
}

const people = [person("a"), person("b"), person("c")];

describe("marks", () => {
  it("pressing the active option again clears it; the other one switches", () => {
    let marks: Marks = toggleMark({}, "a", "invest");
    expect(marks.a.action).toBe("invest");
    marks = toggleMark(marks, "a", "reject");
    expect(marks.a.action).toBe("reject");
    marks = toggleMark(marks, "a", "reject");
    expect(marks.a).toBeUndefined();
  });

  it("«Investir a todas» only marks the ones left, never touches a rejection", () => {
    const start = toggleMark({}, "b", "reject");
    const marks = markAllInvest(start, people);
    expect(marks.a.action).toBe("invest");
    expect(marks.b.action).toBe("reject");
    expect(marks.c.action).toBe("invest");
  });
});

describe("confirm check", () => {
  it("needs a mark, and a reason of 5 to 500 characters for each rejection", () => {
    expect(checkConfirm(tally(people, {}), { blocked: false })).toEqual({ ok: false, reason: "none_marked" });

    let marks = toggleMark({}, "a", "reject");
    expect(checkConfirm(tally(people, marks), { blocked: false })).toEqual({
      ok: false,
      reason: "bad_reasons",
      count: 1,
    });
    marks = patchMark(marks, "a", { reason: "abcd" });
    expect(checkConfirm(tally(people, marks), { blocked: false }).ok).toBe(false);
    marks = patchMark(marks, "a", { reason: "abcde" });
    expect(checkConfirm(tally(people, marks), { blocked: false }).ok).toBe(true);
    marks = patchMark(marks, "a", { reason: "x".repeat(501) });
    expect(checkConfirm(tally(people, marks), { blocked: false }).ok).toBe(false);
    marks = patchMark(marks, "a", { reason: "x".repeat(500) });
    expect(checkConfirm(tally(people, marks), { blocked: false }).ok).toBe(true);
  });

  it("a closed window blocks everything", () => {
    const marks = toggleMark({}, "a", "invest");
    expect(checkConfirm(tally(people, marks), { blocked: true })).toEqual({ ok: false, reason: "blocked" });
  });
});

describe("payload", () => {
  it("sends the comment only when written, and trims reasons", () => {
    let marks: Marks = toggleMark({}, "a", "invest");
    marks = patchMark(marks, "a", { comment: "  Felicidades  " });
    marks = toggleMark(marks, "b", "invest");
    marks = patchMark(marks, "b", { comment: "   " });
    marks = toggleMark(marks, "c", "reject");
    marks = patchMark(marks, "c", { reason: "  Falta una clase  " });

    expect(buildPayload(tally(people, marks), marks)).toEqual({
      invest: [{ person_id: "a", comment: "Felicidades" }, { person_id: "b" }],
      reject: [{ person_id: "c", reason: "Falta una clase" }],
    });
  });
});
