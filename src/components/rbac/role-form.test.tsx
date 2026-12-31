import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { Role } from "@/lib/rbac/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mockCreateRoleAction = vi.fn();
const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast: mockToast }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/configuration/roles/new",
}));

vi.mock("@/lib/rbac/actions", () => ({
  createRoleAction: (...args: unknown[]) => mockCreateRoleAction(...args),
}));

import { CreateRoleForm } from "./role-form";

function role(id: string, name: string, keys: string[]): Role {
  return {
    role_id: id,
    role_name: name,
    role_category: "CLUB",
    description: null,
    active: true,
    permissions_count: keys.length,
    role_permissions: keys.map((key) => ({
      role_permission_id: `rp-${key}`,
      role_id: id,
      permission_id: `p-${key}`,
      active: true,
      permissions: { permission_id: `p-${key}`, permission_name: key, description: null },
    })),
  };
}

function setup() {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CreateRoleForm
        roles={[role("r1", "treasurer", ["clubs:read", "units:read"]), role("r0", "super-admin", ["clubs:read"])]}
      />
    </NextIntlClientProvider>,
  );
  const nameInput = screen.getByLabelText(/Nombre del rol/);
  const descInput = document.getElementById("description") as HTMLTextAreaElement;
  fireEvent.change(descInput, { target: { value: "Rol encargado de la tesorería" } });
  return { nameInput };
}

describe("CreateRoleForm", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("states the real rule in the hint (no digits) and that the name never changes", () => {
    setup();
    expect(screen.getByText(/No se permiten números/)).toBeInTheDocument();
    expect(screen.getAllByText(/inmutable/).length).toBeGreaterThan(0);
  });

  it("blocks the submit with an inline error when the name has digits", () => {
    const { nameInput } = setup();
    fireEvent.change(nameInput, { target: { value: "rol-2" } });
    fireEvent.click(screen.getByRole("button", { name: /Crear rol/ }));

    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(/solo letras minúsculas y guiones/);
    expect(mockCreateRoleAction).not.toHaveBeenCalled();
  });

  it("offers active roles to copy from, without the protected one", () => {
    setup();
    const select = screen.getByLabelText("Copiar permisos de…");
    const options = Array.from(select.querySelectorAll("option")).map((o) => o.textContent);
    expect(options).toEqual(["Ninguno: los elijo después", "Tesorero · 2 permisos"]);
  });

  it("sends the permissions of the role it copies from", async () => {
    const { nameInput } = setup();
    fireEvent.change(nameInput, { target: { value: "tesorero-club" } });
    fireEvent.change(screen.getByLabelText("Copiar permisos de…"), { target: { value: "r1" } });
    mockCreateRoleAction.mockResolvedValue({ ok: true });
    fireEvent.click(screen.getByRole("button", { name: /Crear rol/ }));

    await waitFor(() => expect(mockCreateRoleAction).toHaveBeenCalled());
    const formData = mockCreateRoleAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("permission_ids")).toBe("p-clubs:read,p-units:read");
    expect(formData.get("role_category")).toBe("GLOBAL");
  });

  it("maps a backend role_name error to the field", async () => {
    const { nameInput } = setup();
    fireEvent.change(nameInput, { target: { value: "tesorero-club" } });
    mockCreateRoleAction.mockResolvedValue({
      error: "El nombre debe tener entre 3 y 64 caracteres: solo letras minúsculas y guiones medios",
      field: "role_name",
    });
    fireEvent.click(screen.getByRole("button", { name: /Crear rol/ }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Nombre del rol/)).toHaveAttribute("aria-invalid", "true");
    });
  });

  it("confirms the creation with a success toast", async () => {
    const { nameInput } = setup();
    fireEvent.change(nameInput, { target: { value: "tesorero-club" } });
    mockCreateRoleAction.mockResolvedValue({ ok: true });
    fireEvent.click(screen.getByRole("button", { name: /Crear rol/ }));

    await waitFor(() => {
      expect(mockToast.success).toHaveBeenCalledWith('Rol "tesorero-club" creado.');
    });
  });
});
