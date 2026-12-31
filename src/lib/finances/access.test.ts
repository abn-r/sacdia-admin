import { describe, expect, it } from "vitest";
import { resolveMonthMove, resolveMovementAccess } from "./access";

const base = { canCreate: true, canUpdate: true, canDelete: true, canWriteClosed: false, closed: false };

describe("resolveMovementAccess", () => {
  it("open month: whoever holds the capability can act, no note", () => {
    const a = resolveMovementAccess(base);
    expect(a.edit).toEqual({ allowed: true, denial: null, needsNote: false });
    expect(a.delete.allowed).toBe(true);
  });

  it("closed month, can write closed: allowed with a note", () => {
    const a = resolveMovementAccess({ ...base, closed: true, canWriteClosed: true });
    expect(a.edit).toEqual({ allowed: true, denial: null, needsNote: true });
    expect(a.delete.needsNote).toBe(true);
  });

  it("closed month, cannot write closed: read-only with a reason, photos still allowed", () => {
    const a = resolveMovementAccess({ ...base, closed: true });
    expect(a.edit.denial).toBe("closed_read_only");
    expect(a.delete.denial).toBe("closed_read_only");
    expect(a.addEvidence.allowed).toBe(true);
  });

  it("no delete capability: delete is denied even for who can write closed months", () => {
    const a = resolveMovementAccess({ ...base, canDelete: false, closed: true, canWriteClosed: true });
    expect(a.delete).toEqual({ allowed: false, denial: "no_capability", needsNote: false });
    expect(a.edit.allowed).toBe(true);
  });

  it("evidence stops at three photos", () => {
    expect(resolveMovementAccess({ ...base, evidenceCount: 3 }).addEvidence.denial).toBe("evidence_limit");
    expect(resolveMovementAccess({ ...base, canUpdate: false }).addEvidence.denial).toBe("no_capability");
  });
});

describe("resolveMonthMove", () => {
  const oct = { year: 2026, month: 10 };
  const nov = { year: 2026, month: 11 };
  it("does not flag staying in the same month", () => {
    expect(
      resolveMonthMove({ origin: oct, destination: oct, originClosed: false, destinationClosed: false, canWriteClosed: false }).moving,
    ).toBe(false);
  });
  it("needs the note when either side is closed and the user can write there", () => {
    const r = resolveMonthMove({ origin: oct, destination: nov, originClosed: true, destinationClosed: false, canWriteClosed: true });
    expect(r).toMatchObject({ moving: true, needsNote: true, blocked: false, closedSide: "origin" });
  });
  it("blocks when a closed side is involved and the user cannot write there", () => {
    const r = resolveMonthMove({ origin: oct, destination: nov, originClosed: false, destinationClosed: true, canWriteClosed: false });
    expect(r).toMatchObject({ blocked: true, closedSide: "destination" });
  });
});
