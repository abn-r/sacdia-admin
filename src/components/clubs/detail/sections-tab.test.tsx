import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

const replace = vi.fn();
let query = "tab=sections&section=11";
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push: vi.fn() }),
  usePathname: () => "/dashboard/clubs/7",
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const listCounselors = vi.fn();
const getAssignable = vi.fn();
vi.mock("@/lib/api/clubs", () => ({
  listClassCounselorAssignments: (...args: unknown[]) => listCounselors(...args),
  getAssignableRoles: (...args: unknown[]) => getAssignable(...args),
}));
const listUsers = vi.fn();
vi.mock("@/lib/api/admin-users", () => ({
  listAdminUsers: (...args: unknown[]) => listUsers(...args),
}));
const listClasses = vi.fn();
vi.mock("@/lib/api/classes", () => ({ listClasses: (...args: unknown[]) => listClasses(...args) }));
const listContinuations = vi.fn();
vi.mock("@/lib/api/annual-continuations", () => ({
  listAllAnnualContinuationsFromClient: (...args: unknown[]) => listContinuations(...args),
  submitAnnualContinuationsFromClient: vi.fn(),
}));

const revokeRole = vi.fn();
const toggleSection = vi.fn();
const assignRole = vi.fn();
vi.mock("@/lib/clubs/detail-actions", () => ({
  assignClubRoleAction: (...args: unknown[]) => assignRole(...args),
  assignClassCounselorAction: vi.fn(),
  revokeClubRoleAction: (...args: unknown[]) => revokeRole(...args),
  revokeClassCounselorAction: vi.fn(),
  toggleClubSectionActiveAction: (...args: unknown[]) => toggleSection(...args),
  createClubSectionAction: vi.fn(),
}));
const designate = vi.fn();
vi.mock("@/lib/clubs/actions", () => ({
  designateClubSectionDirectorAction: (...args: unknown[]) => designate(...args),
  succeedClubSectionDirectorAction: vi.fn(),
}));

import messages from "../../../../messages/es.json";
import { buildClubDetail, installRadixPolyfills } from "./detail-test-data";
import { SectionsTab } from "./sections-tab";

installRadixPolyfills();

const yearLabels = { current: "2026", next: "2027" };

function renderTab(data = buildClubDetail()) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="es" messages={messages}>
      <SectionsTab data={data} yearLabels={yearLabels} canRevokeRoles />
    </NextIntlClientProvider>
      </QueryClientProvider>,
  );
}

/** The "Cargos" block only: the members table also names people and roles. */
function positionsBlock() {
  const block = screen.getByRole("heading", { name: /^Directiva/ }).closest("section");
  if (!block) throw new Error("no positions block");
  return block as HTMLElement;
}

function positionRow(label: string) {
  const row = within(positionsBlock()).getByText(label).closest("li");
  if (!row) throw new Error(`no row for ${label}`);
  return row as HTMLElement;
}

beforeEach(() => {
  vi.clearAllMocks();
  query = "tab=sections&section=11";
  listCounselors.mockResolvedValue([
    {
      assignment_id: "c-1",
      user_id: "u-valeria",
      class_id: 5,
      classes: { name: "Amigo" },
      users: { name: "Valeria", paternal_last_name: "Ortiz" },
    },
  ]);
  listClasses.mockResolvedValue({ data: [{ class_id: 5, name: "Amigo" }] });
  listContinuations.mockResolvedValue({ items: [], total: 0, toEnroll: 0 });
  getAssignable.mockResolvedValue({ guide_major_eligible: true, section_kind: "x", roles: [] });
  revokeRole.mockResolvedValue({ ok: true, success: "Rol removido." });
  toggleSection.mockResolvedValue({ ok: true, success: "Sección actualizada." });
});
afterEach(cleanup);

describe("SectionsTab positions (decision A)", () => {
  it("shows one row per position: who holds it, or «Asignar»", async () => {
    renderTab();

    expect(await screen.findByText("Directiva 2026")).toBeInTheDocument();
    expect(within(positionRow("Director")).getByText("Mateo Herrera")).toBeInTheDocument();
    expect(within(positionRow("Secretario")).getByText("Paola Núñez")).toBeInTheDocument();
    const deputy = positionRow("Subdirector");
    expect(within(deputy).getByText("Sin asignar")).toBeInTheDocument();
    expect(within(deputy).getByRole("button", { name: "Asignar Subdirector" })).toBeInTheDocument();
    // A filled single-slot position offers no second "Asignar".
    expect(within(positionRow("Director")).queryByRole("button", { name: /Asignar/ })).toBeNull();
  });

  it("keeps counselors in one row with the class next to the name", async () => {
    renderTab();

    const row = positionRow("Consejeros");
    await waitFor(() => expect(within(row).getByText("Valeria Ortiz")).toBeInTheDocument());
    expect(row).toHaveTextContent("Valeria Ortiz · Amigo");
  });

  it("puts director 2027 and the annual enrollment in the same section", async () => {
    renderTab();

    expect(await screen.findByRole("heading", { name: "Director 2027" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Inscripción anual 2026/ })).toBeInTheDocument();
  });

  it("shows the year, never the ecclesiastical year id", async () => {
    renderTab(buildClubDetail({ nextYearId: 12, designationsBySectionId: {
      11: {
        succession_id: "s-1",
        user_id: "u-iker",
        ecclesiastical_year_id: 12,
        effective_date: "2027-01-01",
        status: "pending",
        version: 1,
        outgoing_assignment_id: null,
      },
    } }));

    expect(await screen.findByRole("heading", { name: "Director 2027" })).toBeInTheDocument();
    expect(screen.queryByText(/designado para/i)).not.toBeInTheDocument();
    const block = screen.getByRole("heading", { name: "Director 2027" }).closest("section") as HTMLElement;
    expect(within(block).getByText(/Iker Montes/)).toBeInTheDocument();
    expect(within(block).getByText(/será director cuando empiece 2027/)).toBeInTheDocument();
  });
});

describe("SectionsTab actions", () => {
  it("states the three reasons the plan won't activate before designating", async () => {
    renderTab();

    await userEvent.click(await screen.findByRole("button", { name: "Designar…" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("El plan no se activa si:")).toBeInTheDocument();
    expect(within(dialog).getByText(/el director actual sigue activo/)).toBeInTheDocument();
    expect(within(dialog).getByText(/no es Guía Mayor/)).toBeInTheDocument();
    expect(within(dialog).getByText(/consentimiento del tutor/)).toBeInTheDocument();
    expect(designate).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Designar" })).toBeDisabled();
  });

  it("asks for confirmation before removing a position, then revokes it", async () => {
    renderTab();

    await screen.findByText("Directiva 2026");
    await userEvent.click(
      within(positionsBlock()).getByRole("button", { name: "Acciones de Paola Núñez" }),
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: "Quitar cargo…" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("¿Quitar a Paola Núñez como secretario?");
    expect(dialog).toHaveTextContent("Su membresía y sus demás cargos no cambian");
    expect(revokeRole).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Quitar cargo" }));
    await waitFor(() => expect(revokeRole).toHaveBeenCalledTimes(1));
    const form = revokeRole.mock.calls[0]?.[1] as FormData;
    expect(form.get("assignment_id")).toBe("as-2");
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("asks for confirmation before disabling a section and says what changes", async () => {
    renderTab();

    await userEvent.click(
      await screen.findByRole("button", { name: "Más acciones de Conquistadores" }),
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: "Deshabilitar sección…" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("¿Deshabilitar Conquistadores?");
    expect(dialog).toHaveTextContent("4 miembros dejan de ver las actividades");
    expect(dialog).toHaveTextContent("no se pueden inscribir en 2027");
    expect(toggleSection).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Deshabilitar" }));
    await waitFor(() => expect(toggleSection).toHaveBeenCalledTimes(1));
    expect((toggleSection.mock.calls[0]?.[3] as FormData).get("active")).toBe("false");
  });

  it("shows ineligible people dimmed with the reason instead of disabling without explanation", async () => {
    getAssignable.mockImplementation(async (_club: number, _section: number, userId: string) => ({
      guide_major_eligible: userId !== "u-iker",
      section_kind: "x",
      roles: [
        {
          role_id: "r-dep",
          role_name: "deputy-director",
          allowed: userId !== "u-iker",
          violation_rule: null,
          violation_code: userId === "u-iker" ? "CLUB_ROLE_GUIDE_MAJOR_REQUIRED" : null,
        },
      ],
    }));
    renderTab();

    await userEvent.click(await screen.findByRole("button", { name: "Asignar Subdirector" }));
    const dialog = await screen.findByRole("dialog");

    const reason = await within(dialog).findByText(
      "Solo un Guía Mayor puede tener un cargo distinto de miembro.",
    );
    const blockedRow = reason.closest("div.opacity-60");
    expect(blockedRow).not.toBeNull();
    expect(within(blockedRow as HTMLElement).getByText("Iker Montes")).toBeInTheDocument();
    expect(within(blockedRow as HTMLElement).getByRole("radio")).toBeDisabled();

    const eligible = within(dialog).getByRole("radio", { name: /Tomás Vega|Valeria Ortiz/ });
    await waitFor(() => expect(eligible).toBeEnabled());
  });
});

describe("SectionsTab first director", () => {
  /** Conquistadores without a director: only Iker, Valeria and Paola remain. */
  function vacantDirector(overrides = {}) {
    const data = buildClubDetail(overrides);
    return {
      ...data,
      sectionMemberGroups: data.sectionMemberGroups.map((group) => ({
        ...group,
        members: group.members.filter((member) => member.user_id !== "u-mateo"),
      })),
    };
  }

  function found(items: unknown[], total = items.length) {
    return { items, meta: { total }, endpointAvailable: true };
  }

  const elena = {
    user_id: "u-elena",
    full_name: "Elena Ibáñez",
    club_assignments: [{ club_name: "Club Lince", section_name: "Guías Mayores", role_name: "member" }],
    // Only the club step is left: naming them director closes it.
    post_registration: { complete: false, profile_picture_complete: true, personal_info_complete: true },
  };

  beforeEach(() => {
    getAssignable.mockResolvedValue({
      guide_major_eligible: true,
      section_kind: "CQ",
      roles: [{ role_id: "r-dir", role_name: "director", allowed: true, violation_rule: null, violation_code: null }],
    });
    listUsers.mockResolvedValue(found([elena]));
    assignRole.mockResolvedValue({ ok: true, success: "Rol asignado." });
  });

  async function openDialog(data = vacantDirector()) {
    renderTab(data);
    await userEvent.click(await screen.findByRole("button", { name: "Asignar Director" }));
    return screen.findByRole("dialog");
  }

  it("finds a registered person outside the section and assigns them", async () => {
    const dialog = await openDialog();
    const search = within(dialog).getByPlaceholderText("Buscar por nombre o correo");
    await userEvent.type(search, "el");
    expect(within(dialog).getByText(/Escribe al menos 3 letras/)).toBeInTheDocument();
    expect(listUsers).not.toHaveBeenCalled();

    await userEvent.type(search, "ena");
    const option = await within(dialog).findByRole("radio", { name: /Elena Ibáñez/ });
    expect(listUsers).toHaveBeenCalledTimes(1);
    expect(listUsers).toHaveBeenCalledWith({ search: "elena", active: true, page: 1, limit: 8 });
    expect(within(dialog).getByText("Ahora en Club Lince · Guías Mayores")).toBeInTheDocument();

    await userEvent.click(option);
    expect(
      within(dialog).getByText("Elena Ibáñez conserva también su lugar en Club Lince · Guías Mayores."),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Asignar" }));

    await waitFor(() => expect(assignRole).toHaveBeenCalledTimes(1));
    const formData = assignRole.mock.calls[0]?.[1] as FormData;
    expect(formData.get("user_id")).toBe("u-elena");
    expect(formData.get("role_id")).toBe("r-dir");
    expect(formData.get("section_id")).toBe("11");
  });

  it("blocks, with the reason, who lacks personal data or is not a Master Guide", async () => {
    listUsers.mockResolvedValue(
      found([
        { ...elena, club_assignments: [], post_registration: { complete: false, personal_info_complete: false } },
        { user_id: "u-bruno", full_name: "Bruno Elenes", club_assignments: [], post_registration: { complete: true } },
      ]),
    );
    getAssignable.mockImplementation(async (_club: number, _section: number, userId: string) => ({
      roles: [
        {
          role_id: "r-dir",
          role_name: "director",
          allowed: userId !== "u-bruno",
          violation_rule: null,
          violation_code: userId === "u-bruno" ? "CLUB_ROLE_GUIDE_MAJOR_REQUIRED" : null,
        },
      ],
    }));
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByPlaceholderText("Buscar por nombre o correo"), "elen");

    expect(await within(dialog).findByText("Le falta la foto o sus datos personales en la app.")).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: /Elena Ibáñez/ })).toBeDisabled();
    await waitFor(() => expect(within(dialog).getByRole("radio", { name: /Bruno Elenes/ })).toBeDisabled());
  });

  it("drops the chosen person when a new search takes them off the list", async () => {
    const dialog = await openDialog();
    const search = within(dialog).getByPlaceholderText("Buscar por nombre o correo");
    await userEvent.type(search, "elena");
    await userEvent.click(await within(dialog).findByRole("radio", { name: /Elena Ibáñez/ }));
    expect(within(dialog).getByRole("button", { name: "Asignar" })).toBeEnabled();

    listUsers.mockResolvedValue(found([]));
    await userEvent.type(search, "x");
    expect(within(dialog).getByRole("button", { name: "Asignar" })).toBeDisabled();
    expect(await within(dialog).findByText(/No hay otras personas registradas/)).toBeInTheDocument();
  });

  it("says when the search fails instead of claiming there is nobody", async () => {
    listUsers.mockRejectedValue(new Error("down"));
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByPlaceholderText("Buscar por nombre o correo"), "elena");
    expect(await within(dialog).findByText(/No se pudo buscar entre las personas registradas/)).toBeInTheDocument();
  });

  it("does not search outside the section for other positions or without the permission", async () => {
    const dialog = await openDialog(vacantDirector({ canDesignateNextDirector: false }));
    await userEvent.type(within(dialog).getByRole("textbox"), "elena");
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(listUsers).not.toHaveBeenCalled();
    cleanup();

    renderTab(vacantDirector());
    await userEvent.click(await screen.findByRole("button", { name: "Asignar Subdirector" }));
    const deputy = await screen.findByRole("dialog");
    await userEvent.type(within(deputy).getByRole("textbox"), "elena");
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(listUsers).not.toHaveBeenCalled();
  });
});

describe("SectionsTab annual enrollment", () => {
  it("lists the suggested class by name, not by number, and blocked people with the reason", async () => {
    listContinuations.mockResolvedValue({ total: 2, toEnroll: 2, items: [
      {
        user_id: "u-iker",
        name: "Iker Montes",
        base_section_id: 11,
        ecclesiastical_year_id: 12,
        annual_status: "not_enrolled",
        current_role: null,
        eligibility: "eligible",
        blocked_reason: null,
        suggested_class: { status: "resolved", class_id: 5 },
      },
      {
        user_id: "u-tomas",
        name: "Tomás Vega",
        base_section_id: 11,
        ecclesiastical_year_id: 12,
        annual_status: "not_enrolled",
        current_role: null,
        eligibility: "blocked",
        blocked_reason: "MR_CONSENT_NOT_VERIFIED",
        suggested_class: { status: "blocked" },
      },
    ] });
    renderTab();

    await userEvent.click(await screen.findByRole("button", { name: /^Inscripción anual 2026/ }));
    const sheet = await screen.findByRole("dialog");
    expect(await within(sheet).findByText("Clase sugerida: Amigo")).toBeInTheDocument();
    expect(sheet).not.toHaveTextContent("Clase sugerida: 5");
    expect(within(sheet).getByText(/Es menor y el consentimiento del tutor/)).toBeInTheDocument();
    expect(within(sheet).getByRole("checkbox", { name: /Tomás Vega/ })).toBeDisabled();
  });
});

describe("SectionsTab current-year gating", () => {
  it("offers «Asignar» only when the backend allows role management, with the year known", async () => {
    renderTab(buildClubDetail({ canManageRoles: false, currentYearId: 1 }));
    await screen.findByText("Directiva 2026");
    expect(within(positionsBlock()).queryByRole("button", { name: /Asignar/ })).toBeNull();
  });

  it("offers nothing to assign when the current year is unknown", async () => {
    renderTab(buildClubDetail({ canManageRoles: true, currentYearId: null }));
    await screen.findByRole("heading", { name: /^Directiva/ });
    expect(within(positionsBlock()).queryByRole("button", { name: /Asignar/ })).toBeNull();
  });

  it("offers the succession only with the backend flag", async () => {
    renderTab(buildClubDetail({ canSucceedDirector: false, canToggleSections: false, currentYearId: 1 }));
    await screen.findByText("Directiva 2026");
    expect(screen.queryByRole("button", { name: /^Más acciones/ })).toBeNull();
  });
});

describe("SectionsTab enrollment count", () => {
  it("labels the board row with the current year and counts the API total, not the first page", async () => {
    query = "tab=sections";
    listContinuations.mockResolvedValue({ items: [], total: 150, toEnroll: 130 });
    renderTab();

    const board = screen.getByRole("region", { name: "Directiva por sección" });
    await waitFor(() => expect(board).toHaveTextContent("130 por inscribir 2026"));
    expect(board).not.toHaveTextContent("por inscribir 2027");
  });

  it("shows the same total on the section button and in the sheet header", async () => {
    const item = (n: number) => ({
      user_id: `u-${n}`,
      name: `Persona ${n}`,
      base_section_id: 11,
      ecclesiastical_year_id: 11,
      annual_status: "not_enrolled",
      current_role: null,
      eligibility: "eligible",
      blocked_reason: null,
      suggested_class: { status: "pending" },
    });
    listContinuations.mockResolvedValue({ items: Array.from({ length: 3 }, (_, n) => item(n)), total: 5, toEnroll: 3 });
    renderTab();

    const button = await screen.findByRole("button", { name: /^Inscripción anual 2026/ });
    await waitFor(() => expect(button).toHaveTextContent("· 3"));
    await userEvent.click(button);
    const sheet = await screen.findByRole("dialog");
    expect(await within(sheet).findByText("Inscripción anual 2026")).toBeInTheDocument();
    expect(sheet).toHaveTextContent("5 por inscribir");
    expect(within(sheet).getAllByRole("checkbox")).toHaveLength(3);
  });
});

describe("SectionsTab coordinator view", () => {
  it("says the view is limited and never lists the hidden types as not enabled", async () => {
    renderTab(
      buildClubDetail({
        sectionsLimited: true,
        clubTypes: [{ club_type_id: 2, name: "Conquistadores" }],
        sections: [{ club_section_id: 11, club_type_id: 2, active: true }],
        canManageRoles: false,
        canCreateSections: false,
      }),
    );
    expect(
      screen.getByText("Solo ves las secciones que coordinas en este club."),
    ).toBeTruthy();
    expect(screen.queryByText("Secciones sin habilitar")).toBeNull();
  });
});

describe("SectionsTab workspace (V2)", () => {
  it("opens on the whole club, with a section column, when no section is chosen", async () => {
    query = "tab=sections";
    renderTab();

    expect(screen.getByRole("radio", { name: /Todo el club/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("columnheader", { name: "Sección" })).toBeInTheDocument();
    expect(screen.queryByText("Directiva 2026")).not.toBeInTheDocument();
  });

  it("titles the whole club and lists the board of each section, which opens it", async () => {
    query = "tab=sections";
    renderTab();

    expect(screen.getByRole("heading", { level: 2, name: "Todo el club" })).toBeInTheDocument();
    const board = screen.getByRole("region", { name: "Directiva por sección" });
    await userEvent.click(within(board).getByRole("button", { name: /^Conquistadores\s*Mateo Herrera/ }));
    expect(replace).toHaveBeenCalledWith(
      "/dashboard/clubs/7?tab=sections&section=11",
      { scroll: false },
    );
  });

  it("shows each person's age under the name, never the birth date", async () => {
    query = "tab=sections";
    renderTab();

    const table = screen.getByRole("table");
    expect(within(table).getByText("11 años")).toBeInTheDocument();
  });

  it("moves to a section from its summary card", async () => {
    query = "tab=sections";
    renderTab();

    await userEvent.click(screen.getByRole("radio", { name: /^Conquistadores/ }));
    expect(replace).toHaveBeenCalledWith(
      "/dashboard/clubs/7?tab=sections&section=11",
      { scroll: false },
    );
  });

  it("hides the section switch from people who cannot manage sections", async () => {
    renderTab(buildClubDetail({ canToggleSections: false, canSucceedDirector: false }));

    await screen.findByText("Directiva 2026");
    expect(screen.queryByRole("button", { name: /^Más acciones/ })).not.toBeInTheDocument();
  });

  it("asks the enrollment candidates once when a section is opened from the board", async () => {
    query = "tab=sections";
    const client = new QueryClient();
    const view = () => (
      <QueryClientProvider client={client}>
        <NextIntlClientProvider locale="es" messages={messages}>
          <SectionsTab data={buildClubDetail()} yearLabels={yearLabels} canRevokeRoles />
        </NextIntlClientProvider>
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    await waitFor(() => expect(listContinuations).toHaveBeenCalledWith(11));

    query = "tab=sections&section=11";
    rerender(view());
    await screen.findByText("Directiva 2026");

    expect(listContinuations.mock.calls.filter(([id]) => id === 11)).toHaveLength(1);
  });

  it("hides the annual enrollment from people who cannot enroll", async () => {
    renderTab(buildClubDetail({ canEnrollAnnualContinuations: false }));

    await screen.findByText("Directiva 2026");
    expect(screen.queryByRole("button", { name: /^Inscripción anual/ })).not.toBeInTheDocument();
  });

  it("hides assign and revoke from people who cannot manage positions", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="es" messages={messages}>
        <SectionsTab data={buildClubDetail({ canManageRoles: false })} yearLabels={yearLabels} canRevokeRoles={false} />
      </NextIntlClientProvider>
      </QueryClientProvider>,
    );

    await screen.findByText("Directiva 2026");
    expect(within(positionsBlock()).queryByRole("button", { name: /Asignar/ })).toBeNull();
    expect(within(positionsBlock()).queryByRole("button", { name: /^Acciones de/ })).toBeNull();
  });
});
