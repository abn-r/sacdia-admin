import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/es.json";
import type { AdminCountry } from "@/lib/catalogs/countries/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  deleteCountryAction: vi.fn(),
  reactivateCountryAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: mocks.refresh }),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));
vi.mock("@/lib/catalogs/countries/actions", () => ({
  createCountryAction: vi.fn(),
  updateCountryAction: vi.fn(),
  deleteCountryAction: mocks.deleteCountryAction,
  reactivateCountryAction: mocks.reactivateCountryAction,
}));

import { CountriesPageClient } from "@/components/catalogs/countries/countries-page-client";

const row = (id: number, name: string, abbreviation: string, active = true): AdminCountry => ({
  country_id: id,
  name,
  abbreviation,
  active,
  created_at: null,
  modified_at: null,
});

const countries = [row(1, "México", "MX"), row(2, "Chile", "CL"), row(3, "Cuba", "CU", false)];

function renderPage(props: Partial<React.ComponentProps<typeof CountriesPageClient>> = {}) {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CountriesPageClient countries={countries} canCreate canEdit canDelete {...props} />
    </NextIntlClientProvider>,
  );
}

const desktopRows = () => screen.getAllByRole("row").slice(1);

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("CountriesPageClient", () => {
  it("opens on Activos with both numbers, the finding sentence and the create button", () => {
    renderPage();
    expect(screen.getByRole("tab", { name: /Activos\s*2/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Inactivos\s*1/ })).toBeInTheDocument();
    expect(screen.getByText("2 países activos · 1 inactivo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nuevo país" })).toBeInTheDocument();
    expect(desktopRows()).toHaveLength(2);
    expect(screen.queryByText("Cuba")).not.toBeInTheDocument();
  });

  it("switches to the inactive rows and offers Reactivar, not Desactivar…", async () => {
    mocks.reactivateCountryAction.mockResolvedValue({ ok: true });
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(desktopRows()).toHaveLength(1);

    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Editar", "Ver uniones", "Reactivar"]);
    await user.click(items[2]!);

    await waitFor(() => expect(mocks.reactivateCountryAction).toHaveBeenCalledWith(3));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Cuba reactivado"));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("filters by search and explains a search with no results", async () => {
    renderPage();
    const user = userEvent.setup();
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(await screen.findByText("Nada coincide con “zzz”.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quitar búsqueda" }));
    expect(desktopRows()).toHaveLength(2);
  });

  it("shows the blocked dialog with a link to what blocks it when the API answers 409", async () => {
    mocks.deleteCountryAction.mockResolvedValue({
      error: "en uso",
      conflict: { code: "ADMIN_COUNTRY_IN_USE", count: 3 },
    });
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    await user.click(await screen.findByRole("menuitem", { name: /Desactivar/ }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText("¿Desactivar Chile?")).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Desactivar" }));

    const blocked = await screen.findByText("No se puede desactivar Chile");
    expect(blocked).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver uniones" })).toHaveAttribute("href", "/dashboard/catalogs/territory");
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("is read-only without the delete capability: no Desactivar…, Inactivos without actions", async () => {
    renderPage({ canDelete: false });
    expect(screen.getByText(/Desactivar lo hace un super administrador\./)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Editar", "Ver uniones"]);
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(desktopRows()).toHaveLength(1);
    expect(screen.queryAllByRole("button", { name: /acciones/i })).toHaveLength(0);
  });

  it("hides the create button without the create capability and has no Activo control in the form", async () => {
    renderPage({ canCreate: false });
    expect(screen.queryByRole("button", { name: "Nuevo país" })).not.toBeInTheDocument();
    cleanup();
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Nuevo país" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector('[name="active"]')).toBeNull();
    expect(within(dialog).queryByRole("switch")).not.toBeInTheDocument();
  });

  it("explains an empty catalog and an empty Inactivos tab", async () => {
    renderPage({ countries: [row(1, "México", "MX")] });
    await userEvent.setup().click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(await screen.findByText("No hay países inactivos.")).toBeInTheDocument();
    cleanup();
    renderPage({ countries: [] });
    expect(screen.getAllByText("Todavía no hay países.").length).toBeGreaterThan(0);
  });
});
