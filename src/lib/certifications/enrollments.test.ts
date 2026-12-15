import { describe, expect, it } from "vitest";

import {
  compareUrgency,
  daysSince,
  figureValue,
  groupBySituation,
  isLate,
  nextStep,
  normalizeCertificationEnrollmentsPage,
  normalizeRequirementStats,
  waitDays,
  withdrawBlock,
} from "@/lib/certifications/enrollments";
import { countsOf, enrollmentRow } from "@/lib/certifications/enrollments.test-data";

const TODAY = "2026-12-14";

describe("dates", () => {
  it("counts whole days in the display zone and never goes negative", () => {
    expect(daysSince("2026-11-22T18:00:00.000Z", TODAY)).toBe(22);
    expect(daysSince("2026-12-20", TODAY)).toBe(0);
    expect(daysSince(null, TODAY)).toBeNull();
  });

  it("waits since waiting_since, falling back to the last movement", () => {
    expect(waitDays(enrollmentRow({ waiting_since: "2026-12-01" }), TODAY)).toBe(13);
    expect(waitDays(enrollmentRow({ waiting_since: null, last_activity_at: "2026-12-04" }), TODAY)).toBe(10);
  });

  it("marks a review late from 10 days, and only in revision", () => {
    expect(isLate(enrollmentRow({ situation: "revision", waiting_since: "2026-12-04" }), TODAY)).toBe(true);
    expect(isLate(enrollmentRow({ situation: "revision", waiting_since: "2026-12-05" }), TODAY)).toBe(false);
    expect(isLate(enrollmentRow({ situation: "participante", waiting_since: "2026-11-01" }), TODAY)).toBe(false);
  });
});

describe("nextStep", () => {
  it("says the closeout states first", () => {
    expect(nextStep(enrollmentRow({ status: "SUBMITTED_FOR_FINAL_REVIEW", situation: "revision", waiting_since: "2026-12-09" }), TODAY)).toEqual({
      kind: "finalReview",
      icon: "waiting",
      days: 5,
    });
    expect(nextStep(enrollmentRow({ status: "CHANGES_REQUESTED", situation: "participante" }), TODAY).kind).toBe("closeoutChanges");
    expect(nextStep(enrollmentRow({ status: "READY_FOR_CLOSEOUT", situation: "participante" }), TODAY).kind).toBe("readyForCloseout");
    expect(nextStep(enrollmentRow({ status: "APPROVED", situation: "revision" }), TODAY).kind).toBe("approved");
  });

  it("names the one requirement sent, or counts several", () => {
    const one = enrollmentRow({
      situation: "revision",
      submitted_requirements: [{ section_id: 9, name: "Diez reglas de disciplina del club", submitted_at: "2026-11-22" }],
    });
    expect(nextStep(one, TODAY)).toMatchObject({ kind: "submittedOne", requirement: "Diez reglas de disciplina del club" });
    const many = enrollmentRow({
      situation: "revision",
      submitted_requirements: [
        { section_id: 9, name: "A", submitted_at: "2026-12-01" },
        { section_id: 10, name: "B", submitted_at: "2026-12-02" },
      ],
    });
    expect(nextStep(many, TODAY)).toMatchObject({ kind: "submittedMany", count: 2 });
  });

  it("asks to fix what came back with changes", () => {
    const row = enrollmentRow({
      situation: "participante",
      changes_requested_requirements: [
        { section_id: 1, name: "Plan adaptado", reviewed_at: "2026-12-09" },
        { section_id: 2, name: "Informe de entrevista", reviewed_at: "2026-12-06" },
      ],
    });
    expect(nextStep(row, TODAY)).toMatchObject({ kind: "changesMany", count: 2, icon: "returned" });
  });

  it("points at the next requirement: idle, not started, draft or plain", () => {
    expect(nextStep(enrollmentRow({ situation: "parado", last_activity_at: "2026-10-08" }), TODAY)).toMatchObject({
      kind: "idle",
      days: 67,
      requirement: "Plan adaptado",
    });
    expect(
      nextStep(enrollmentRow({ summary: { total: 19, approved: 0, submitted: 0, changes_requested: 0, draft: 0, not_started: 19 } }), TODAY).kind,
    ).toBe("notStarted");
    expect(
      nextStep(
        enrollmentRow({ next_requirement: { section_id: 3, name: "Análisis de valores cristianos", status: "DRAFT", draft_saved_at: "2026-12-06" } }),
        TODAY,
      ),
    ).toMatchObject({ kind: "nextDraft", days: 8 });
    expect(nextStep(enrollmentRow(), TODAY).kind).toBe("next");
    expect(nextStep(enrollmentRow({ next_requirement: null }), TODAY).kind).toBe("allDone");
  });

  it("says how a closed enrollment ended", () => {
    expect(nextStep(enrollmentRow({ status: "WITHDRAWN", situation: "cerrado", withdrawn_at: "2026-10-01" }), TODAY)).toMatchObject({
      kind: "withdrawn",
      date: "2026-10-01",
      approved: 11,
      total: 19,
    });
  });
});

describe("groupBySituation", () => {
  const rows = [
    enrollmentRow({ enrollment_id: 1, name: "Ana", situation: "avanzando" }),
    enrollmentRow({ enrollment_id: 2, name: "Bruno", situation: "revision", waiting_since: "2026-12-11" }),
    enrollmentRow({ enrollment_id: 3, name: "Carla", situation: "revision", waiting_since: "2026-11-22" }),
    enrollmentRow({ enrollment_id: 4, name: "Diego", situation: "participante", status: "READY_FOR_CLOSEOUT" }),
    enrollmentRow({ enrollment_id: 5, name: "Elena", situation: "cerrado", status: "CERTIFIED", certified_at: "2026-09-01" }),
    enrollmentRow({ enrollment_id: 6, name: "Félix", situation: "cerrado", status: "WITHDRAWN", withdrawn_at: "2026-11-01" }),
  ];

  it("keeps the mockup order and puts the longest wait first", () => {
    const groups = groupBySituation(rows, null);
    expect(groups.map((g) => g.situation)).toEqual(["revision", "participante", "avanzando", "cerrado"]);
    expect(groups[0].rows.map((r) => r.enrollment_id)).toEqual([3, 2]);
    expect(groups[3].rows.map((r) => r.enrollment_id)).toEqual([6, 5]);
  });

  it("filters by a figure, including the status ones", () => {
    expect(groupBySituation(rows, "ready").flatMap((g) => g.rows.map((r) => r.enrollment_id))).toEqual([4]);
    expect(groupBySituation(rows, "certified").flatMap((g) => g.rows.map((r) => r.enrollment_id))).toEqual([5]);
    expect(groupBySituation(rows, "parado")).toEqual([]);
  });

  it("reads each figure from the counts", () => {
    const counts = countsOf(rows);
    expect(figureValue(counts, "revision")).toBe(2);
    expect(figureValue(counts, "ready")).toBe(1);
    expect(figureValue(counts, "certified")).toBe(1);
  });

  it("breaks ties by name", () => {
    const a = enrollmentRow({ name: "Zoe", waiting_since: "2026-12-01" });
    const b = enrollmentRow({ name: "Abel", waiting_since: "2026-12-01" });
    expect([a, b].sort(compareUrgency).map((r) => r.name)).toEqual(["Abel", "Zoe"]);
  });
});

describe("withdrawBlock", () => {
  it("blocks without the capability before looking at the state", () => {
    expect(withdrawBlock({ status: "IN_PROGRESS" }, false)).toBe("noPermission");
  });

  it("allows the four open states and explains the rest", () => {
    for (const status of ["ENROLLED", "IN_PROGRESS", "READY_FOR_CLOSEOUT", "CHANGES_REQUESTED"] as const) {
      expect(withdrawBlock({ status }, true)).toBeNull();
    }
    expect(withdrawBlock({ status: "SUBMITTED_FOR_FINAL_REVIEW" }, true)).toBe("SUBMITTED_FOR_FINAL_REVIEW");
    expect(withdrawBlock({ status: "APPROVED" }, true)).toBe("APPROVED");
    expect(withdrawBlock({ status: "CERTIFIED" }, true)).toBe("CERTIFIED");
    expect(withdrawBlock({ status: "WITHDRAWN" }, true)).toBe("WITHDRAWN");
    expect(withdrawBlock({ status: "EXPIRED" }, true)).toBe("EXPIRED");
  });
});

describe("normalizers", () => {
  it("reads the B1 envelope with counts and scope", () => {
    const page = normalizeCertificationEnrollmentsPage({
      status: "success",
      data: {
        items: [
          {
            enrollment_id: 9,
            user_id: "u-9",
            name: "Mateo",
            paternal_last_name: "Herrera",
            club_name: "Club Orión",
            section_name: "Conquistadores",
            club_type: "Conquistadores",
            local_field: { local_field_id: 7, name: "Campo Valle Alto" },
            status: "IN_PROGRESS",
            summary: { total: 19, approved: 12, submitted: 3 },
            submitted_requirements: [{ section_id: 4, name: "Plan adaptado", submitted_at: "2026-12-01" }],
            next_requirement: { section_id: 5, name: "Informe", status: "DRAFT", draft_saved_at: "2026-12-02" },
            situation: "revision",
            waiting_since: "2026-12-01T10:00:00.000Z",
          },
          { user_id: "", name: "sin usuario" },
        ],
        total: 1,
        page: 1,
        limit: 500,
        counts: {
          total: 1,
          by_situation: { revision: 1, participante: 0, parado: 0, avanzando: 0, cerrado: 0 },
          by_status: { IN_PROGRESS: 1 },
        },
        scope: { type: "UNION", local_fields: [{ local_field_id: 7, name: "Campo Valle Alto" }, { local_field_id: 8, name: "Río Claro" }] },
      },
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      club_type: "Conquistadores",
      local_field: { local_field_id: 7, name: "Campo Valle Alto" },
      summary: { total: 19, approved: 12, submitted: 3, changes_requested: 0 },
      next_requirement: { section_id: 5, status: "DRAFT" },
      situation: "revision",
    });
    expect(page.counts.by_situation.revision).toBe(1);
    expect(page.counts.by_status.CERTIFIED).toBe(0);
    expect(page.scope.type).toBe("UNION");
    expect(page.scope.local_fields).toHaveLength(2);
  });

  it("derives the counts when an older backend omits them", () => {
    const page = normalizeCertificationEnrollmentsPage({
      data: { items: [{ user_id: "u-1", status: "CERTIFIED", situation: "cerrado" }] },
    });
    expect(page.counts.total).toBe(1);
    expect(page.counts.by_status.CERTIFIED).toBe(1);
  });

  it("reads B2 with the per-module complete counts", () => {
    const stats = normalizeRequirementStats({
      status: "success",
      data: {
        version_id: 3,
        enrollments: 25,
        sections: [{ section_id: 1, module_id: 1, approved: 22, submitted: 1 }, { section_id: 0 }],
        modules: [{ module_id: 1, complete: 18 }, { module_id: 2 }, { module_id: 0, complete: 4 }],
      },
    });
    expect(stats).toEqual({
      version_id: 3,
      enrollments: 25,
      sections: [{ section_id: 1, module_id: 1, approved: 22, submitted: 1, changes_requested: 0, draft: 0, not_started: 0 }],
      modules: [
        { module_id: 1, complete: 18 },
        { module_id: 2, complete: 0 },
      ],
    });
  });

  it("keeps the module counts unknown (null, not zero) when B2 omits them", () => {
    expect(normalizeRequirementStats({ data: { version_id: 3, enrollments: 2, sections: [] } }).modules).toBeNull();
    expect(normalizeRequirementStats({ data: { version_id: null, enrollments: 0, sections: [], modules: [] } }).modules).toEqual([]);
  });
});
