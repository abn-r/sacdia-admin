import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import es from "../../../messages/es.json";
import { HomeLoading } from "@/components/dashboard/home-loading";
import { HomeProgressBand } from "@/components/dashboard/home-progress-band";
import { HomePastorView, HomeView, type HomeViewProps } from "@/components/dashboard/home-view";
import type {
  DashboardMetrics,
  OperationsDashboardChild,
  OperationsDashboardData,
  OperationsDashboardScope,
} from "@/lib/api/operations-dashboard";
import type { ReviewQueueCounts } from "@/lib/api/review-queues";
import { buildHomeQueues } from "@/lib/dashboard/home-queues";
import { rankClubs } from "@/lib/dashboard/operations-home";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => cleanup());

const NOW = Date.parse("2026-12-09T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const h = es.dashboardHub.home;

function wrap(node: ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={es} timeZone="America/Mexico_City">
      {node}
    </NextIntlClientProvider>,
  );
}

function metrics(
  overrides: { expected?: number; sent?: number; coverage?: number | null; operational?: number; nonOperational?: number } = {},
): DashboardMetrics {
  const expected = overrides.expected ?? 2;
  const sent = overrides.sent ?? expected;
  return {
    administrative_clubs: { total: 1, active: 1, inactive: 0 },
    operations: {
      operational_clubs: overrides.operational ?? 1,
      non_operational_clubs: overrides.nonOperational ?? 0,
      operational_sections: 1,
      operational_rate_pct: 100,
    },
    people: { institutionally_active: 772, platform_accounts: { active: 500, inactive: 0 } },
    classes: {
      total_enrollments: 621,
      distinct_people: 600,
      by_class: [
        { class_id: 1, class_name: "Amigo", club_type_id: 2, club_type_name: "Conquistadores", display_order: 1, enrollment_count: 40 },
      ],
    },
    monthly_reports: {
      expected_sections: expected,
      submitted_sections: sent,
      draft_sections: 0,
      generated_sections: 0,
      missing_sections: expected - sent,
      coverage_pct: overrides.coverage === undefined ? (expected ? (sent / expected) * 100 : null) : overrides.coverage,
    },
    honors: { in_progress: 0, pending_review: 0, approved: 37, attribution: "current_affiliation" },
    activities: { registered: 210, joint_registered: 0, distinct_participating_sections: 1 },
    queues: {
      role_assignments_pending: 0,
      transfers_pending: 0,
      class_validations_pending: 0,
      honors_review_pending: 0,
      annual_folders_pending_union: 0,
    },
  };
}

function child(id: number, name: string, level: OperationsDashboardChild["level"], m = metrics()): OperationsDashboardChild {
  return { id, name, level, ...m };
}

function dashboard(scope: OperationsDashboardScope, children: OperationsDashboardChild[]): OperationsDashboardData {
  return {
    meta: {
      computed_at: "2026-12-09T14:00:00.000Z",
      cached: false,
      cache_ttl_seconds: 300,
      definitions_version: "1",
      scope,
      period: {
        ecclesiastical_year: { id: 4, start_date: "2026-01-01", end_date: "2026-12-31", active: true },
        reporting_month: { year: 2026, month: 11 },
      },
    },
    summary: metrics({ expected: 40, sent: 36, operational: 24, nonOperational: 2 }),
    children,
    data_quality: [],
  };
}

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

const queuesOf = (counts: ReviewQueueCounts, oldest = {}) => ({
  ok: true as const,
  data: buildHomeQueues({ counts, oldest, canOpen: () => true, now: NOW }),
});

const FIELD_SCOPE: OperationsDashboardScope = {
  level: "local_field",
  id: 7,
  name: "Campo Valle Alto",
  path: [{ level: "union", id: 3, name: "Unión Cordillera" }],
};

const FIELD_CLUBS = [
  child(21, "Club Orión", "club"),
  child(22, "Club Lucero", "club", metrics({ expected: 2, sent: 1 })),
  child(23, "Club Betel", "club", metrics({ operational: 0, nonOperational: 1, expected: 0, sent: 0 })),
];

function fieldProps(overrides: Partial<HomeViewProps> = {}): HomeViewProps {
  const data = dashboard(FIELD_SCOPE, FIELD_CLUBS);
  return {
    header: { scopeName: "Campo Valle Alto", yearLabel: "2026", reportsLabel: "noviembre 2026", computedLabel: "9 dic, 08:00" },
    mode: "dispatch",
    data,
    queues: queuesOf(FIELD_COUNTS, FIELD_OLDEST),
    scopeName: "Campo Valle Alto",
    monthLabel: "noviembre",
    drillHref: (entry) => `/dashboard?local_field_id=${entry.id}`,
    clubRows: rankClubs(data.children, true).map(({ club, state }) => ({
      id: club.id,
      name: club.name,
      href: `/dashboard/clubs/${club.id}`,
      state,
      sent: club.monthly_reports.submitted_sections,
      expected: club.monthly_reports.expected_sections,
    })),
    ...overrides,
  };
}

function headingTexts() {
  return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
}

function expectNoPlaceWords() {
  expect(document.body.textContent ?? "").not.toMatch(/ranking|clasificaci|posici|puesto/i);
}

describe("HomeView, dispatch (campo local)", () => {
  it("opens with «Por atender», then «Mis clubes», the board and the clubs table", () => {
    wrap(<HomeView {...fieldProps()} />);

    expect(headingTexts()).toEqual([h.work.title, h.clubsField.title, h.board.title, h.clubsTable.titleMine]);
    expect(screen.getByRole("heading", { level: 1, name: h.title })).toBeInTheDocument();
    expectNoPlaceWords();
  });

  it("states the total, draws the bar by group and starts with the most urgent queue", () => {
    wrap(<HomeView {...fieldProps()} />);

    const field = screen.getByRole("heading", { name: h.work.title }).closest("section") as HTMLElement;
    expect(field).toHaveTextContent("41");
    expect(field).toHaveTextContent("pendientes en 8 de 9 bandejas");
    expect(within(field).getByRole("img")).toHaveAccessibleName(
      "Pendientes por grupo: Solicitudes 20, Validaciones 13, Certificados 3, Carpetas 5",
    );
    expect(within(field).getByRole("heading", { name: h.work.linesTitle })).toBeInTheDocument();
    expect(within(field).getByRole("link", { name: "Empezar por Traslados" })).toHaveAttribute(
      "href",
      "/dashboard/requests/transfers",
    );
    expect(within(field).getByText("Atrasado, 16 días")).toBeInTheDocument();
  });

  it("groups the board, shows parts and ages, and keeps the late chip for queues with a deadline", () => {
    wrap(<HomeView {...fieldProps()} />);

    const board = screen.getByRole("heading", { name: h.board.title }).closest("section") as HTMLElement;
    expect(board).toHaveTextContent("41 pendientes · 1 vacía");
    const groups = within(board).getAllByRole("region").map((group) => group.getAttribute("aria-label"));
    expect(groups).toEqual(["Solicitudes", "Validaciones", "Certificados", "Carpetas"]);
    const classes = within(board).getByRole("link", { name: /Especialidades y clases/ });
    expect(classes).toHaveTextContent("5 especialidades · 3 requisitos de clase · 1 propuesta de instructor");
    expect(classes).toHaveTextContent("Atrasado, 7 días");
    // Registros anuales waited 12 days with no deadline: age only, no chip.
    const enrollments = within(board).getByRole("link", { name: /Registros anuales/ });
    expect(enrollments).toHaveTextContent("más antiguo, 12 días");
    expect(enrollments).not.toHaveTextContent("Atrasado");
    // Group totals carry the count's weight; the empty queue: a muted 0, no age.
    const requests = within(board).getByRole("region", { name: "Solicitudes" });
    expect(within(requests).getByText("20")).toHaveClass("font-semibold", "text-foreground");
    expect(within(board).getByText("Atrasado, 16 días").closest('[data-slot="badge"]')).toHaveAttribute(
      "data-variant",
      "soft-warning",
    );
    const imports = within(board).getByRole("link", { name: /Cargas por certificado/ });
    expect(imports).toHaveTextContent(/^Cargas por certificado0$/);
  });

  it("lists clubs without a queue column, missing reports first", () => {
    wrap(<HomeView {...fieldProps()} />);

    const table = screen.getByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headers).toEqual(["Club", "Informe de noviembre", "Operación"]);
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Club Lucero");
    expect(rows[0]).toHaveTextContent("Falta 1");
    expect(rows[1]).toHaveTextContent("No operativo");
    expect(within(rows[1]).getByText("No operativo").closest('[data-slot="badge"]')).toHaveAttribute(
      "data-variant",
      "soft-warning",
    );
    expect(within(rows[2]).getByRole("link", { name: "Club Orión" })).toHaveAttribute("href", "/dashboard/clubs/21");
    const stacked = document.querySelector('[data-layout="stacked"]') as HTMLElement;
    const stackedRows = within(stacked).getAllByRole("listitem");
    expect(stackedRows[0]).toHaveTextContent("Club LuceroOperativoInforme de noviembre: Falta 11 de 2 enviados");
    expect(within(stackedRows[1]).getByText("No operativo").closest('[data-slot="badge"]')).not.toBeNull();
    expect(within(stacked).getByRole("link", { name: /Club Orión/ })).toHaveAttribute("href", "/dashboard/clubs/21");
  });

  it("keeps «Personas y formación» collapsed behind a real disclosure", () => {
    wrap(<HomeView {...fieldProps()} />);

    const trigger = screen.getByRole("button", { name: /Personas y formación/ });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveTextContent("772 personas activas · 621 inscripciones a clases · 210 actividades");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(h.more.honors)).toBeInTheDocument();
  });
});

describe("HomeView, al día", () => {
  it("is calm: no late chip, no start button, every queue at zero", () => {
    const zero = Object.fromEntries(Object.keys(FIELD_COUNTS).map((key) => [key, 0])) as ReviewQueueCounts;
    const clubs = FIELD_CLUBS.map((entry) => child(entry.id, entry.name, "club"));
    wrap(<HomeView {...fieldProps({ queues: queuesOf(zero), data: dashboard(FIELD_SCOPE, clubs), clubRows: [] })} />);

    expect(screen.queryByText(/Atrasado/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Empezar por/ })).not.toBeInTheDocument();
    expect(screen.getByText(h.work.clearText)).toBeInTheDocument();
    expect(screen.getByText(h.clubsField.clearText)).toBeInTheDocument();
    expect(screen.getByText(h.board.allEmpty)).toBeInTheDocument();
  });
});

describe("HomeView, errors", () => {
  it("shows the failure only in «Por atender» when the counts fail; the rest renders", () => {
    wrap(<HomeView {...fieldProps({ queues: { ok: false, error: { kind: "error" } } })} />);

    expect(screen.getByText(h.work.errorTitle)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: h.board.title })).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: h.clubsField.title })).toHaveLength(2);
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});

describe("HomeView, supervise (unión)", () => {
  const scope: OperationsDashboardScope = { level: "union", id: 3, name: "Unión Cordillera", path: [] };
  const fields = [
    child(7, "Campo Valle Alto", "local_field", metrics({ expected: 32, sent: 27, operational: 24, nonOperational: 2 })),
    child(8, "Campo Los Pinos", "local_field", metrics({ expected: 30, sent: 30, operational: 20, nonOperational: 0 })),
    child(9, "Campo Sierra Verde", "local_field", metrics({ expected: 20, sent: 19, operational: 14, nonOperational: 3 })),
  ];

  it("opens with «Territorio», then the compact «Por atender», the children table and the compact board", () => {
    wrap(
      <HomeView
        {...fieldProps({ mode: "supervise", data: dashboard(scope, fields), scopeName: "Unión Cordillera", clubRows: [] })}
      />,
    );

    expect(headingTexts()).toEqual([
      h.territory.title,
      h.work.title,
      "Campos de Unión Cordillera",
      h.board.compactTitle,
    ]);
    const territory = screen.getByRole("heading", { name: h.territory.title }).closest("section") as HTMLElement;
    expect(within(territory).getByRole("img")).toHaveAccessibleName("2 de 3 campos con brecha");
    expect(territory).toHaveTextContent("campos con brecha en noviembre");
    expect(within(territory).getByRole("link", { name: "Campo Valle Alto" })).toHaveAttribute(
      "href",
      "/dashboard?local_field_id=7",
    );
    expect(territory).toHaveTextContent(h.territory.rule);

    const table = screen.getByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headers).not.toContain(h.work.title);
    const rows = within(table).getAllByRole("row").slice(1);
    // Both have one reason: the lower report coverage goes first.
    expect(rows[0]).toHaveTextContent("Campo Valle Alto");
    expect(rows[0]).toHaveTextContent("Con brechainformes 84.4%");
    expect(rows[1]).toHaveTextContent("Campo Sierra Verde");
    expect(rows[1]).toHaveTextContent("3 clubes no operativos");
    expect(rows[2]).toHaveTextContent("Campo Los Pinos");
    expect(rows[2]).toHaveTextContent("Al día");

    // The compact board drops the parts line.
    const board = document.getElementById("home-board") as HTMLElement;
    expect(board).not.toHaveTextContent("5 especialidades");
    expectNoPlaceWords();
  });

  it("keeps children without clubs as their own state: not a gap, not up to date, last", () => {
    const empty = metrics({ expected: 0, sent: 0, coverage: null, operational: 0, nonOperational: 0 });
    const withEmpty = [...fields, child(10, "Campo Arenal", "local_field", empty), child(11, "Campo Bahía", "local_field", empty)];
    wrap(
      <HomeView
        {...fieldProps({ mode: "supervise", data: dashboard(scope, withEmpty), scopeName: "Unión Cordillera", clubRows: [] })}
      />,
    );

    const territory = screen.getByRole("heading", { name: h.territory.title }).closest("section") as HTMLElement;
    // M still counts every child.
    expect(within(territory).getByRole("img")).toHaveAccessibleName("2 de 5 campos con brecha");
    expect(territory).toHaveTextContent("Con brecha2Al día1Sin clubes2");
    const tones = Array.from(within(territory).getByRole("img").querySelectorAll("[data-tone]")).map((node) =>
      node.getAttribute("data-tone"),
    );
    expect(tones).toEqual(["gap", "gap", "none", "track", "track"]);

    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent?.includes("Sin clubes"))).toEqual([false, false, false, true, true]);
    expect(rows[3]).not.toHaveTextContent("Al día");
    expect(rows[3].querySelector('[data-slot="badge"]')).toBeNull();
  });

  it("paints every warning state as the same tinted chip", () => {
    wrap(
      <HomeView
        {...fieldProps({ mode: "supervise", data: dashboard(scope, fields), scopeName: "Unión Cordillera", clubRows: [] })}
      />,
    );
    const chips = Array.from(document.querySelectorAll('[data-slot="badge"]'));
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.every((chip) => chip.getAttribute("data-variant") === "soft-warning")).toBe(true);
    expect(chips.map((chip) => chip.textContent)).toEqual(expect.arrayContaining(["Con brecha", "Atrasado, 16 días"]));
  });

  it("gives phones a stacked row per child with the same figures, the whole row a drill link", () => {
    wrap(
      <HomeView
        {...fieldProps({ mode: "supervise", data: dashboard(scope, fields), scopeName: "Unión Cordillera", clubRows: [] })}
      />,
    );

    const stacked = document.querySelector('[data-layout="stacked"]') as HTMLElement;
    const links = within(stacked).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard?local_field_id=7",
      "/dashboard?local_field_id=9",
      "/dashboard?local_field_id=8",
    ]);
    expect(links[0]).toHaveTextContent("Campo Valle Alto26 clubes");
    expect(links[0]).toHaveTextContent("Informes de noviembre: 84.4%27 de 32");
    expect(links[0]).toHaveTextContent("Operativos: 24 de 26");
    expect(links[0]).toHaveTextContent("Con brechainformes 84.4%");
    expect(links[2]).toHaveTextContent("Al día");
  });

  it("never truncates names and never starts a wrapped header line with a dot", () => {
    wrap(
      <HomeView
        {...fieldProps({ mode: "supervise", data: dashboard(scope, fields), scopeName: "Unión Cordillera", clubRows: [] })}
      />,
    );
    expect(document.querySelectorAll(".truncate")).toHaveLength(0);
    expect(screen.getByRole("group", { name: h.context.label }).textContent).not.toContain("·");
  });

  it("places the band before the disclosure", () => {
    wrap(
      <HomeView
        {...fieldProps({
          mode: "supervise",
          data: dashboard(scope, fields),
          clubRows: [],
          band: (
            <HomeProgressBand
              yearLabel="2026"
              clubTypeName="Conquistadores"
              href="/dashboard/annual-folders/rankings?club_type_id=2"
              figures={{ recognized: 17, none: 3, noFolder: 2, total: 22 }}
            />
          ),
        })}
      />,
    );

    const band = screen.getByRole("heading", { name: "Progreso anual 2026" }).closest("section") as HTMLElement;
    expect(band).toHaveTextContent("17 de 22 clubes de Conquistadores con reconocimiento · 2 sin carpeta evaluada");
    expect(within(band).getByRole("img")).toHaveAccessibleName(
      "Con reconocimiento 17, sin reconocimiento 3, sin carpeta evaluada 2",
    );
    expect(within(band).getByRole("link", { name: /Abrir Progreso anual/ })).toHaveAttribute(
      "href",
      "/dashboard/annual-folders/rankings?club_type_id=2",
    );
    expectNoPlaceWords();
  });
});

describe("HomeView, coordinator", () => {
  it("says how many clubs do not operate and owe no report", () => {
    const scope: OperationsDashboardScope = { level: "coordinator", id: null, name: "Campo Valle Alto", path: [] };
    const data = dashboard(scope, [
      child(1, "Orión", "club"),
      child(2, "Vega", "club", metrics({ expected: 0, operational: 0, nonOperational: 1 })),
    ]);
    wrap(<HomeView {...fieldProps({ data })} />);

    expect(screen.getAllByText("1 club no opera y no debe informe.")[0]).toBeInTheDocument();
  });

  it("shows «Mis secciones» with the sections that owe the report", () => {
    const scope: OperationsDashboardScope = { level: "coordinator", id: null, name: "Campo Valle Alto", path: [] };
    const data = dashboard(scope, FIELD_CLUBS);
    wrap(<HomeView {...fieldProps({ data })} />);

    expect(headingTexts()).toEqual([h.work.title, h.sectionsField.title, h.board.title, h.clubsTable.titleSections]);
    const field = screen.getAllByRole("heading", { name: h.sectionsField.title })[0].closest("section") as HTMLElement;
    expect(field).toHaveTextContent("36 de 40");
    expect(field).toHaveTextContent("secciones con el informe de noviembre");
    expect(within(field).getByText("Club Lucero")).toBeInTheDocument();
  });
});

describe("HomePastorView", () => {
  it("lists his three queues, zeros muted, and a quiet link to his clubs", () => {
    wrap(
      <HomePastorView
        header={{}}
        queues={queuesOf({ ...NONE, club_enrollments: 2, investitures: 1, service_credentials: 0 }, {
          club_enrollments: daysAgo(4),
          investitures: daysAgo(9),
        })}
        clubsHref="/dashboard/clubs"
      />,
    );

    const field = screen.getByRole("heading", { name: h.work.title }).closest("section") as HTMLElement;
    expect(within(field).getByRole("heading", { name: h.work.pastorAsideTitle })).toBeInTheDocument();
    const lines = within(field).getAllByRole("listitem").map((item) => item.textContent);
    expect(lines).toEqual([
      "InvestidurasAtrasado, 9 días1",
      "Registros anualesmás antiguo, 4 días2",
      "Constancias de consejería0",
    ]);
    expect(field).toHaveTextContent(h.work.pastorFoot);
    expect(screen.getByRole("link", { name: /Mis clubes/ })).toHaveAttribute("href", "/dashboard/clubs");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("HomeLoading", () => {
  it("follows each role's layout order", () => {
    wrap(<HomeLoading kind="dispatch" />);
    expect(screen.getByText(h.board.title).compareDocumentPosition(screen.getByText(h.clubsField.title))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    cleanup();

    wrap(<HomeLoading kind="supervise" />);
    expect(screen.getByText(h.territory.title).compareDocumentPosition(screen.getByText(h.board.compactTitle))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    cleanup();

    wrap(<HomeLoading kind="pastor" />);
    expect(screen.queryByText(h.board.title)).not.toBeInTheDocument();
  });
});
