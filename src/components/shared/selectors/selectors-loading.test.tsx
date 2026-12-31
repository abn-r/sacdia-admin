import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import messages from "../../../../messages/es.json";

const listClubsMock = vi.fn();
const listClubSectionsMock = vi.fn();
const listClubMembersMock = vi.fn();
const listSectionMembersMock = vi.fn();
const listYearsMock = vi.fn();

vi.mock("@/lib/api/clubs", () => ({
  listClubs: (...args: unknown[]) => listClubsMock(...args),
  listClubSections: (...args: unknown[]) => listClubSectionsMock(...args),
  listClubMembers: (...args: unknown[]) => listClubMembersMock(...args),
  listNormalizedClubSectionMembers: (...args: unknown[]) => listSectionMembersMock(...args),
}));
vi.mock("@/lib/api/catalogs", () => ({
  listEcclesiasticalYears: (...args: unknown[]) => listYearsMock(...args),
}));

import { ClubSelect } from "@/components/shared/selectors/club-select";
import { ClubSectionSelect } from "@/components/shared/selectors/club-section-select";
import { EcclesiasticalYearSelect } from "@/components/shared/selectors/ecclesiastical-year-select";
import { MemberCombobox } from "@/components/units/member-combobox";

// cmdk measures the list on mount.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= RO as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function withIntl(node: ReactNode) {
  return (
    <NextIntlClientProvider locale="es" messages={messages}>
      {node}
    </NextIntlClientProvider>
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("ClubSelect", () => {
  it("waits for the first open, shows the spinner, then the clubs", async () => {
    const request = deferred<unknown>();
    listClubsMock.mockReturnValue(request.promise);
    render(withIntl(<ClubSelect value={null} onChange={vi.fn()} />));

    expect(listClubsMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("combobox"));

    expect(await screen.findByText("Cargando clubes...")).toBeInTheDocument();
    request.resolve({ data: [{ club_id: 7, name: "Club Orión" }] });

    expect(await screen.findByText("Club Orión")).toBeInTheDocument();
    expect(screen.queryByText("Cargando clubes...")).toBeNull();
    expect(listClubsMock).toHaveBeenCalledTimes(1);
  });

  it("shows the request error instead of the list", async () => {
    listClubsMock.mockRejectedValue(new Error("Sin conexión"));
    render(withIntl(<ClubSelect value={null} onChange={vi.fn()} />));

    await userEvent.click(screen.getByRole("combobox"));

    expect(await screen.findByText("Sin conexión")).toBeInTheDocument();
    expect(screen.queryByText("Cargando clubes...")).toBeNull();
  });

  it("does not refetch when a club is picked", async () => {
    listClubsMock.mockResolvedValue([{ club_id: 7, name: "Club Orión" }]);
    const onChange = vi.fn();
    const { rerender } = render(withIntl(<ClubSelect value={null} onChange={onChange} />));

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Club Orión"));
    expect(onChange).toHaveBeenCalledWith(7, { club_id: 7, name: "Club Orión" });

    rerender(withIntl(<ClubSelect value={7} onChange={onChange} />));
    expect(screen.getByRole("combobox")).toHaveTextContent("Club Orión");
    expect(listClubsMock).toHaveBeenCalledTimes(1);
  });
});

describe("ClubSectionSelect", () => {
  const sections = [
    { club_section_id: 5, club_type_id: 2, active: true, club_types: { name: "Conquistadores" } },
  ];

  it("stays disabled and fetches nothing without a club", () => {
    render(withIntl(<ClubSectionSelect clubId={null} value={null} onChange={vi.fn()} />));

    const trigger = screen.getByRole("combobox");
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveTextContent("Selecciona un club primero");
    expect(listClubSectionsMock).not.toHaveBeenCalled();
  });

  it("loads a preselected section and reloads when the club changes", async () => {
    listClubSectionsMock.mockResolvedValue(sections);
    const onChange = vi.fn();
    const { rerender } = render(
      withIntl(<ClubSectionSelect clubId={1} value={5} onChange={onChange} />),
    );

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveTextContent("Conquistadores"));
    expect(listClubSectionsMock).toHaveBeenCalledWith(1, { includeInactive: false });

    const next = deferred<unknown>();
    listClubSectionsMock.mockReturnValue(next.promise);
    rerender(withIntl(<ClubSectionSelect clubId={2} value={5} onChange={onChange} />));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(listClubSectionsMock).toHaveBeenLastCalledWith(2, { includeInactive: false });
    await userEvent.click(screen.getByRole("combobox"));
    expect(await screen.findByText("Cargando secciones...")).toBeInTheDocument();

    next.resolve([]);
    expect(await screen.findByText("Sin resultados")).toBeInTheDocument();
  });

  it("lists nothing once the club is cleared", async () => {
    listClubSectionsMock.mockResolvedValue(sections);
    const { rerender } = render(
      withIntl(<ClubSectionSelect clubId={1} value={5} onChange={vi.fn()} />),
    );
    await waitFor(() => expect(screen.getByRole("combobox")).toHaveTextContent("Conquistadores"));

    rerender(withIntl(<ClubSectionSelect clubId={null} value={5} onChange={vi.fn()} />));

    expect(screen.getByRole("combobox")).toHaveTextContent("Selecciona un club primero");
  });
});

describe("EcclesiasticalYearSelect", () => {
  it("loads right away when a year is preselected", async () => {
    listYearsMock.mockResolvedValue([
      {
        ecclesiastical_year_id: 3,
        name: "2026",
        active: true,
        start_date: "2026-01-01",
        end_date: "2026-12-31",
      },
    ]);
    render(withIntl(<EcclesiasticalYearSelect value={3} onChange={vi.fn()} />));

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveTextContent("2026"));
    expect(listYearsMock).toHaveBeenCalledTimes(1);
  });

  it("shows the request error", async () => {
    listYearsMock.mockRejectedValue(new Error("Sin conexión"));
    render(withIntl(<EcclesiasticalYearSelect value={null} onChange={vi.fn()} />));

    await userEvent.click(screen.getByRole("combobox"));

    expect(await screen.findByText("Sin conexión")).toBeInTheDocument();
  });
});

describe("MemberCombobox", () => {
  it("loads the section members on first open", async () => {
    const request = deferred<unknown>();
    listSectionMembersMock.mockReturnValue(request.promise);
    render(withIntl(<MemberCombobox clubId={1} sectionId={4} value="" onChange={vi.fn()} />));

    expect(listSectionMembersMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("combobox"));

    expect(await screen.findByText("Cargando miembros...")).toBeInTheDocument();
    expect(listSectionMembersMock).toHaveBeenCalledWith(1, 4, { active: true });
    request.resolve([{ user_id: "u1", name: "Mateo Herrera" }]);

    expect(await screen.findByText("Mateo Herrera")).toBeInTheDocument();
    expect(listClubMembersMock).not.toHaveBeenCalled();
  });
});
