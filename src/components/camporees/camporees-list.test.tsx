import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { CamporeesList, type CamporeesListProps } from "@/components/camporees/camporees-list";
import { toLocalListRow, toUnionListRow, type CamporeeHubRow } from "@/lib/camporees/list";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
if (!Element.prototype.hasPointerCapture) Element.prototype.hasPointerCapture = () => false;
if (!Element.prototype.releasePointerCapture) Element.prototype.releasePointerCapture = () => {};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/campamentos",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/api/camporees", () => ({
  deleteCamporee: vi.fn(),
  deleteUnionCamporee: vi.fn(),
}));

const today = "2027-03-01";
const hub = (row: ReturnType<typeof toLocalListRow>, writes = true): CamporeeHubRow => ({
  ...row,
  writes,
  canEdit: writes,
  canDelete: writes,
});

const running = hub(
  toLocalListRow(
    { local_camporee_id: 1, name: "Camporee Raíces", start_date: "2027-02-28", end_date: "2027-03-02", local_camporee_place: "Los Encinos", pending_count: 3, enrolled_clubs_count: 18, enrolled_people_count: 412 },
    today,
  ),
);
const registration = hub(
  toUnionCamporeeRow(),
  false,
);
const done = hub(
  toLocalListRow({ local_camporee_id: 3, name: "Camporee Sendas", start_date: "2026-11-01", end_date: "2026-11-03" }, today),
);

function toUnionCamporeeRow() {
  return toUnionListRow(
    { union_camporee_id: 2, name: "Camporee Horizonte", start_date: "2027-04-15", end_date: "2027-04-19", union_name: "Unión Cordillera", union_id: 9, local_fields_count: 3, pending_count: 7 },
    today,
  );
}

function renderList(props: Partial<CamporeesListProps> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CamporeesList
        rows={[running, registration, done]}
        failure={null}
        partialFailure={null}
        creatableKinds={["local", "union"]}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("CamporeesList", () => {
  it("mixes local and union rows grouped by phase, hiding finished by default", () => {
    renderList();
    const table = screen.getAllByRole("table")[0]!;
    expect(within(table).getByText("Camporee Raíces")).toBeTruthy();
    expect(within(table).getByText("Camporee Horizonte")).toBeTruthy();
    expect(within(table).queryByText("Camporee Sendas")).toBeNull();
    expect(within(table).getAllByText("En curso").length).toBeGreaterThan(1);
    expect(within(table).getByText("3 campos")).toBeTruthy();
  });

  it("shows the pending count only on rows the user writes", () => {
    renderList();
    const table = screen.getAllByRole("table")[0]!;
    expect(within(table).getByTitle("Por atender").textContent).toBe("3");
    expect(within(table).queryByText("7")).toBeNull();
  });

  it("filters finished camporees and by scope", async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole("button", { name: /Terminados/ }));
    const table = screen.getAllByRole("table")[0]!;
    expect(within(table).getByText("Camporee Sendas")).toBeTruthy();
    expect(within(table).queryByText("Camporee Raíces")).toBeNull();
  });

  it("searches by name and offers to clear when nothing matches", async () => {
    const user = userEvent.setup();
    renderList();
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("Ningún camporee coincide")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(screen.getAllByText("Camporee Sendas").length).toBeGreaterThan(0);
  });

  it("offers a menu when both kinds can be created and a plain button for one", async () => {
    const user = userEvent.setup();
    const { unmount } = renderList();
    await user.click(screen.getByRole("button", { name: "Nuevo camporee" }));
    expect(screen.getByRole("menuitem", { name: "Camporee de unión" })).toBeTruthy();
    unmount();
    renderList({ creatableKinds: ["local"] });
    expect(screen.getByRole("link", { name: "Nuevo camporee" }).getAttribute("href")).toBe(
      "/dashboard/campamentos/new",
    );
  });

  it("shows an empty state and an error state instead of an empty table", () => {
    const { unmount } = renderList({ rows: [] });
    expect(screen.getByText("Todavía no hay camporees")).toBeTruthy();
    unmount();
    renderList({ rows: [], failure: { kind: "error" } as never });
    expect(screen.getAllByText("No pudimos cargar los camporees").length).toBeGreaterThan(0);
  });

  it("warns when only one kind failed to load", () => {
    renderList({ partialFailure: "union" });
    expect(screen.getByRole("status").textContent).toContain("camporees de unión");
  });
});
