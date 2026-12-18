import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { PermissionCatalogTab } from "@/components/rbac/permission-catalog-tab";
import type { Permission, Role } from "@/lib/rbac/types";

const perm = (name: string): Permission => ({
  permission_id: `p-${name}`,
  permission_name: name,
  description: null,
  active: true,
  created_at: "",
  modified_at: "",
});
const role = (id: string, name: string, keys: string[]): Role => ({
  role_id: id,
  role_name: name,
  role_category: "GLOBAL",
  description: null,
  active: true,
  role_permissions: keys.map((key) => ({
    role_permission_id: `rp-${id}-${key}`,
    role_id: id,
    permission_id: `p-${key}`,
    active: true,
    permissions: { permission_id: `p-${key}`, permission_name: key, description: null },
  })),
});

const PERMS = ["clubs:read", "clubs:delete", "health:read", "audit:read"].map(perm);
const ROLES = [role("1", "admin", ["clubs:read", "health:read"]), role("2", "pastor", ["clubs:read"])];

function renderTab() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <PermissionCatalogTab permissions={PERMS} roles={ROLES} />
    </NextIntlClientProvider>,
  );
}

describe("PermissionCatalogTab", () => {
  afterEach(cleanup);

  it("is read only: no create, edit or deactivate controls", () => {
    renderTab();
    expect(screen.queryByRole("button", { name: /nuevo|crear permiso|editar|desactivar/i })).toBeNull();
    expect(screen.getByText(/el catálogo es de consulta/)).toBeInTheDocument();
  });

  it("names permissions in words with the key underneath and tags", () => {
    renderTab();
    const row = screen.getByText("Clubes · Ver").closest("tr")!;
    expect(within(row).getByText("clubs:read")).toBeInTheDocument();
    expect(within(row).getByText("2")).toBeInTheDocument();
    expect(within(row).getByText("Administrador, Pastor")).toBeInTheDocument();
    expect(within(screen.getByText("Clubes · Borrar").closest("tr")!).getByText("Borra")).toBeInTheDocument();
    expect(within(screen.getByText("Salud · Ver").closest("tr")!).getByText("Dato sensible")).toBeInTheDocument();
    expect(within(screen.getByText("Auditoría · Ver").closest("tr")!).getByText("Ningún rol")).toBeInTheDocument();
  });

  it("groups by area and filters by search", async () => {
    const user = userEvent.setup();
    renderTab();
    expect(screen.getAllByText("Clubes y secciones")).toHaveLength(2);
    expect(screen.getAllByText("Administración del sistema")).toHaveLength(2);
    await user.type(screen.getByRole("searchbox", { name: "Buscar permiso o clave" }), "health");
    expect(screen.getByText("Salud · Ver")).toBeInTheDocument();
    expect(screen.queryByText("Clubes · Ver")).toBeNull();
    expect(screen.getByText("1 permiso")).toBeInTheDocument();
  });
});
