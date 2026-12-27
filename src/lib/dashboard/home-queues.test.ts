import { describe, expect, it } from "vitest";

import type { ReviewQueueCounts } from "@/lib/api/review-queues";
import { buildHomeQueues, groupTotalsForBar } from "@/lib/dashboard/home-queues";

const NOW = Date.parse("2026-12-09T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const openAll = () => true;

const NONE: ReviewQueueCounts = {
  transfers: null,
  membership: null,
  club_enrollments: null,
  honors: null,
  evidence: null,
  instructor_proposals: null,
  investitures: null,
  certificate_imports: null,
  institutional_certificates: null,
  certification_requirements: null,
  certification_final: null,
  service_credentials: null,
  evidence_folders: null,
};

/** Campo Valle Alto, as in the approved mockup. */
const FIELD_COUNTS: ReviewQueueCounts = {
  ...NONE,
  transfers: 3,
  membership: 6,
  club_enrollments: 11,
  honors: 5,
  evidence: 3,
  instructor_proposals: 1,
  investitures: 4,
  certificate_imports: 0,
  certification_requirements: 1,
  certification_final: 1,
  service_credentials: 1,
  evidence_folders: 5,
};

const FIELD_OLDEST = {
  transfers: daysAgo(16),
  membership: daysAgo(4),
  club_enrollments: daysAgo(12),
  honors: daysAgo(7),
  evidence: daysAgo(2),
  instructor_proposals: daysAgo(1),
  investitures: daysAgo(3),
  certification_requirements: daysAgo(9),
  certification_final: daysAgo(4),
  service_credentials: daysAgo(2),
  evidence_folders: daysAgo(6),
};

describe("buildHomeQueues", () => {
  it("names the membership queue after what the actor does in it", () => {
    const nameOf = (verifyOnlyMembership: boolean) =>
      buildHomeQueues({ counts: FIELD_COUNTS, canOpen: openAll, verifyOnlyMembership, now: NOW }).rows.find(
        (row) => row.id === "membership",
      )?.nameKey;
    expect(nameOf(false)).toBe("membership");
    expect(nameOf(true)).toBe("consentVerify");
  });

  it("maps the counts onto the sidebar queues, in four groups, with sidebar hrefs", () => {
    const queues = buildHomeQueues({ counts: FIELD_COUNTS, oldest: FIELD_OLDEST, canOpen: openAll, now: NOW });

    expect(queues.rows).toHaveLength(9);
    expect(queues.total).toBe(41);
    expect(queues.openCount).toBe(8);
    expect(queues.rows.find((row) => row.id === "classes")).toMatchObject({
      count: 9,
      href: "/dashboard/clubs/validations",
      parts: [
        { key: "honors", count: 5 },
        { key: "evidence", count: 3 },
        { key: "instructor_proposals", count: 1 },
      ],
    });
    expect(queues.rows.find((row) => row.id === "certifications")?.count).toBe(2);
    expect(queues.rows.find((row) => row.id === "transfers")?.parts).toEqual([]);
    expect(groupTotalsForBar(queues)).toEqual([
      { id: "requests", total: 20 },
      { id: "validations", total: 13 },
      { id: "certificates", total: 3 },
      { id: "folders", total: 5 },
    ]);
  });

  it("marks late only queues with a deadline, and orders late first, then the oldest", () => {
    const queues = buildHomeQueues({ counts: FIELD_COUNTS, oldest: FIELD_OLDEST, canOpen: openAll, now: NOW });

    expect(queues.rows.slice(0, 4).map((row) => row.id)).toEqual([
      "transfers",
      "classes",
      "enrollments",
      "certifications",
    ]);
    expect(queues.rows[0]?.timing).toMatchObject({ kind: "age", days: 16, late: true, slaDays: 14 });
    // Registros anuales waited 12 days but has no deadline: age only.
    expect(queues.rows.find((row) => row.id === "enrollments")?.timing).toMatchObject({ days: 12, late: false });
    expect(queues.lateCount).toBe(2);
    expect(queues.first?.id).toBe("transfers");
    // The empty queue goes last.
    expect(queues.rows.at(-1)).toMatchObject({ id: "certImports", count: 0, timing: { kind: "unknown" } });
  });

  it("orders the groups by their most urgent queue", () => {
    const queues = buildHomeQueues({ counts: FIELD_COUNTS, oldest: FIELD_OLDEST, canOpen: openAll, now: NOW });
    expect(queues.groups.map((group) => group.id)).toEqual(["requests", "validations", "certificates", "folders"]);

    const union = buildHomeQueues({
      counts: { ...FIELD_COUNTS, transfers: 12, honors: 33, evidence: 0, instructor_proposals: null },
      oldest: { ...FIELD_OLDEST, transfers: daysAgo(26), honors: daysAgo(30) },
      canOpen: openAll,
      now: NOW,
    });
    expect(union.groups[0]?.id).toBe("validations");
    expect(union.groups[0]?.rows[0]?.id).toBe("classes");
  });

  it("uses the oldest part of a combined row and makes it late when any part is late", () => {
    const queues = buildHomeQueues({
      counts: { ...NONE, honors: 2, evidence: 1, instructor_proposals: 4 },
      oldest: { honors: daysAgo(3), evidence: daysAgo(8), instructor_proposals: daysAgo(20) },
      canOpen: openAll,
      now: NOW,
    });
    // Proposals have no deadline (20 days, not late); evidence passed its 7 days.
    expect(queues.rows[0]?.timing).toMatchObject({ kind: "age", days: 20, late: true });
  });

  it("leaves out queues the actor cannot open: null counts and screens they cannot reach", () => {
    const queues = buildHomeQueues({
      counts: { ...NONE, club_enrollments: 2, investitures: 0, service_credentials: 1 },
      canOpen: (href) => href !== "/dashboard/service-credentials",
      now: NOW,
    });
    expect(queues.rows.map((row) => row.id)).toEqual(["enrollments", "investitures"]);
  });

  it("shows a queue with work and no date without an age, after the dated ones (R12)", () => {
    const queues = buildHomeQueues({
      counts: { ...NONE, evidence_folders: 7, transfers: 1 },
      oldest: { evidence_folders: null, transfers: daysAgo(2) },
      canOpen: openAll,
      now: NOW,
    });
    expect(queues.rows.map((row) => [row.id, row.timing.kind])).toEqual([
      ["transfers", "age"],
      ["folders", "unknown"],
    ]);
    expect(queues.first?.id).toBe("transfers");
  });

  it("is calm when everything is empty: no late queue and nothing to start with", () => {
    const zero = Object.fromEntries(Object.keys(FIELD_COUNTS).map((key) => [key, 0])) as ReviewQueueCounts;
    const queues = buildHomeQueues({ counts: zero, canOpen: openAll, now: NOW });
    expect(queues.total).toBe(0);
    expect(queues.lateCount).toBe(0);
    expect(queues.first).toBeUndefined();
    expect(groupTotalsForBar(queues)).toEqual([]);
    expect(queues.rows.every((row) => row.timing.kind === "unknown")).toBe(true);
  });

  it("ties on age go to the larger queue", () => {
    const queues = buildHomeQueues({
      counts: { ...NONE, membership: 2, club_enrollments: 9 },
      oldest: { membership: daysAgo(3), club_enrollments: daysAgo(3) },
      canOpen: openAll,
      now: NOW,
    });
    expect(queues.rows.map((row) => row.id)).toEqual(["enrollments", "membership"]);
  });
});
