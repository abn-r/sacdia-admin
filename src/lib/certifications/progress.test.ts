import { describe, expect, it } from "vitest";
import { attentionRequirements, normalizeProgress } from "@/lib/certifications/progress";

const live = {
  status: "success",
  data: {
    enrollment_id: 5,
    certification_id: 3,
    status: "IN_PROGRESS",
    enrollment_date: "2026-02-03T00:00:00.000Z",
    modules: [
      {
        module_id: 1,
        name: "Estilos de enseñanza",
        sections: [
          { section_id: 11, name: "Cuadro comparativo", status: "APPROVED", reviewed_at: "2026-04-10T00:00:00.000Z", last_review_comment: "Claro y completo.", required: true },
          { section_id: 12, name: "Plan adaptado", status: "CHANGES_REQUESTED", submitted_at: "2026-12-05", reviewed_at: "2026-12-09", last_review_comment: "Agrega tres ajustes concretos.", required: true },
        ],
      },
      {
        module_id: 2,
        name: "Disciplina",
        sections: [
          { section_id: 21, name: "Diez reglas", status: "SUBMITTED", submitted_at: "2026-11-22", required: true },
          { section_id: 22, name: "Optativa", completed: false, required: false },
        ],
      },
    ],
  },
};

describe("normalizeProgress", () => {
  it("reads the state, dates and last comment of each requirement", () => {
    const data = normalizeProgress(live, "u-1", 3);
    expect(data.status).toBe("IN_PROGRESS");
    expect(data.enrolled_at).toBe("2026-02-03T00:00:00.000Z");
    expect(data.modules[0].requirements[1]).toMatchObject({
      status: "CHANGES_REQUESTED",
      submitted_at: "2026-12-05",
      reviewed_at: "2026-12-09",
      last_review_comment: "Agrega tres ajustes concretos.",
    });
    expect(data.modules[1].requirements[1]).toMatchObject({ status: "NOT_STARTED", required: false });
  });

  it("maps the legacy completed flag", () => {
    const data = normalizeProgress({ modules: [{ module_id: 1, sections: [{ section_id: 1, completed: true }] }] }, "u", 1);
    expect(data.modules[0].requirements[0].status).toBe("APPROVED");
  });
});

describe("attentionRequirements", () => {
  it("lists what was sent or came back with changes, in program order", () => {
    expect(attentionRequirements(normalizeProgress(live, "u-1", 3)).map((r) => r.section_id)).toEqual([12, 21]);
  });
});
