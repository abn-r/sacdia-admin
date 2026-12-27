import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { RolesWorkspace } from "@/components/rbac/roles-workspace";
import { mockTabRowLayout } from "@/hooks/testing/mock-tab-row-layout";
import { clearRoleDrafts } from "@/lib/rbac/role-drafts";
import type { Permission, Role } from "@/lib/rbac/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
  setPermissions: vi.fn(),
  holders: vi.fn(),
  history: vi.fn(),
  deactivate: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: mocks.refresh }),
  usePathname: () => "/dashboard/configuration/roles",
}));
vi.mock("@/lib/rbac/actions", () => ({
  setRolePermissionsAction: (...args: unknown[]) => mocks.setPermissions(...args),
  getRoleHoldersAction: (...args: unknown[]) => mocks.holders(...args),
  getRoleHistoryAction: (...args: unknown[]) => mocks.history(...args),
  deactivateRoleAction: (...args: unknown[]) => mocks.deactivate(...args),
}));

function perm(name: string): Permission {
  return {
    permission_id: `p-${name}`,
    permission_name: name,
    description: null,
    active: true,
    created_at: "",
    modified_at: "",
  };
}
const PERMS = ["clubs:read", "clubs:create", "clubs:delete", "health:read", "roles:read", "units:read"].map(perm);

import { notifyRoleCreated } from "@/lib/rbac/events";

function role(
  id: string,
  name: string,
  category: "GLOBAL" | "CLUB",
  held: string[],
  extra: Partial<Role> = {},
): Role {
  return {
    role_id: id,
    role_name: name,
    role_category: category,
    description: null,
    active: true,
    role_permissions: held.map((key) => ({
      role_permission_id: `rp-${id}-${key}`,
      role_id: id,
      permission_id: `p-${key}`,
      active: true,
      permissions: { permission_id: `p-${key}`, permission_name: key, description: null },
    })),
    permissions_count: held.length,
    users_count: 0,
    ...extra,
  };
}

const ROLES: Role[] = [
  role("r-super", "super-admin", "GLOBAL", ["clubs:read", "clubs:create", "clubs:delete", "health:read", "roles:read", "units:read"], {
    users_count: 2,
  }),
  role("r-admin", "admin", "GLOBAL", ["roles:read", "clubs:read"], { users_count: 1 }),
  role("r-director", "director", "CLUB", ["clubs:read", "clubs:create"], {
    users_count: 13,
    last_change: { at: "2026-11-20T16:30:00Z", actor_name: "Lucía Paredes" },
  }),
  role("r-treasurer", "treasurer", "CLUB", ["clubs:read", "units:read"], { users_count: 3 }),
  role("r-counselor", "counselor", "CLUB", [], { users_count: 0 }),
];

function renderWs(props: Partial<React.ComponentProps<typeof RolesWorkspace>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <RolesWorkspace
        roles={ROLES}
        permissions={PERMS}
        canWrite
        canAudit
        initialRoleId="r-director"
        initialPane="perms"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

const list = () => within(screen.getByRole("navigation", { name: "Roles" }));

describe("RolesWorkspace", () => {
  beforeEach(() => {
    clearRoleDrafts();
    mocks.setPermissions.mockResolvedValue({ ok: true });
    mocks.holders.mockResolvedValue({ ok: true, data: { items: [], total: 0, page: 1, limit: 20 } });
    mocks.history.mockResolvedValue({ ok: true, data: { items: [], total: 0, page: 1, limit: 20 } });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("opens the role that was just created in the modal", async () => {
    renderWs();
    act(() => notifyRoleCreated("r-counselor"));
    expect(await list().findByRole("button", { current: true })).toHaveTextContent(/consejer/i);
  });

  it("groups roles as global and club positions with people counts", () => {
    renderWs();
    expect(list().getByText("Roles globales")).toBeInTheDocument();
    expect(list().getByText("Cargos de club")).toBeInTheDocument();
    const global = within(list().getByRole("list", { name: "Roles globales" }));
    expect(global.getAllByRole("button").map((b) => b.textContent)).toEqual([
      expect.stringContaining("Super administrador"),
      expect.stringContaining("Administrador"),
    ]);
    expect(list().getByRole("button", { name: /Director.*13 personas/ })).toHaveAttribute("aria-current", "true");
    expect(list().getByRole("button", { name: /Consejero.*0 personas/ })).toBeInTheDocument();
  });

  it("shows the header of the chosen role", () => {
    renderWs();
    expect(screen.getByRole("heading", { name: "Director" })).toBeInTheDocument();
    expect(screen.getByText("Cargo de club")).toBeInTheDocument();
    expect(screen.getByText(/2 de 6 permisos/)).toBeInTheDocument();
    expect(screen.getByText(/13 personas en la app/)).toBeInTheDocument();
    expect(screen.getByText(/por Lucía Paredes/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar permisos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desactivar…" })).toBeInTheDocument();
  });

  it("protects super-admin: no edit and no deactivate", () => {
    renderWs({ initialRoleId: "r-super" });
    expect(screen.getByText("Protegido")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar permisos" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Desactivar…" })).toBeNull();
    expect(screen.queryByText(/Le faltan/)).toBeNull();
  });

  it("hides write actions for viewers without rbac.manage", () => {
    renderWs({ canWrite: false });
    expect(screen.queryByRole("button", { name: "Editar permisos" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Desactivar…" })).toBeNull();
  });

  it("shows only held permissions grouped by area in view mode", () => {
    renderWs();
    const clubs = within(screen.getByRole("region", { name: "Clubes y secciones" }));
    expect(clubs.getByText("Ver")).toBeInTheDocument();
    expect(clubs.getByText("Crear")).toBeInTheDocument();
    expect(clubs.queryByText("Borrar")).toBeNull();
    expect(screen.queryByRole("region", { name: "Administración del sistema" })).toBeNull();
  });

  it("edits, reviews gains, losses, people and risks, then saves with the full set", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.click(screen.getByRole("button", { name: "Editar permisos" }));
    await user.click(screen.getByRole("checkbox", { name: "Clubes · Crear" }));
    await user.click(screen.getByRole("checkbox", { name: "Salud · Ver" }));

    const bar = within(screen.getByRole("region", { name: "Cambios sin guardar" }));
    expect(bar.getByText("2 cambios en Director")).toBeInTheDocument();
    expect(bar.getByText(/gana 1, pierde 1/)).toBeInTheDocument();
    expect(bar.getByText(/13 personas/)).toBeInTheDocument();
    expect(list().getByText("2 cambios sin guardar")).toBeInTheDocument();

    await user.click(bar.getByRole("button", { name: "Revisar y guardar" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/Director pasa de 2 a 2 permisos/)).toBeInTheDocument();
    expect(dialog.getByText(/13 personas/)).toBeInTheDocument();
    expect(dialog.getByText("Gana 1")).toBeInTheDocument();
    expect(dialog.getByText("Pierde 1")).toBeInTheDocument();
    expect(dialog.getByText(/datos sensibles: salud · ver/)).toBeInTheDocument();

    await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(mocks.setPermissions).toHaveBeenCalledTimes(1));
    const [roleId, ids] = mocks.setPermissions.mock.calls[0] as [string, string[]];
    expect(roleId).toBe("r-director");
    expect([...ids].sort()).toEqual(["p-clubs:read", "p-health:read"]);
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    expect(mocks.toast.success).toHaveBeenCalledWith("Permisos de Director guardados.");
  });

  it("warns when a change leaves an area with no access", async () => {
    const user = userEvent.setup();
    renderWs({ initialRoleId: "r-admin" });
    await user.click(screen.getByRole("button", { name: "Editar permisos" }));
    await user.click(screen.getByRole("checkbox", { name: "Roles · Ver" }));
    await user.click(screen.getByRole("button", { name: "Revisar y guardar" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/deja de tener acceso a Administración del sistema/)).toBeInTheDocument();
  });

  it("keeps the dialog open and shows the error when saving fails", async () => {
    const user = userEvent.setup();
    mocks.setPermissions.mockResolvedValue({ error: "No se pudieron sincronizar los permisos" });
    renderWs();
    await user.click(screen.getByRole("button", { name: "Editar permisos" }));
    await user.click(screen.getByRole("checkbox", { name: "Clubes · Crear" }));
    await user.click(screen.getByRole("button", { name: "Revisar y guardar" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron sincronizar los permisos");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("discards the draft", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.click(screen.getByRole("button", { name: "Editar permisos" }));
    await user.click(screen.getByRole("checkbox", { name: "Unidades · Ver" }));
    await user.click(screen.getByRole("button", { name: "Descartar" }));
    expect(screen.queryByRole("region", { name: "Cambios sin guardar" })).toBeNull();
    expect(list().queryByText(/sin guardar/)).toBeNull();
    expect(screen.getByRole("button", { name: "Editar permisos" })).toBeInTheDocument();
  });

  it("keeps the draft when switching roles and resumes editing on return", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.click(screen.getByRole("button", { name: "Editar permisos" }));
    await user.click(screen.getByRole("checkbox", { name: "Unidades · Ver" }));
    await user.click(list().getByRole("button", { name: /Tesorero/ }));
    expect(screen.getByRole("heading", { name: "Tesorero" })).toBeInTheDocument();
    expect(list().getByText("1 cambio sin guardar")).toBeInTheDocument();
    await user.click(list().getByRole("button", { name: /Director/ }));
    expect(screen.getByRole("region", { name: "Cambios sin guardar" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Unidades · Ver" })).toBeChecked();
  });

  it("selects every safe permission of an area but leaves delete ones out", async () => {
    const user = userEvent.setup();
    renderWs({ initialRoleId: "r-counselor" });
    await user.click(screen.getByRole("button", { name: "Elegir permisos" }));
    await user.click(screen.getByRole("button", { name: "Marcar ver, crear y editar en Clubes y secciones" }));
    expect(screen.getByRole("checkbox", { name: "Clubes · Ver" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Clubes · Crear" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Clubes · Borrar" })).not.toBeChecked();
  });

  it("compares with another role, filters differences and takes what the other has", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.selectOptions(screen.getByRole("combobox", { name: "Comparar con otro rol" }), "r-treasurer");
    expect(screen.getByText(/Director tiene 2; Tesorero, 2\./)).toBeInTheDocument();
    expect(screen.getByText(/1 solo en Director y 1 solo en Tesorero/)).toBeInTheDocument();
    expect(screen.getByText("En los dos")).toBeInTheDocument();
    const clubs = within(screen.getByRole("region", { name: "Clubes y secciones" }));
    expect(clubs.getAllByText("Ver")).toHaveLength(2);

    await user.click(screen.getByRole("radio", { name: "Solo diferencias" }));
    expect(within(screen.getByRole("region", { name: "Clubes y secciones" })).getAllByText("Ver")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Dar a Director los 1 de Tesorero…" }));
    const bar = within(screen.getByRole("region", { name: "Cambios sin guardar" }));
    expect(bar.getByText("1 cambio en Director")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Unidades · Ver" })).toBeChecked();
  });

  it("copies another role into a draft", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.click(screen.getByRole("button", { name: "Editar permisos" }));
    await user.click(screen.getByRole("button", { name: "Copiar de otro rol…" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.selectOptions(dialog.getByLabelText("Desde"), "r-treasurer");
    expect(dialog.getByText(/Director pasaría de 2 a 2: gana 1, pierde 1/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Cargar como borrador" }));
    expect(screen.getByRole("region", { name: "Cambios sin guardar" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Clubes · Crear" })).not.toBeChecked();
  });

  it("lists the people of the role and pages through them", async () => {
    const user = userEvent.setup();
    const person = (n: number) => ({
      user_id: `u${n}`,
      name: `Persona ${n}`,
      email: "m***@x.com",
      since: "2026-03-02T00:00:00Z",
      assignments: [
        {
          kind: "club",
          club_id: 1,
          club_name: "Club Orión",
          club_type_name: "Conquistadores",
          section_id: 1,
          year_name: "2026-2027",
          status: "active",
        },
      ],
    });
    mocks.holders.mockResolvedValue({
      ok: true,
      data: { items: [person(1), person(2)], total: 45, page: 1, limit: 20 },
    });
    renderWs();
    await user.click(screen.getByRole("tab", { name: /Personas/ }));
    expect(await screen.findByText("Persona 1")).toBeInTheDocument();
    expect(screen.getAllByText("m***@x.com")).toHaveLength(2);
    expect(screen.getAllByText("Club Orión · Conquistadores · 2026-2027")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Ver a Persona 1 en Usuarios" })).toHaveAttribute(
      "href",
      "/dashboard/users/u1",
    );
    expect(mocks.holders).toHaveBeenCalledWith("r-director", { q: "", page: 1, limit: 20 });
    expect(screen.getByText(/Página 1 de 3 · 45 personas/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(mocks.holders).toHaveBeenLastCalledWith("r-director", { q: "", page: 2, limit: 20 }));
  });

  it("shows the empty state of the people pane and an error with retry", async () => {
    const user = userEvent.setup();
    mocks.holders.mockResolvedValueOnce({ ok: false, error: "Falló" });
    renderWs();
    await user.click(screen.getByRole("tab", { name: /Personas/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Falló");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Nadie tiene este rol")).toBeInTheDocument();
  });

  it("renders the change history with expandable detail and the audit link", async () => {
    const user = userEvent.setup();
    mocks.history.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            audit_log_id: "a1",
            at: "2026-11-20T16:30:00Z",
            actor: { user_id: "u9", name: "Lucía Paredes" },
            action: "UPDATED",
            entity_type: "role_permissions",
            added: [{ permission_id: "p1", permission_name: "clubs:create" }],
            removed: [{ permission_id: "p2", permission_name: "units:read" }],
            description: null,
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
    });
    renderWs();
    await user.click(screen.getByRole("tab", { name: /Cambios/ }));
    expect(await screen.findByText("Lucía Paredes")).toBeInTheDocument();
    expect(screen.getByText(/gana 1, pierde 1/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver en Auditoría" })).toHaveAttribute(
      "href",
      "/dashboard/configuration/audit?category=permissions&entity_id=r-director",
    );
    expect(screen.queryByText("Clubes · Crear")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByText("Clubes · Crear")).toBeInTheDocument();
    expect(screen.getByText("Unidades · Ver")).toBeInTheDocument();
  });

  it("hides the audit link when the viewer cannot see Auditoría", async () => {
    const user = userEvent.setup();
    mocks.history.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            audit_log_id: "a1",
            at: "2026-11-20T16:30:00Z",
            actor: null,
            action: "CREATED",
            entity_type: "roles",
            added: [],
            removed: [],
            description: null,
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
    });
    renderWs({ canAudit: false });
    await user.click(screen.getByRole("tab", { name: /Cambios/ }));
    expect(await screen.findByText(/creó el rol/)).toBeInTheDocument();
    expect(screen.getByText("Sistema")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver en Auditoría" })).toBeNull();
  });

  it("blocks deactivating a role that people hold", async () => {
    const user = userEvent.setup();
    renderWs({ initialRoleId: "r-treasurer" });
    await user.click(screen.getByRole("button", { name: "Desactivar…" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByText("No se puede desactivar Tesorero")).toBeInTheDocument();
    expect(dialog.getByText(/3 personas tienen este rol/)).toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Desactivar" })).toBeNull();
    expect(mocks.deactivate).not.toHaveBeenCalled();
  });

  it("deactivates an empty role after confirmation", async () => {
    const user = userEvent.setup();
    mocks.deactivate.mockResolvedValue({});
    renderWs({ initialRoleId: "r-counselor" });
    await user.click(screen.getByRole("button", { name: "Desactivar…" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    await user.click(dialog.getByRole("button", { name: "Desactivar" }));
    await waitFor(() => expect(mocks.deactivate).toHaveBeenCalledWith("r-counselor"));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
  });

  it("shows the count of a 409 and does not deactivate", async () => {
    const user = userEvent.setup();
    mocks.deactivate.mockResolvedValue({ blocked: { usersCount: 5 } });
    renderWs({ initialRoleId: "r-counselor" });
    await user.click(screen.getByRole("button", { name: "Desactivar…" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desactivar" }));
    expect(await screen.findByText(/5 personas tienen este rol/)).toBeInTheDocument();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("shows the empty state when there are no roles", () => {
    renderWs({ roles: [] });
    expect(screen.getByText("Sin roles")).toBeInTheDocument();
  });

  it("filters the list by search and family", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.type(list().getByRole("searchbox", { name: "Buscar rol" }), "teso");
    expect(list().getByRole("button", { name: /Tesorero/ })).toBeInTheDocument();
    expect(list().queryByRole("button", { name: /Director/ })).toBeNull();
    await user.clear(list().getByRole("searchbox", { name: "Buscar rol" }));
    await user.click(list().getByRole("radio", { name: /Globales/ }));
    expect(list().queryByRole("button", { name: /Tesorero/ })).toBeNull();
    expect(list().getByRole("button", { name: /Administrador/ })).toBeInTheDocument();
  });
});

// Three 120px pane tabs 4px apart in a 200px row: 368px of tabs.
describe("RolesWorkspace pane tabs on a narrow screen", () => {
  let restore: () => void;
  beforeEach(() => {
    clearRoleDrafts();
    mocks.holders.mockResolvedValue({ ok: true, data: { items: [], total: 0, page: 1, limit: 20 } });
    mocks.history.mockResolvedValue({ ok: true, data: { items: [], total: 0, page: 1, limit: 20 } });
    restore = mockTabRowLayout({ listWidth: 200, tabWidth: 120, gap: 4 });
  });
  afterEach(() => {
    cleanup();
    restore();
    vi.clearAllMocks();
  });

  it("scrolls inside its row instead of squeezing the tabs, fading the clipped end", () => {
    renderWs();
    const tabs = screen.getByRole("tablist");
    expect(tabs).toHaveClass("overflow-x-auto");
    for (const tab of within(tabs).getAllByRole("tab")) expect(tab).toHaveClass("shrink-0", "whitespace-nowrap");
    expect(tabs).toHaveAttribute("data-overflow-end");
    expect(tabs.style.maskImage).toContain("linear-gradient");
    expect(tabs.scrollLeft).toBe(0);
  });

  it("opens with the active pane in view", () => {
    renderWs({ initialPane: "history" });
    // "Cambios" spans 248–368px; it must end 24px before the 200px edge.
    expect(screen.getByRole("tablist").scrollLeft).toBe(368 + 24 - 200);
  });

  it("brings the chosen pane into view", async () => {
    const user = userEvent.setup();
    renderWs();
    await user.click(screen.getByRole("tab", { name: /Cambios/ }));
    expect(screen.getByRole("tablist").scrollLeft).toBe(368 + 24 - 200);
    await user.click(screen.getByRole("tab", { name: /Permisos/ }));
    expect(screen.getByRole("tablist").scrollLeft).toBe(0);
  });
});
