import { describe, expect, it } from "vitest";

import { moduleBoard, normalizeCertificationProgram } from "@/lib/certifications/program";

const payload = {
  status: "success",
  data: {
    certification_id: 1,
    name: "Capacitación básica para el personal del Club de Conquistadores",
    active: true,
    version: { version_id: 3, version_number: 1, min_duration_months: 12, max_duration_months: 24, published_at: "2026-03-02T00:00:00.000Z" },
    requirements_count: 3,
    modules: [
      {
        module_id: 20,
        name: "Necesidades especiales",
        sort_order: 2,
        sections: [
          { section_id: 5, name: "Informe de entrevista", required: true, sort_order: 2 },
          { section_id: 4, name: "Plan adaptado", required: true, sort_order: 1 },
        ],
      },
      { module_id: 10, name: "Estilos de enseñanza", sort_order: 1, sections: [{ section_id: 1, name: "Cuadro comparativo", required: false, sort_order: 1 }] },
    ],
  },
};

describe("normalizeCertificationProgram", () => {
  it("orders modules and requirements by sort_order and keeps the version", () => {
    const program = normalizeCertificationProgram(payload);
    expect(program?.version).toMatchObject({ version_number: 1, min_duration_months: 12, max_duration_months: 24 });
    expect(program?.modules.map((m) => m.module_id)).toEqual([10, 20]);
    expect(program?.modules[1].requirements.map((r) => r.section_id)).toEqual([4, 5]);
    expect(program?.modules[0].requirements[0].required).toBe(false);
    expect(program?.requirements_count).toBe(3);
  });

  it("reads a certification without a published version", () => {
    const program = normalizeCertificationProgram({ data: { certification_id: 2, name: "Liderazgo", version: null, modules: [] } });
    expect(program).toMatchObject({ version: null, modules: [], requirements_count: 0 });
  });

  it("returns null for something that is not a certification", () => {
    expect(normalizeCertificationProgram({ data: [] })).toBeNull();
  });
});

describe("moduleBoard", () => {
  const sections = [
    { section_id: 1, module_id: 10, approved: 20, submitted: 0, changes_requested: 0, draft: 0, not_started: 5 },
    { section_id: 4, module_id: 20, approved: 16, submitted: 2, changes_requested: 1, draft: 0, not_started: 6 },
    { section_id: 5, module_id: 20, approved: 15, submitted: 0, changes_requested: 2, draft: 1, not_started: 7 },
  ];

  it("shows who has each module complete and finds where people get stuck", () => {
    const program = normalizeCertificationProgram(payload)!;
    const rows = moduleBoard(program, {
      version_id: 3,
      enrollments: 25,
      sections,
      modules: [
        { module_id: 10, complete: 25 },
        { module_id: 20, complete: 14 },
      ],
    });
    expect(rows[0]).toMatchObject({ required: 0, complete: 25, enrollments: 25, stuck: null });
    // Sent and with changes add the required requirements only.
    expect(rows[1]).toMatchObject({ required: 2, complete: 14, enrollments: 25, submitted: 2, changes: 3 });
    expect(rows[1].stuck).toMatchObject({ changes: 2, requirement: { name: "Informe de entrevista" } });
  });

  it("counts a module B2 leaves out as nobody complete", () => {
    const program = normalizeCertificationProgram(payload)!;
    const rows = moduleBoard(program, { version_id: 3, enrollments: 25, sections, modules: [{ module_id: 20, complete: 14 }] });
    expect(rows.map((row) => row.complete)).toEqual([0, 14]);
  });

  it("keeps the complete count unknown when B2 does not send modules", () => {
    const program = normalizeCertificationProgram(payload)!;
    const rows = moduleBoard(program, { version_id: 3, enrollments: 25, sections, modules: null });
    expect(rows.map((row) => row.complete)).toEqual([null, null]);
    expect(rows[1]).toMatchObject({ submitted: 2, changes: 3 });
  });
});
