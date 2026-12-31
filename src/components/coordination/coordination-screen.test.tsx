import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import type {
  CoordinationAssignment,
  CoordinationCandidate,
  CoordinationFieldCoverage,
  CoordinationFieldRollup,
  CoordinationSection,
} from "@/lib/api/coordination";
import type { AdminTerritoryScope } from "@/lib/auth/territory-scope";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

let search = new URLSearchParams();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push, replace: vi.fn() }),
  usePathname: () => "/dashboard/coordination",
  useSearchParams: () => search,
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const api = {
  getCoordinationFieldCoverage: vi.fn(),
  listCoordinationCoverage: vi.fn(),
  createCoordinationZone: vi.fn(),
  backfillCoordinatorAssignments: vi.fn(),
  createCoordinatorAssignment: vi.fn(),
};
vi.mock("@/lib/api/coordination", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/coordination")>();
  return {
    ...original,
    getCoordinationFieldCoverage: (...a: unknown[]) => api.getCoordinationFieldCoverage(...a),
    listCoordinationCoverage: (...a: unknown[]) => api.listCoordinationCoverage(...a),
    createCoordinationZone: (...a: unknown[]) => api.createCoordinationZone(...a),
    backfillCoordinatorAssignments: (...a: unknown[]) => api.backfillCoordinatorAssignments(...a),
    createCoordinatorAssignment: (...a: unknown[]) => api.createCoordinatorAssignment(...a),
  };
});

import { CoordinationScreen } from "@/components/coordination/coordination-screen";

const TODAY = "2026-12-14";
const FIELD_SCOPE: AdminTerritoryScope = { level: "local_field", localFieldId: 1, localFieldName: "Campo Valle Alto" };
const UNION_SCOPE: AdminTerritoryScope = { level: "union", unionId: 5, unionName: "Unión Norte" };

function section(id: number, clubId: number, clubName: string, typeId: number, districtId: number, zoneId: number | null, over: Partial<CoordinationSection> = {}): CoordinationSection {
  return {
    club_section_id: id,
    club_id: clubId,
    club_name: clubName,
    club_type_id: typeId,
    district_id: districtId,
    zone_id: zoneId,
    coverage: "none",
    covered_by: [],
    ...over,
  };
}

const MATEO = { user_id: "u-1", name: "Mateo", paternal_last_name: "Herrera", maternal_last_name: null, email: "mateo@example.org" };

function zoneAssignment(): CoordinationAssignment {
  return {
    assignment_id: "a-1",
    assignment_type: "ZONE",
    zone_id: 100,
    club_type_id: 2,
    club_section_id: null,
    active: true,
    start_date: "2026-03-01",
    end_date: null,
    status: "current",
    sections_count: 1,
    user: MATEO,
    zone: { zone_id: 100, name: "Zona Norte", active: true },
    club_type: { club_type_id: 2, name: "Conquistadores" },
    club_section: null,
    created_at: "2026-03-01T10:00:00Z",
    created_by: null,
  };
}

function candidate(over: Partial<CoordinationCandidate> = {}): CoordinationCandidate {
  return {
    user_id: "u-2",
    name: "Lucía",
    paternal_last_name: "Paredes",
    maternal_last_name: null,
    email: "lucia@example.org",
    role_name: "coordinator",
    local_field_id: 1,
    local_field_name: "Campo Valle Alto",
    assignment_ids: [],
    director_section_ids: [],
    ...over,
  };
}

function coverage(over: Partial<CoordinationFieldCoverage> = {}): CoordinationFieldCoverage {
  return {
    local_field: { local_field_id: 1, name: "Campo Valle Alto", union_id: 5, union_name: "Unión Norte" },
    today: TODAY,
    can_manage: true,
    club_types: [
      { club_type_id: 1, name: "Aventureros" },
      { club_type_id: 2, name: "Conquistadores" },
    ],
    summary: {
      clubs: 3,
      sections: 3,
      with_coordinator: 1,
      general_only: 0,
      without: 2,
      districts: 2,
      free_districts: 1,
      zones_active: 1,
      assignments_current: 1,
      unassigned_people: 1,
    },
    general: null,
    districts: [
      { district_id: 10, name: "Distrito Centro", zone_id: 100, clubs: 2, sections: 2 },
      { district_id: 11, name: "Distrito Sur", zone_id: null, clubs: 1, sections: 1 },
    ],
    zones: [
      { zone_id: 100, name: "Zona Norte", description: null, active: true, district_ids: [10], clubs: 2, sections: 2 },
      { zone_id: 101, name: "Zona Vieja", description: null, active: false, district_ids: [], clubs: 0, sections: 0 },
    ],
    sections: [
      section(1, 1, "Orión", 2, 10, 100, { coverage: "covered", covered_by: ["a-1"] }),
      section(2, 2, "Alfa", 1, 10, 100),
      section(3, 3, "Delta", 2, 11, null),
    ],
    assignments: [zoneAssignment()],
    unassigned: [candidate()],
    ...over,
  };
}

function rollup(id: number, name: string, over: Partial<CoordinationFieldRollup> = {}): CoordinationFieldRollup {
  return {
    local_field_id: id,
    name,
    union_id: 5,
    union_name: "Unión Norte",
    sections: 10,
    with_coordinator: 8,
    general_only: 1,
    without: 1,
    zones_active: 2,
    districts: 4,
    free_districts: 0,
    assignments_current: 3,
    unassigned_people: 0,
    general: null,
    can_manage: false,
    ...over,
  };
}

function renderScreen(scope: AdminTerritoryScope = FIELD_SCOPE, canManage = true) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      <CoordinationScreen territoryScope={scope} canManage={canManage} canOpenUsers />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  search = new URLSearchParams();
  push.mockReset();
  for (const fn of Object.values(api)) fn.mockReset();
});

afterEach(() => cleanup());

describe("CoordinationScreen · local field", () => {
  it("draws the coverage summary, the zone slots and the end groups", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage());
    renderScreen();

    expect(await screen.findByText("Cobertura de Campo Valle Alto")).toBeTruthy();
    expect(api.getCoordinationFieldCoverage).toHaveBeenCalledWith(1);
    expect(api.listCoordinationCoverage).not.toHaveBeenCalled();
    expect(screen.getByText("Dónde falta coordinador cercano")).toBeTruthy();
    expect(within(screen.getByTestId("coordination-general-line")).getByText(/nadie/)).toBeTruthy();

    const zone = screen.getByTestId("coordination-zone-100");
    expect(within(zone).getByText("Zona Norte")).toBeTruthy();
    expect(within(screen.getByTestId("coordination-slot-2")).getByText("Mateo Herrera")).toBeTruthy();
    expect(within(screen.getByTestId("coordination-slot-1")).getByText("Sin coordinador · asignar")).toBeTruthy();

    expect(screen.getByText("Sin zona")).toBeTruthy();
    expect(within(screen.getByTestId("coordination-free-11")).getByText("Distrito Sur")).toBeTruthy();
    expect(screen.getByText("Secciones con coordinador propio")).toBeTruthy();
    expect(screen.getByText("Zonas inactivas")).toBeTruthy();
    expect(screen.getByText("Zona Vieja")).toBeTruthy();

    expect(screen.getByRole("button", { name: "Nueva zona" })).toBeTruthy();
    expect(screen.queryByTestId("coordination-read-only")).toBeNull();
  });

  it("lists free districts with clubs first and folds many empty ones", async () => {
    const empties = Array.from({ length: 7 }, (_, i) => ({
      district_id: 20 + i,
      name: `Distrito Vacío ${i + 1}`,
      zone_id: null,
      clubs: 0,
      sections: 0,
    }));
    const base = coverage();
    api.getCoordinationFieldCoverage.mockResolvedValue(
      coverage({ districts: [...empties.slice(0, 3), ...base.districts, ...empties.slice(3)] }),
    );
    renderScreen();

    const free = await screen.findByTestId("coordination-free-11");
    const group = free.closest("section")!;
    const rows = within(group).getAllByTestId(/^coordination-free-/);
    expect(rows[0]).toBe(free);
    expect(within(group).queryByText("Distrito Vacío 1")).toBeNull();

    fireEvent.click(within(group).getByRole("button", { name: /Ver 7 distritos sin clubes/ }));
    expect(await within(group).findByText("Distrito Vacío 1")).toBeTruthy();
    expect(within(group).getAllByTestId(/^coordination-free-/)).toHaveLength(8);
  });

  it("is read-only when the field cannot be managed", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage({ can_manage: false }));
    renderScreen();

    expect(await screen.findByTestId("coordination-read-only")).toBeTruthy();
    expect(screen.getByText("Solo lectura. Lo configura el campo local.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Nueva zona" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Asignar" })).toBeNull();
    expect(screen.queryByText("Sin coordinador · asignar")).toBeNull();
    expect(screen.queryByRole("button", { name: "Asignar todo el campo a…" })).toBeNull();
  });

  it("is read-only without the manage capability even if the field allows it", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage());
    renderScreen(FIELD_SCOPE, false);
    expect(await screen.findByTestId("coordination-read-only")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Nueva zona" })).toBeNull();
  });

  it("shows the contract reason of a failed zone creation", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage());
    api.createCoordinationZone.mockRejectedValue(
      new ApiError("Conflict", 409, {
        status: "error",
        code: "RECORD_CONFLICT",
        message: "Conflict",
        data: { reason: "zone_name_taken" },
      }),
    );
    renderScreen();

    fireEvent.click(await screen.findByRole("button", { name: "Nueva zona" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nombre"), { target: { value: "Zona Norte" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Crear zona" }));

    expect(await within(dialog).findByText("Ya hay una zona con ese nombre en este campo.")).toBeTruthy();
    expect(api.createCoordinationZone).toHaveBeenCalledWith(1, { name: "Zona Norte", district_ids: [] });
  });

  it("asks for the zone name before calling the API", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage());
    renderScreen();

    fireEvent.click(await screen.findByRole("button", { name: "Nueva zona" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Crear zona" }));
    expect(await within(dialog).findByText("Escribe el nombre de la zona.")).toBeTruthy();
    expect(api.createCoordinationZone).not.toHaveBeenCalled();
  });

  it("suggests who coordinates the whole field with the backfill preview", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage());
    api.backfillCoordinatorAssignments.mockResolvedValue({
      dry_run: true,
      local_field_id: 1,
      existing_general: null,
      created: [{ ...candidate(), assignment_id: null }],
      skipped: [],
    });
    renderScreen();

    const [suggest] = await screen.findAllByRole("button", { name: "Asignar todo el campo a…" });
    fireEvent.click(suggest!);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Sugerida")).toBeTruthy();
    expect(within(dialog).getByText("Lucía Paredes")).toBeTruthy();
    expect(api.backfillCoordinatorAssignments).toHaveBeenCalledWith(1, true);

    fireEvent.click(within(dialog).getByRole("button", { name: "Asignar" }));
    await waitFor(() => expect(api.backfillCoordinatorAssignments).toHaveBeenCalledWith(1, false));
    expect(api.createCoordinatorAssignment).not.toHaveBeenCalled();
  });

  it("closes the suggestion and reloads the field when the whole-field slot was taken meanwhile", async () => {
    const { toast } = await import("sonner");
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage());
    api.backfillCoordinatorAssignments
      .mockResolvedValueOnce({
        dry_run: true,
        local_field_id: 1,
        existing_general: null,
        created: [{ ...candidate(), assignment_id: null }],
        skipped: [],
      })
      .mockRejectedValueOnce(
        new ApiError("Conflict", 409, {
          status: "error",
          code: "RECORD_CONFLICT",
          message: "Conflict",
          data: { reason: "general_slot_taken" },
        }),
      );
    renderScreen();

    const [suggest] = await screen.findAllByRole("button", { name: "Asignar todo el campo a…" });
    fireEvent.click(suggest!);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Sugerida");
    const loads = api.getCoordinationFieldCoverage.mock.calls.length;

    fireEvent.click(within(dialog).getByRole("button", { name: "Asignar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(toast.error).toHaveBeenCalledWith(
      "Alguien ya coordina todo el campo. Actualizamos la pantalla: está en su fila, con «Reemplazar» en «…».",
    );
    await waitFor(() => expect(api.getCoordinationFieldCoverage.mock.calls.length).toBeGreaterThan(loads));
  });

  it("shows only the next step while the field is not set up", async () => {
    api.getCoordinationFieldCoverage.mockResolvedValue(
      coverage({
        summary: { ...coverage().summary, with_coordinator: 0, without: 3, zones_active: 0, free_districts: 2, assignments_current: 0, unassigned_people: 0 },
        districts: [
          { district_id: 10, name: "Distrito Centro", zone_id: null, clubs: 2, sections: 2 },
          { district_id: 11, name: "Distrito Sur", zone_id: null, clubs: 1, sections: 1 },
        ],
        zones: [],
        sections: [section(1, 1, "Orión", 2, 10, null), section(2, 2, "Alfa", 1, 10, null), section(3, 3, "Delta", 2, 11, null)],
        assignments: [],
        unassigned: [],
      }),
    );
    renderScreen();

    expect(await screen.findByText("Sin configurar")).toBeTruthy();
    const step = screen.getByTestId("coordination-next-step");
    expect(within(step).getByText("Lo siguiente: agrupa los distritos en zonas")).toBeTruthy();
    expect(within(step).getByRole("button", { name: "Crear la primera zona" })).toBeTruthy();
    expect(screen.queryByTestId("coordination-zone-100")).toBeNull();
  });

  it("shows an error with retry when the coverage cannot load", async () => {
    api.getCoordinationFieldCoverage.mockRejectedValueOnce(new ApiError("boom", 500, {})).mockResolvedValue(coverage());
    renderScreen();

    expect(await screen.findByText("No pudimos cargar la coordinación")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Reintentar/ }));
    expect(await screen.findByText("Cobertura de Campo Valle Alto")).toBeTruthy();
  });
});

describe("CoordinationScreen · territory", () => {
  it("lists the fields with their whole-field holder and drills down", async () => {
    api.listCoordinationCoverage.mockResolvedValue([
      rollup(1, "Campo Valle Alto", { general: { ...MATEO, start_date: "2026-03-01" } }),
      rollup(2, "Campo Sierra", { without: 4, with_coordinator: 5 }),
    ]);
    renderScreen(UNION_SCOPE, false);

    const first = await screen.findByTestId("coordination-field-1");
    expect(within(first).getByText("Mateo Herrera")).toBeTruthy();
    expect(within(screen.getByTestId("coordination-field-2")).getByText("Nadie")).toBeTruthy();
    expect(screen.getByText("Campos que piden atención")).toBeTruthy();
    expect(api.getCoordinationFieldCoverage).not.toHaveBeenCalled();

    fireEvent.click(first);
    expect(push).toHaveBeenCalledWith("/dashboard/coordination?local_field_id=1", { scroll: false });
  });

  it("opens a field with crumbs back to the union", async () => {
    search = new URLSearchParams("local_field_id=1");
    api.listCoordinationCoverage.mockResolvedValue([rollup(1, "Campo Valle Alto")]);
    api.getCoordinationFieldCoverage.mockResolvedValue(coverage({ can_manage: false }));
    renderScreen(UNION_SCOPE, false);

    const crumbs = await screen.findByRole("navigation", { name: "Territorio" });
    expect(within(crumbs).getByRole("link", { name: "Unión Norte" }).getAttribute("href")).toBe("/dashboard/coordination");
    expect(await screen.findByTestId("coordination-read-only")).toBeTruthy();
  });

  it("says so when the account reaches no field", async () => {
    api.listCoordinationCoverage.mockResolvedValue([]);
    renderScreen(UNION_SCOPE, false);
    expect(await screen.findByText("Sin campos locales")).toBeTruthy();
  });
});
