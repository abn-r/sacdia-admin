import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/es.json";
import type { AdminHonorCategoryRow } from "@/lib/catalogs/honor-categories/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
}));

// The real server action runs: these tests check what a save sends to the API.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canCapability: vi.fn(() => true) }));
vi.mock("@/lib/catalogs/action-messages", () => ({
  catalogActionText: vi.fn(async (_entity: string, key: string) => key),
  catalogValidationText: vi.fn(async (key: string) => key),
}));
vi.mock("@/lib/api/admin-honor-categories", () => ({
  createAdminHonorCategory: mocks.createCategory,
  updateAdminHonorCategory: mocks.updateCategory,
  deleteAdminHonorCategory: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { HonorCategoryFormDialog } from "@/components/catalogs/honor-categories/honor-category-form-dialog";

const category: AdminHonorCategoryRow = {
  honor_category_id: 7,
  name: "Naturaleza",
  description: "Estudio de la naturaleza",
  icon: null,
  active: true,
  created_at: null,
  modified_at: null,
  honors_count: 2,
};

const translations = [
  { locale: "en", name: "Nature", description: "Study of nature" },
  { locale: "fr", name: "Nature", description: null },
];

function renderDialog(props: { mode: "create" | "edit"; category?: AdminHonorCategoryRow }) {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <HonorCategoryFormDialog open onOpenChange={vi.fn()} {...props} />
    </NextIntlClientProvider>,
  );
  return userEvent.setup();
}

async function saveEdit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: messages.catalogs.crudPage.saveChanges }));
  await waitFor(() => expect(mocks.updateCategory).toHaveBeenCalled());
  return mocks.updateCategory.mock.calls[0]![1];
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createCategory.mockResolvedValue({});
  mocks.updateCategory.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
});

describe("HonorCategoryFormDialog translations", () => {
  it("loads the saved translations", () => {
    renderDialog({ mode: "edit", category: { ...category, translations } });
    expect(screen.getByLabelText("Nombre en English")).toHaveValue("Nature");
    expect(screen.getByLabelText("Descripción en English")).toHaveValue("Study of nature");
    expect(screen.getByLabelText("Nombre en Français")).toHaveValue("Nature");
  });

  it("keeps the saved translations when a language is typed and erased", async () => {
    const user = renderDialog({ mode: "edit", category: { ...category, translations } });
    const portuguese = screen.getByLabelText(/^Nombre en Portugu/);
    await user.type(portuguese, "N");
    await user.clear(portuguese);

    expect((await saveEdit(user)).translations).toEqual([
      { locale: "en", name: "Nature", description: "Study of nature" },
      { locale: "fr", name: "Nature" },
    ]);
  });

  it("keeps the saved description when only the name of a language changes", async () => {
    const user = renderDialog({ mode: "edit", category: { ...category, translations } });
    const english = screen.getByLabelText("Nombre en English");
    await user.clear(english);
    await user.type(english, "Wildlife");

    expect((await saveEdit(user)).translations).toContainEqual({
      locale: "en",
      name: "Wildlife",
      description: "Study of nature",
    });
  });

  it("sends [] when every saved translation is emptied on purpose", async () => {
    const user = renderDialog({
      mode: "edit",
      category: { ...category, translations: [{ locale: "en", name: "Nature", description: null }] },
    });
    await user.clear(screen.getByLabelText("Nombre en English"));

    expect((await saveEdit(user)).translations).toEqual([]);
  });

  it("never sends [] when the API did not return the translations", async () => {
    const user = renderDialog({ mode: "edit", category });
    const english = screen.getByLabelText("Nombre en English");
    await user.type(english, "N");
    await user.clear(english);

    expect(await saveEdit(user)).not.toHaveProperty("translations");
  });

  it("creates with the typed translations", async () => {
    const user = renderDialog({ mode: "create" });
    await user.type(screen.getByLabelText(/^Nombre(?! en)/), "Naturaleza");
    await user.type(screen.getByLabelText("Nombre en English"), "Nature");
    await user.click(screen.getByRole("button", { name: /^Crear/ }));

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalled());
    expect(mocks.createCategory.mock.calls[0]![0].translations).toEqual([{ locale: "en", name: "Nature" }]);
  });
});
