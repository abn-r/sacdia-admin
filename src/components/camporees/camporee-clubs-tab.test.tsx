import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { CamporeeClubsTab } from "@/components/camporees/camporee-clubs-tab";
import es from "../../../messages/es.json";

vi.mock("@/lib/api/camporees", () => ({
  getEnrolledClubs: vi.fn(),
  getUnionEnrolledClubs: vi.fn(),
  cancelClubEnrollment: vi.fn(),
  cancelUnionClubEnrollment: vi.fn(),
  approveCamporeeClub: vi.fn(),
  rejectCamporeeClub: vi.fn(),
  approveUnionCamporeeClub: vi.fn(),
  rejectUnionCamporeeClub: vi.fn(),
}));

vi.mock("@/components/camporees/enroll-club-dialog", () => ({
  EnrollClubDialog: () => null,
}));

afterEach(() => {
  cleanup();
});

describe("CamporeeClubsTab", () => {
  it("shows an empty state that points directors to the app when no clubs are enrolled", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="es" messages={es}>
        <CamporeeClubsTab camporeeId={1} initialClubs={[]} />
      </NextIntlClientProvider>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole("heading", { name: "Aún no hay clubes inscritos" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Los directores inscriben sus clubes desde la app, o puedes inscribir uno con «Inscribir club»."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inscribir club" })).toBeInTheDocument();
  });

  it("offers no write to who only reads camporees", () => {
    const club = {
      camporee_club_id: 9,
      club_section_id: 4,
      club_name: "Club Orión",
      status: "approved",
    } as never;
    const tab = (canDecide: boolean, clubs: never[]) => (
      <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="es" messages={es}>
        <CamporeeClubsTab camporeeId={1} initialClubs={clubs} canDecide={canDecide} />
      </NextIntlClientProvider>
      </QueryClientProvider>
    );

    const { unmount } = render(tab(true, [club]));
    const withWrite = screen.getAllByRole("button").length;
    unmount();

    render(tab(false, [club]));
    expect(screen.queryByRole("button", { name: "Inscribir club" })).toBeNull();
    // «Inscribir club» and the row's cancel action are both gone.
    expect(screen.getAllByRole("button")).toHaveLength(withWrite - 2);
    cleanup();

    render(tab(false, []));
    expect(screen.getByText("Los directores inscriben sus clubes desde la app.")).toBeInTheDocument();
  });
});
