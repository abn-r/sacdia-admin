import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/es.json";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: mocks.refresh }),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));

import { useCatalogWords } from "@/components/catalogs/shared/catalog-i18n";
import { catalogRowActions } from "@/components/catalogs/shared/catalog-row-actions";
import { CatalogEmpty } from "@/components/catalogs/shared/catalog-states";
import { CatalogMobileList } from "@/components/catalogs/shared/catalog-mobile-list";
import { CatalogStatusTabs } from "@/components/catalogs/shared/catalog-status-tabs";
import { CatalogBlockedDialog } from "@/components/catalogs/shared/catalog-status-dialogs";
import { useCatalogFinding } from "@/components/catalogs/shared/use-catalog-finding";
import { useCatalogStatusFlow } from "@/components/catalogs/shared/use-catalog-status-flow";

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale="es" messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("useCatalogWords", () => {
  it("reads the words of a catalog and its blocked sentence", () => {
    const { result } = renderHook(() => useCatalogWords("allergies"), { wrapper: Wrapper });
    expect(result.current.one).toBe("alergia");
    expect(result.current.many).toBe("alergias");
    expect(result.current.gender).toBe("f");
    expect(result.current.blocked(12)).toBe(
      "12 miembros la tienen registrada. Mientras siga en uso no se puede desactivar.",
    );
  });

  it("falls back to the generic sentence with the count, and to the no-count sentence", () => {
    const { result } = renderHook(() => useCatalogWords("diseases"), { wrapper: Wrapper });
    expect(result.current.effect).toBe("Deja de ofrecerse en los formularios.");
    expect(result.current.blocked(2)).toMatch(/^2 registros lo usan\./);
    expect(result.current.blocked(undefined)).toMatch(/^Todavía hay registros que lo usan/);
  });

  it("names the dependants of the catalogs that have a noun for them", () => {
    const blocked = (slug: string) =>
      renderHook(() => useCatalogWords(slug), { wrapper: Wrapper }).result.current.blocked(3);
    expect(blocked("club-types")).toContain("secciones de club");
    expect(blocked("activity-types")).toContain("actividades");
    expect(blocked("relationship-types")).toContain("tutelas");
    expect(blocked("honor-categories")).toContain("especialidades");
    expect(blocked("camporee-event-types")).toContain("eventos");
    expect(blocked("ecclesiastical-years")).toContain("asignaciones de rol");
  });
});

describe("useCatalogFinding", () => {
  const words = () => renderHook(() => useCatalogWords("allergies"), { wrapper: Wrapper }).result.current;

  it("counts active and inactive rows and adds who can deactivate for non-super users", () => {
    const w = words();
    const withDelete = renderHook(() => useCatalogFinding(w, { active: 107, inactive: 3 }, true), { wrapper: Wrapper });
    expect(withDelete.result.current).toBe("107 alergias activas · 3 inactivas.");
    const without = renderHook(() => useCatalogFinding(w, { active: 107, inactive: 3 }, false), { wrapper: Wrapper });
    expect(without.result.current).toBe("107 alergias activas · 3 inactivas. Desactivar lo hace un super administrador.");
  });

  it("says there are none yet when the catalog is empty", () => {
    const w = words();
    const { result } = renderHook(() => useCatalogFinding(w, { active: 0, inactive: 0 }, true), { wrapper: Wrapper });
    expect(result.current).toBe("Todavía no hay alergias.");
  });
});

describe("CatalogStatusTabs", () => {
  it("always shows both numbers and reports the picked tab", async () => {
    const onValueChange = vi.fn();
    render(
      <Wrapper>
        <CatalogStatusTabs value="active" onValueChange={onValueChange} activeCount={107} inactiveCount={0} />
      </Wrapper>,
    );
    expect(screen.getByRole("tab", { name: /Activos\s*107/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Inactivos\s*0/ })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(onValueChange).toHaveBeenCalledWith("inactive");
  });
});

describe("catalogRowActions", () => {
  const labels = { edit: "Editar", viewKids: "Ver módulos", deactivate: "Desactivar…", reactivate: "Reactivar" };
  const base = { inactive: false, canEdit: true, canDelete: true, labels, onDeactivate: vi.fn(), onReactivate: vi.fn() };
  const names = (actions: ReturnType<typeof catalogRowActions>) =>
    actions.filter((action) => !action.hidden).map((action) => action.label);

  it("offers Editar, the child link and Desactivar… on an active row", () => {
    expect(names(catalogRowActions({ ...base, kidsHref: "/x" }))).toEqual(["Editar", "Ver módulos", "Desactivar…"]);
  });

  it("offers Reactivar on an inactive row", () => {
    expect(names(catalogRowActions({ ...base, inactive: true }))).toEqual(["Editar", "Reactivar"]);
  });

  it("hides the status change without the delete capability and Editar without update", () => {
    expect(names(catalogRowActions({ ...base, canDelete: false }))).toEqual(["Editar"]);
    expect(names(catalogRowActions({ ...base, canEdit: false, canDelete: false }))).toEqual([]);
  });
});

describe("CatalogMobileList", () => {
  it("renders two lines per record and opens the editor on tap", async () => {
    const onOpen = vi.fn();
    render(
      <CatalogMobileList
        label="Lista de alergias"
        items={[{ key: 1, title: "Penicilina", subtitle: "Medicamento · Grave", onOpen }]}
      />,
    );
    const list = screen.getByRole("list", { name: "Lista de alergias" });
    expect(list.className).toContain("md:hidden");
    await userEvent.setup().click(within(list).getByRole("button", { name: /Penicilina/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(within(list).getByText("Medicamento · Grave")).toBeInTheDocument();
  });
});

describe("CatalogEmpty", () => {
  const Probe = (props: Partial<React.ComponentProps<typeof CatalogEmpty>>) => {
    const words = useCatalogWords("allergies");
    return <CatalogEmpty status="active" words={words} {...props} />;
  };

  it("invites to create when there are none yet", () => {
    render(
      <Wrapper>
        <Probe create={<button>Nueva alergia</button>} />
      </Wrapper>,
    );
    expect(screen.getByText("Todavía no hay alergias.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva alergia" })).toBeInTheDocument();
  });

  it("says there are no inactive rows on the Inactivos tab", () => {
    render(
      <Wrapper>
        <Probe status="inactive" />
      </Wrapper>,
    );
    expect(screen.getByText("No hay alergias inactivas.")).toBeInTheDocument();
  });

  it("names the search and clears it", async () => {
    const onClearSearch = vi.fn();
    render(
      <Wrapper>
        <Probe query="zzz" onClearSearch={onClearSearch} />
      </Wrapper>,
    );
    expect(screen.getByText("Nada coincide con “zzz”.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Quitar búsqueda" }));
    expect(onClearSearch).toHaveBeenCalled();
  });
});

describe("CatalogBlockedDialog", () => {
  it("shows a link to what blocks it", () => {
    render(
      <CatalogBlockedDialog
        open
        title="No se puede desactivar Clase"
        message="2 módulos"
        closeLabel="Entendido"
        viewKids={{ label: "Ver módulos", href: "/dashboard/catalogs/class-modules?class_id=1" }}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole("link", { name: "Ver módulos" })).toHaveAttribute(
      "href",
      "/dashboard/catalogs/class-modules?class_id=1",
    );
  });
});

describe("useCatalogStatusFlow", () => {
  function Harness({
    deactivate,
    reactivate,
  }: {
    deactivate: () => Promise<{ ok?: boolean; error?: string; conflict?: { code: string; count?: number } }>;
    reactivate: () => Promise<{ ok?: boolean; error?: string }>;
  }) {
    const words = useCatalogWords("allergies");
    const flow = useCatalogStatusFlow<{ name: string }>({
      words,
      nameOf: (item) => item.name,
      deactivate,
      reactivate,
    });
    return (
      <div>
        <button onClick={() => flow.ask({ name: "Penicilina" })}>ask</button>
        <button onClick={() => void flow.reactivate({ name: "Penicilina" })}>restore</button>
        {flow.dialogs}
      </div>
    );
  }
  const renderFlow = (deactivate: React.ComponentProps<typeof Harness>["deactivate"], reactivate = vi.fn(async () => ({ ok: true }))) =>
    render(
      <Wrapper>
        <Harness deactivate={deactivate} reactivate={reactivate} />
      </Wrapper>,
    );

  it("confirms, deactivates, toasts and refreshes", async () => {
    const deactivate = vi.fn(async () => ({ ok: true }));
    renderFlow(deactivate);
    const user = userEvent.setup();
    await user.click(screen.getByText("ask"));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("¿Desactivar Penicilina?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Desactivar" }));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Penicilina desactivada"));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("opens the blocked dialog with the count of a 409 instead of a toast", async () => {
    renderFlow(vi.fn(async () => ({ error: "x", conflict: { code: "ADMIN_ALLERGY_IN_USE", count: 12 } })));
    const user = userEvent.setup();
    await user.click(screen.getByText("ask"));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desactivar" }));
    const blocked = await screen.findByText("No se puede desactivar Penicilina");
    expect(blocked).toBeInTheDocument();
    expect(screen.getByText(/12 miembros la tienen registrada/)).toBeInTheDocument();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("toasts the API error when it is not an in-use guard", async () => {
    renderFlow(vi.fn(async () => ({ error: "Sin permiso" })));
    const user = userEvent.setup();
    await user.click(screen.getByText("ask"));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desactivar" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Sin permiso"));
  });

  it("reactivates with a toast and a refresh", async () => {
    const reactivate = vi.fn(async () => ({ ok: true }));
    renderFlow(vi.fn(async () => ({ ok: true })), reactivate);
    await userEvent.setup().click(screen.getByText("restore"));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Penicilina reactivada"));
    expect(mocks.refresh).toHaveBeenCalled();
  });
});
