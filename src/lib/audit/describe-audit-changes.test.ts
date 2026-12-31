import { describe, expect, it } from "vitest";
import { describeAuditChanges, prettifyChangeField } from "./describe-audit-changes";

const text = (t: string) => ({ kind: "text", text: t });

describe("describeAuditChanges", () => {
  it("reads a per-field diff as changed / added / removed", () => {
    const entries = describeAuditChanges({
      club_name: { from: "Club Águilas", to: "Club Orión" },
      description: { from: null, to: "Nuevo" },
      logo: { from: "a.png", to: null },
      unchanged: { from: "x", to: "x" },
    });
    expect(entries).toEqual([
      { kind: "changed", field: "club_name", from: text("Club Águilas"), to: text("Club Orión") },
      { kind: "added", field: "description", value: text("Nuevo") },
      { kind: "removed", field: "logo", value: text("a.png") },
    ]);
  });

  it("turns list diffs into one added/removed entry per item", () => {
    const entries = describeAuditChanges({
      permissions: { from: ["reports:read", "clubs:read"], to: ["reports:read", "member_of_month:evaluate"] },
    });
    expect(entries).toEqual([
      { kind: "added", field: "permissions", value: text("member_of_month:evaluate") },
      { kind: "removed", field: "permissions", value: text("clubs:read") },
    ]);
  });

  it("supports { added, removed } lists", () => {
    expect(describeAuditChanges({ permissions: { added: ["reports:read"], removed: [] } })).toEqual([
      { kind: "added", field: "permissions", value: text("reports:read") },
    ]);
  });

  it("keeps flat details as plain entries and skips empty ones", () => {
    expect(
      describeAuditChanges({ permission_id: 42, reactivated: false, note: "", ids: [] }),
    ).toEqual([
      { kind: "detail", field: "permission_id", value: text("42") },
      { kind: "detail", field: "reactivated", value: { kind: "bool", value: false } },
    ]);
  });

  it("returns nothing for missing or non-object changes", () => {
    expect(describeAuditChanges(null)).toEqual([]);
    expect(describeAuditChanges("x")).toEqual([]);
    expect(describeAuditChanges([1])).toEqual([]);
  });
});

describe("describeAuditChanges shapes", () => {
  it("compares before/after key by key and skips unchanged nulls and metadata", () => {
    const entries = describeAuditChanges({
      before: { status: "PENDING_REVIEW" },
      after: { reason: null, status: "APPROVED", expires_at: "2026-12-31T00:00:00.000Z" },
      temporal: { via: "x" },
    });
    expect(entries).toEqual([
      { kind: "changed", field: "status", from: { kind: "state", code: "PENDING_REVIEW" }, to: { kind: "state", code: "APPROVED" } },
      { kind: "added", field: "expires_at", value: { kind: "date", iso: "2026-12-31T00:00:00.000Z", dateOnly: true } },
    ]);
  });

  it("reads before/after/added/removed lists as two counted entries", () => {
    const entries = describeAuditChanges({
      before: ["a1b2c3d4-0000-4000-8000-000000000001"],
      after: [],
      added: ["reports:read", "clubs:read"],
      removed: ["a1b2c3d4-0000-4000-8000-000000000001"],
    });
    expect(entries).toEqual([
      { kind: "addedList", field: "", count: 2, names: ["reports:read", "clubs:read"] },
      { kind: "removedList", field: "", count: 1, names: [] },
    ]);
  });

  it("reads from_X/to_X as one change of X and keeps the rest as details", () => {
    expect(describeAuditChanges({ from_status: "OPEN", to_status: "CLOSED", section_id: 4 })).toEqual([
      { kind: "changed", field: "status", from: { kind: "state", code: "OPEN" }, to: { kind: "state", code: "CLOSED" } },
      { kind: "detail", field: "section_id", value: text("4") },
    ]);
  });

  it("never prints raw JSON for objects or long lists", () => {
    const [entry] = describeAuditChanges({
      before: { owner: { name: "Ana", id: 1 }, rows: [{ x: 1 }, { x: 2 }], cfg: { a: 1, b: { c: 2 } } },
      after: {},
    });
    expect(entry).toMatchObject({ kind: "removed", field: "owner", value: text("Ana") });
    const all = describeAuditChanges({ before: { rows: [{ x: 1 }, { x: 2 }], cfg: { a: 1, b: { c: 2 } } }, after: {} });
    expect(all[0]?.value).toEqual({ kind: "items", count: 2 });
    expect(all[1]?.value).toEqual(text("A: 1, B: …"));
  });
});

describe("prettifyChangeField", () => {
  it("makes technical keys readable", () => {
    expect(prettifyChangeField("permission_ids")).toBe("Permission ids");
    expect(prettifyChangeField("memberOfMonth")).toBe("Member of month");
  });
});
