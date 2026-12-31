import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

let query = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/clubs/7",
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href}>
      {children}
    </a>
  ),
}));

import messages from "../../../../messages/es.json";
import { ClubDetailView } from "./club-detail-view";
import { buildClubDetail } from "./detail-test-data";

function renderView(props: Partial<React.ComponentProps<typeof ClubDetailView>> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="es" messages={messages}>
      <ClubDetailView
        data={buildClubDetail()}
        annualReports={[]}
        quarterlyReports={[]}
        yearLabels={{ current: "2026", next: "2027" }}
        {...props}
      />
    </NextIntlClientProvider>
      </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  query = "";
});

describe("ClubDetailView", () => {
  it("keeps the header to name and place, with the club actions in one menu", async () => {
    const user = userEvent.setup();
    renderView({ canEdit: true, canChangeActive: true });

    expect(screen.getByRole("heading", { level: 1, name: "Club Orión" })).toBeInTheDocument();
    const header = screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
    expect(within(header).queryAllByRole("term")).toHaveLength(0);
    expect(screen.queryByRole("link", { name: /Editar/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Más acciones del club" }));
    // The test double of next/link drops Radix's menuitem role; the real Link keeps it.
    expect(screen.getByRole("link", { name: "Editar datos del club" })).toHaveAttribute(
      "href",
      "/dashboard/clubs/7/edit",
    );
    await user.click(screen.getByRole("menuitem", { name: "Desactivar club…" }));
    expect(screen.getByRole("alertdialog", { name: "¿Desactivar Club Orión?" })).toBeInTheDocument();
  });

  it("shows no club menu to people who can neither edit nor deactivate", () => {
    renderView();

    expect(screen.queryByRole("button", { name: "Más acciones del club" })).not.toBeInTheDocument();
  });

  it("opens on sections and members, then club data, reports and history", () => {
    renderView();

    const tabs = within(screen.getByRole("tablist")).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Secciones y miembros6",
      "Datos del club",
      "Informes",
      "Historial",
    ]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  });

  it("hides the reports tab from people who cannot see periodic reports", () => {
    renderView({ canViewPeriodicReports: false });

    expect(screen.queryByRole("tab", { name: "Informes" })).not.toBeInTheDocument();
  });

  it("renders sections and members for the old ?tab=members link (the page also redirects it)", () => {
    query = "tab=members";
    renderView();

    expect(screen.getByRole("radiogroup", { name: "Sección" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /^Miembros/ })).not.toBeInTheDocument();
  });
});
