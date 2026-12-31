import type {
  InvestitureRequestPerson,
  InvestitureResolutionInput,
} from "@/lib/api/investiture-requests";
import { REVIEW_REASON_MAX, isValidReviewReason } from "@/lib/review/reason";

// What the person at the screen has marked, before anything is sent.
// Marking never decides: only «Confirmar decisiones» does.

export const COMMENT_MAX = 500;

export type DecisionAction = "invest" | "reject";

export type Mark = {
  action: DecisionAction;
  comment: string;
  reason: string;
  /** The «Agregar comentario» field was opened. */
  commentOpen: boolean;
  /** The reason box was left once: show «escribe al menos 5». */
  touched: boolean;
};

export type Marks = Record<string, Mark>;

function blankMark(action: DecisionAction): Mark {
  return { action, comment: "", reason: "", commentOpen: false, touched: false };
}

/** Pressing the active option again clears the mark; the other one switches it. */
export function toggleMark(marks: Marks, personId: string, action: DecisionAction): Marks {
  const current = marks[personId];
  if (current?.action === action) {
    const next = { ...marks };
    delete next[personId];
    return next;
  }
  return { ...marks, [personId]: { ...(current ?? blankMark(action)), action } };
}

export function patchMark(marks: Marks, personId: string, patch: Partial<Mark>): Marks {
  const current = marks[personId];
  if (!current) return marks;
  return { ...marks, [personId]: { ...current, ...patch } };
}

/** «Investir a todas»: marks the undecided ones, leaves the rest as they are. */
export function markAllInvest(marks: Marks, people: readonly InvestitureRequestPerson[]): Marks {
  const next = { ...marks };
  for (const person of people) {
    if (!next[person.person_id]) next[person.person_id] = blankMark("invest");
  }
  return next;
}

export function clearMarks(marks: Marks, personIds: readonly string[]): Marks {
  const next = { ...marks };
  for (const id of personIds) delete next[id];
  return next;
}

export type Tally = {
  invest: InvestitureRequestPerson[];
  reject: InvestitureRequestPerson[];
  none: InvestitureRequestPerson[];
  /** Rejections whose reason is not 5 to 500 characters. */
  badReasons: InvestitureRequestPerson[];
  marked: number;
};

export function tally(people: readonly InvestitureRequestPerson[], marks: Marks): Tally {
  const invest = people.filter((person) => marks[person.person_id]?.action === "invest");
  const reject = people.filter((person) => marks[person.person_id]?.action === "reject");
  const none = people.filter((person) => !marks[person.person_id]);
  const badReasons = reject.filter((person) => !isValidReviewReason(marks[person.person_id]?.reason ?? ""));
  return { invest, reject, none, badReasons, marked: invest.length + reject.length };
}

export type ConfirmCheck =
  | { ok: true }
  | { ok: false; reason: "blocked" | "none_marked" | "bad_reasons"; count?: number };

export function checkConfirm(current: Tally, options: { blocked: boolean }): ConfirmCheck {
  if (options.blocked) return { ok: false, reason: "blocked" };
  if (current.marked === 0) return { ok: false, reason: "none_marked" };
  if (current.badReasons.length > 0) {
    return { ok: false, reason: "bad_reasons", count: current.badReasons.length };
  }
  return { ok: true };
}

/** Body of `POST …/resolutions`. The comment goes only when written (D1); reasons are trimmed. */
export function buildPayload(current: Tally, marks: Marks): Required<InvestitureResolutionInput> {
  return {
    invest: current.invest.map((person) => {
      const comment = (marks[person.person_id]?.comment ?? "").trim().slice(0, COMMENT_MAX);
      return comment ? { person_id: person.person_id, comment } : { person_id: person.person_id };
    }),
    reject: current.reject.map((person) => ({
      person_id: person.person_id,
      reason: (marks[person.person_id]?.reason ?? "").trim().slice(0, REVIEW_REASON_MAX),
    })),
  };
}
