import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept off the <a>
    prefetch: _prefetch,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    prefetch?: boolean;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
const toggleMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/clubs/detail-actions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/clubs/detail-actions")>()),
  toggleClubSectionActiveAction: toggleMock,
}));

import messages from "../../../../messages/es.json";
import type { ClubDetailPayload } from "@/lib/clubs/types";
import { GeneralTab } from "./general-tab";
import { buildClubDetail, installRadixPolyfills } from "./detail-test-data";

function renderTab(data: ClubDetailPayload, props: Partial<React.ComponentProps<typeof GeneralTab>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <GeneralTab data={data} {...props} />
    </NextIntlClientProvider>,
  );
}

function withClub(club: Partial<ClubDetailPayload["club"]>): ClubDetailPayload {
  const base = buildClubDetail();
  return { ...base, club: { ...base.club, ...club } };
}

installRadixPolyfills();

beforeEach(() => toggleMock.mockReset());
afterEach(cleanup);

describe("GeneralTab club data", () => {
  it("lists the club's data as label/value rows", () => {
    renderTab(
      withClub({
        local_field: { name: "Campo Centro" },
        district: { name: "Distrito 4" },
        church: { name: "Iglesia Central" },
        address: "Calle 5 #20",
        created_at: "2025-03-10T12:00:00.000Z",
      }),
    );

    expect(screen.getByRole("heading", { name: "Datos del club" })).toBeInTheDocument();
    const term = (label: string) => screen.getByText(label, { selector: "dt" });
    expect(term("Campo local").nextElementSibling).toHaveTextContent("Campo Centro");
    expect(term("Distrito").nextElementSibling).toHaveTextContent("Distrito 4");
    expect(term("Iglesia").nextElementSibling).toHaveTextContent("Iglesia Central");
    expect(term("Dirección").nextElementSibling).toHaveTextContent("Calle 5 #20");
    expect(term("Registrado").nextElementSibling).toHaveTextContent(/2025/);
  });

  it("shows a dash for the data the club does not have", () => {
    renderTab(withClub({}));

    expect(screen.getByText("Dirección", { selector: "dt" }).nextElementSibling).toHaveTextContent("—");
  });

  it("shows the description with its line breaks", () => {
    renderTab(withClub({ description: "Primera línea\nSegunda línea" }));

    expect(screen.getByText(messages.clubs.detail.general.labelDescription)).toBeInTheDocument();
    const value = screen.getByText(/Primera línea/);
    expect(value).toHaveClass("whitespace-pre-line");
    expect(value.textContent).toBe("Primera línea\nSegunda línea");
  });

  it("shows a placeholder when the club has no description", () => {
    renderTab(withClub({ description: "   " }));

    expect(screen.getByText("Sin descripción")).toHaveClass("text-muted-foreground");
  });

  it("offers Editar only to someone who can edit the club", () => {
    const { unmount } = renderTab(buildClubDetail(), { canEdit: true });
    expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute("href", "/dashboard/clubs/7/edit");
    unmount();

    renderTab(buildClubDetail());
    expect(screen.queryByRole("link", { name: "Editar" })).not.toBeInTheDocument();
  });

  it("draws no map without a Google Maps key, even with coordinates", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", "");
    try {
      renderTab(withClub({ coordinates: { lat: 19.43, lng: -99.13 } }));

      expect(screen.queryByTitle("Mapa de la ubicación del club")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Abrir en Maps" })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("GeneralTab sections table", () => {
  it("has one row per section under the expected columns", () => {
    renderTab(buildClubDetail(), { canEdit: false });

    expect(screen.getByRole("heading", { name: "Secciones" })).toBeInTheDocument();
    expect(screen.getByText("Una por tipo de club")).toBeInTheDocument();
    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers.slice(0, 7)).toEqual([
      "Sección",
      "Estado",
      "Reunión",
      "Director",
      "Miembros",
      "Cuota",
      "Blanco de almas",
    ]);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    const [, first, second] = screen.getAllByRole("row");
    expect(first).toHaveTextContent("Conquistadores");
    expect(first).toHaveTextContent("Mateo Herrera"); // the director
    expect(first).toHaveTextContent("Habilitada");
    expect(second).toHaveTextContent("Aventureros");
    expect(second).toHaveTextContent("Lucía Gómez");
    // Counts people once even when they hold two roles.
    expect(within(first as HTMLElement).getAllByRole("cell")[4]).toHaveTextContent("4");
    // Members themselves live in their own tab.
    expect(screen.queryByText("Iker Montes")).not.toBeInTheDocument();
  });

  it("shows the meeting day and time of each section", () => {
    const data = buildClubDetail();
    renderTab({
      ...data,
      sections: [
        {
          club_section_id: 11,
          club_type_id: 2,
          active: true,
          meeting_day: [{ day: "sunday" }],
          meeting_time: [{ time: "09:00:00" }],
        },
        { club_section_id: 12, club_type_id: 1, active: true },
      ],
    } as unknown as ClubDetailPayload);

    expect(screen.getByText("Domingo · 09:00")).toBeInTheDocument();
  });

  it("marks disabled sections and sorts them after the enabled ones", () => {
    const data = buildClubDetail();
    const [first, second] = data.sectionMemberGroups;
    if (!first || !second) throw new Error("fixture");
    renderTab({ ...data, sectionMemberGroups: [{ ...first, active: false }, second] });

    expect(screen.getByText("Deshabilitada")).toBeInTheDocument();
    expect(screen.getByText("Habilitada")).toBeInTheDocument();
    const [, firstRow, secondRow] = screen.getAllByRole("row");
    expect(firstRow).toHaveTextContent("Aventureros");
    expect(secondRow).toHaveTextContent("Conquistadores");
    expect(screen.queryByText("Inactiva")).not.toBeInTheDocument();
  });

  it("shows an empty state when the club has no sections", () => {
    renderTab({ ...buildClubDetail(), sectionMemberGroups: [] });

    expect(screen.getByText("Este club aún no tiene secciones registradas.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("GeneralTab section controls", () => {
  it("offers Habilitar on a disabled section and a menu on an enabled one", () => {
    const data = buildClubDetail();
    const [first, second] = data.sectionMemberGroups;
    if (!first || !second) throw new Error("fixture");
    renderTab({ ...data, sectionMemberGroups: [first, { ...second, active: false }] });

    expect(screen.getByRole("button", { name: "Habilitar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Acciones de Conquistadores" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Acciones de Aventureros" })).not.toBeInTheDocument();
  });

  it("enables a disabled section through the server action", async () => {
    toggleMock.mockResolvedValue({ ok: true });
    const data = buildClubDetail();
    const [first, second] = data.sectionMemberGroups;
    if (!first || !second) throw new Error("fixture");
    renderTab({ ...data, sectionMemberGroups: [first, { ...second, active: false }] });

    await userEvent.click(screen.getByRole("button", { name: "Habilitar" }));

    await waitFor(() => expect(toggleMock).toHaveBeenCalledTimes(1));
    const [clubId, sectionId, , form] = toggleMock.mock.calls[0] as [number, number, unknown, FormData];
    expect(clubId).toBe(7);
    expect(sectionId).toBe(second.sectionId);
    expect(form.get("active")).toBe("true");
  });

  it("asks for confirmation before disabling a section", async () => {
    toggleMock.mockResolvedValue({ ok: true });
    renderTab(buildClubDetail(), { nextYear: "2027" });

    await userEvent.click(screen.getByRole("button", { name: "Acciones de Conquistadores" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Deshabilitar sección…" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("¿Deshabilitar Conquistadores?")).toBeInTheDocument();
    expect(dialog).toHaveTextContent("2027");
    expect(toggleMock).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Deshabilitar" }));
    await waitFor(() => expect(toggleMock).toHaveBeenCalledTimes(1));
    expect((toggleMock.mock.calls[0] as [number, number, unknown, FormData])[3].get("active")).toBe("false");
  });

  it("shows a locked, disabled item instead of the disable action for Master Guides", async () => {
    const data = buildClubDetail();
    const [first, second] = data.sectionMemberGroups;
    if (!first || !second) throw new Error("fixture");
    renderTab({
      ...data,
      sectionMemberGroups: [{ ...first, clubTypeName: "Guías Mayores" }, second],
    });

    await userEvent.click(screen.getByRole("button", { name: "Acciones de Conquistadores" }));

    const locked = await screen.findByRole("menuitem", { name: "Guías Mayores no se puede desactivar." });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("menuitem", { name: "Deshabilitar sección…" })).not.toBeInTheDocument();
  });

  it("shows no section controls without the toggle capability", () => {
    renderTab({ ...buildClubDetail(), canToggleSections: false });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
  });
});
