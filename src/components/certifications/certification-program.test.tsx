import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { normalizeCertificationProgram } from "@/lib/certifications/program";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

import { CertificationProgramView } from "@/components/certifications/certification-program";

const program = normalizeCertificationProgram({
  data: {
    certification_id: 1,
    name: "Capacitación básica",
    version: { version_id: 3, version_number: 1, min_duration_months: 12, max_duration_months: 24, published_at: null },
    modules: [
      {
        module_id: 10,
        name: "Necesidades especiales",
        sort_order: 1,
        sections: [
          { section_id: 4, name: "Plan adaptado", required: true, sort_order: 1 },
          { section_id: 5, name: "Lectura sugerida", required: false, sort_order: 2 },
        ],
      },
    ],
  },
})!;

function renderView(props: Partial<React.ComponentProps<typeof CertificationProgramView>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Mexico_City">
      <CertificationProgramView
        program={program}
        stats={{
          version_id: 3,
          enrollments: 25,
          sections: [{ section_id: 4, module_id: 10, approved: 16, submitted: 2, changes_requested: 3, draft: 0, not_started: 4 }],
          modules: [{ module_id: 10, complete: 14 }],
        }}
        statsFailure={null}
        where="en tu alcance"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("CertificationProgramView", () => {
  it("shows who has each module complete and the requirements with Obligatorio / Opcional", () => {
    renderView();
    expect(screen.getAllByRole("columnheader", { name: "Lo tienen completo" })).toHaveLength(1);
    const row = screen.getByTestId("board-10");
    expect(within(row).getByText("14 de 25")).toBeTruthy();
    expect(within(row).getByRole("img", { name: "14 de 25 lo tienen completo" })).toBeTruthy();
    expect(screen.getByText("25 personas activas")).toBeTruthy();
    // The approximate requirement-delivery metric is gone.
    expect(screen.queryByText(/cada persona cuenta una vez/)).toBeNull();
    expect(screen.getByText("Aprobado por 16 de 25")).toBeTruthy();
    expect(within(row).getByText(/Plan adaptado/)).toBeTruthy();
    expect(screen.getByText("Obligatorio")).toBeTruthy();
    expect(screen.getByText("Opcional")).toBeTruthy();
  });

  it("says «Sin dato» instead of zero when B2 does not report modules", () => {
    renderView({
      stats: {
        version_id: 3,
        enrollments: 25,
        sections: [{ section_id: 4, module_id: 10, approved: 16, submitted: 2, changes_requested: 3, draft: 0, not_started: 4 }],
        modules: null,
      },
    });
    const row = screen.getByTestId("board-10");
    expect(within(row).getByText("Sin dato")).toBeTruthy();
    expect(within(row).queryByText(/de 25/)).toBeNull();
  });

  it("says when nobody is enrolled instead of an empty board", () => {
    renderView({ stats: { version_id: 3, enrollments: 0, sections: [], modules: [] } });
    expect(screen.queryByTestId("board-10")).toBeNull();
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("keeps the requirements when the board fails", () => {
    renderView({ stats: null, statsFailure: { kind: "error" } });
    expect(screen.getByText("Plan adaptado")).toBeTruthy();
  });
});
