/**
 * Who can do what with a movement, in one pure function (the same rules for
 * the ledger, the movement sheet, the form and the delete dialog).
 *
 * - Open month: whoever holds the screen capability.
 * - Closed month: only who the backend lets write in closed months
 *   (`viewer.can_write_closed_period`), with a closing note of 5-500 characters.
 * - Everyone else gets a read-only month with a visible reason (never a button
 *   that silently does nothing). Adding evidence photos does not move balances,
 *   so it stays allowed in a closed month for whoever can update.
 */

export const MAX_EVIDENCES_PER_MOVEMENT = 3;

export type ActionDenial = "closed_read_only" | "no_capability" | "evidence_limit";

export type ActionAccess = {
  allowed: boolean;
  /** Why it is not allowed; null when it is. */
  denial: ActionDenial | null;
  /** The month is closed and the action needs a closing note. */
  needsNote: boolean;
};

export type MovementAccessInput = {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** `viewer.can_write_closed_period` from the backend. */
  canWriteClosed: boolean;
  /** The month of the movement (or of the period being viewed) is closed. */
  closed: boolean;
  evidenceCount?: number;
};

export type MovementAccess = {
  create: ActionAccess;
  edit: ActionAccess;
  delete: ActionAccess;
  addEvidence: ActionAccess;
};

function write(capability: boolean, input: MovementAccessInput): ActionAccess {
  if (!capability) return { allowed: false, denial: "no_capability", needsNote: false };
  if (!input.closed) return { allowed: true, denial: null, needsNote: false };
  if (input.canWriteClosed) return { allowed: true, denial: null, needsNote: true };
  return { allowed: false, denial: "closed_read_only", needsNote: false };
}

export function resolveMovementAccess(input: MovementAccessInput): MovementAccess {
  const full = (input.evidenceCount ?? 0) >= MAX_EVIDENCES_PER_MOVEMENT;
  return {
    create: write(input.canCreate, input),
    edit: write(input.canUpdate, input),
    delete: write(input.canDelete, input),
    addEvidence: !input.canUpdate
      ? { allowed: false, denial: "no_capability", needsNote: false }
      : full
        ? { allowed: false, denial: "evidence_limit", needsNote: false }
        : { allowed: true, denial: null, needsNote: false },
  };
}

export type MonthRef = { year: number; month: number };

export function sameMonth(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month;
}

/**
 * What changing a movement's date does to its months. Moving a movement
 * recalculates both months, so a closed origin or destination needs the note
 * (or blocks the change for who cannot write in closed months).
 */
export function resolveMonthMove(input: {
  origin: MonthRef | null;
  destination: MonthRef | null;
  originClosed: boolean;
  destinationClosed: boolean;
  canWriteClosed: boolean;
}): {
  moving: boolean;
  /** Origin or destination month is closed. */
  closed: boolean;
  /** Closed month involved and the user may not write there. */
  blocked: boolean;
  needsNote: boolean;
  /** Which side is closed (for the explanation), origin first. */
  closedSide: "origin" | "destination" | null;
} {
  const { origin, destination } = input;
  const moving = !!origin && !!destination && !sameMonth(origin, destination);
  const closedSide = input.originClosed
    ? "origin"
    : input.destinationClosed
      ? "destination"
      : null;
  const closed = closedSide !== null;
  return {
    moving,
    closed,
    blocked: closed && !input.canWriteClosed,
    needsNote: closed && input.canWriteClosed,
    closedSide,
  };
}
