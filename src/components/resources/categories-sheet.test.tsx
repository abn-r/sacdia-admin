import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "../../../messages/es.json";
import type { ResourceCategory } from "@/lib/api/resources";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const remove = vi.fn();
vi.mock("@/lib/api/resources", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/resources")>()),
  deleteResourceCategory: (id: number) => remove(id),
  updateResourceCategory: vi.fn(),
  createResourceCategory: vi.fn(),
}));

import { CategoriesSheet } from "./categories-sheet";

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const categories: ResourceCategory[] = [
  { resource_category_id: 1, name: "Manuales", description: null, active: true, resource_count: 12 },
  { resource_category_id: 2, name: "Vacía", description: null, active: true, resource_count: 0 },
];

function renderSheet(rights = { create: true, update: true, delete: true }, onFilterBy = vi.fn()) {
  render(
    <NextIntlClientProvider
      locale="es"
      messages={{ ops: { resources: esMessages.ops.resources }, shared: esMessages.shared }}
      timeZone="America/Mexico_City"
    >
      <CategoriesSheet
        open
        onClose={vi.fn()}
        categories={categories}
        failed={false}
        onRetry={vi.fn()}
        rights={rights}
        canUpload={false}
        onChanged={vi.fn()}
        onFilterBy={onFilterBy}
      />
    </NextIntlClientProvider>,
  );
  return { onFilterBy };
}

function openMenu(name: string) {
  const trigger = screen.getByRole("button", { name: `Acciones de ${name}` });
  fireEvent.pointerDown(trigger, { button: 0, pointerType: "mouse", ctrlKey: false });
  fireEvent.keyDown(trigger, { key: "Enter" });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CategoriesSheet", () => {
  it("does not delete a category that still has resources", async () => {
    renderSheet();
    openMenu("Manuales");
    fireEvent.click(await screen.findByRole("menuitem", { name: /Eliminar/ }));
    expect(await screen.findByText("Manuales tiene recursos")).toBeInTheDocument();
    expect(screen.getByText(/mientras tenga 12 recursos publicados/)).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
  });

  it("filters the library by a category's resources", () => {
    const { onFilterBy } = renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "12 recursos" }));
    expect(onFilterBy).toHaveBeenCalledWith(1);
  });

  it("shows the list read-only to roles that only use it", () => {
    renderSheet({ create: false, update: false, delete: false });
    expect(screen.getByText(/las editan super admin y administración\.$/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nueva categoría/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Acciones de Manuales" })).not.toBeInTheDocument();
  });
});
