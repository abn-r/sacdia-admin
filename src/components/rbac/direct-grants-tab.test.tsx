import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { DirectGrantsTab } from "@/components/rbac/direct-grants-tab";
import type { Permission } from "@/lib/rbac/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  grant: vi.fn(),
  revoke: vi.fn(),
  users: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/lib/rbac/actions", () => ({
  listDirectGrantsAction: (...a: unknown[]) => mocks.list(...a),
  grantUserPermissionAction: (...a: unknown[]) => mocks.grant(...a),
  revokeUserPermissionAction: (...a: unknown[]) => mocks.revoke(...a),
}));
vi.mock("@/lib/api/admin-users", () => ({ listAdminUsers: (...a: unknown[]) => mocks.users(...a) }));

const PERMS: Permission[] = ["clubs:read", "section_rankings:read_union"].map((name) => ({
  permission_id: `p-${name}`,
  permission_name: name,
  description: null,
  active: true,
  created_at: "",
  modified_at: "",
}));

const GRANT = {
  user_permission_id: "g1",
  user_id: "u1",
  user_name: "Joel Ibarra",
  email: "j***@x.com",
  permission_id: "p-section_rankings:read_union",
  permission_name: "section_rankings:read_union",
  since: "2026-12-02T10:00:00Z",
};

function renderTab() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <DirectGrantsTab permissions={PERMS} />
    </NextIntlClientProvider>,
  );
}

describe("DirectGrantsTab", () => {
  beforeEach(() => {
    mocks.list.mockResolvedValue({ ok: true, data: { items: [GRANT], total: 1, page: 1, limit: 20 } });
    mocks.grant.mockResolvedValue({ ok: true });
    mocks.revoke.mockResolvedValue({ ok: true });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("lists the grants with the person, the permission in words and its key", async () => {
    renderTab();
    expect(await screen.findByText("Joel Ibarra")).toBeInTheDocument();
    expect(screen.getByText("j***@x.com")).toBeInTheDocument();
    expect(screen.getByText("Progreso de secciones · Ver de la unión")).toBeInTheDocument();
    expect(screen.getByText("section_rankings:read_union")).toBeInTheDocument();
    expect(screen.getByText("Progreso anual y reconocimientos")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith({ q: "", page: 1, limit: 20 });
  });

  it("shows the empty state with a grant button", async () => {
    mocks.list.mockResolvedValue({ ok: true, data: { items: [], total: 0, page: 1, limit: 20 } });
    renderTab();
    expect(await screen.findByText("Nadie tiene permisos sueltos")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dar un permiso…" })).toBeInTheDocument();
  });

  it("shows an error with retry", async () => {
    const user = userEvent.setup();
    mocks.list.mockResolvedValueOnce({ ok: false, error: "No se pudo" });
    renderTab();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Joel Ibarra")).toBeInTheDocument();
  });

  it("removes a grant after confirming", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(await screen.findByRole("button", { name: "Quitar…" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByText("Quitar el permiso a Joel Ibarra")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(mocks.revoke).toHaveBeenCalledWith("u1", "p-section_rankings:read_union"));
    expect(mocks.toast.success).toHaveBeenCalledWith("Permiso quitado.");
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
  });

  it("gives a permission to a person found by search", async () => {
    const user = userEvent.setup();
    mocks.users.mockResolvedValue({
      items: [{ user_id: "u7", name: "Lucía", paternal_last_name: "Ortega", email: "lucia@x.com", active: true }],
      endpointAvailable: true,
    });
    renderTab();
    await user.click(await screen.findByRole("button", { name: "Dar un permiso…" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.type(dialog.getByLabelText("Persona"), "lucia");
    await user.click(dialog.getByRole("button", { name: "Buscar" }));
    await user.click(await dialog.findByRole("button", { name: /Lucía/ }));
    await user.selectOptions(dialog.getByLabelText("Permiso"), "p-clubs:read");
    await user.click(dialog.getByRole("button", { name: "Dar permiso" }));
    await waitFor(() => expect(mocks.grant).toHaveBeenCalledWith("u7", "p-clubs:read"));
    expect(mocks.toast.success).toHaveBeenCalledWith("Permiso dado.");
  });

  it("asks for a person and a permission before granting", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(await screen.findByRole("button", { name: "Dar un permiso…" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Dar permiso" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Elige a una persona.");
    expect(mocks.grant).not.toHaveBeenCalled();
  });
});
