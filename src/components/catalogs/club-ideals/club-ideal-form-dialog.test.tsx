import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/es.json";
import type { AdminClubIdealRow } from "@/lib/catalogs/club-ideals/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/catalogs/club-ideals/actions", () => ({
  createClubIdealAction: vi.fn(),
  updateClubIdealAction: vi.fn(),
}));
vi.mock("@/lib/catalogs/club-types/actions", () => ({
  createClubTypeAction: vi.fn(),
  updateClubTypeAction: vi.fn(),
}));

import { ClubIdealFormDialog } from "@/components/catalogs/club-ideals/club-ideal-form-dialog";
import { ClubTypeFormDialog } from "@/components/catalogs/club-types/club-type-form-dialog";

afterEach(() => cleanup());

const ideal: AdminClubIdealRow = {
  club_ideal_id: 4,
  name: "Servicio",
  ideal: "Servimos",
  ideal_order: 1,
  club_type_id: 1,
  club_type_name: "Aventureros",
  active: true,
  created_at: null,
  modified_at: null,
  translations: [{ locale: "en", name: "Service", ideal: "We serve" }],
};

describe("ClubIdealFormDialog", () => {
  it("offers name and ideal per language, loaded from the row, and no Activo control", () => {
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <ClubIdealFormDialog open onOpenChange={vi.fn()} mode="edit" clubIdeal={ideal} clubTypes={[]} />
      </NextIntlClientProvider>,
    );
    expect(document.querySelector("[data-translations-grid]")).not.toBeNull();
    expect(screen.getByLabelText("Nombre en English")).toHaveValue("Service");
    expect(screen.getByLabelText("Ideal en English")).toHaveValue("We serve");
    expect(screen.getByLabelText("Nombre en Français")).toHaveValue("");
    expect(document.querySelector('input[name="translation_en_ideal"]')).toHaveValue("We serve");
    expect(document.querySelector('input[name="translations_loaded"]')).toHaveValue("1");
    expect(document.querySelector('[name="active"]')).toBeNull();
  });
});

describe("ClubTypeFormDialog", () => {
  it("offers the name per language and no Activo control; create does not flag translations as loaded", () => {
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <ClubTypeFormDialog open onOpenChange={vi.fn()} mode="create" />
      </NextIntlClientProvider>,
    );
    expect(screen.getByLabelText("Nombre en English")).toBeInTheDocument();
    expect(document.querySelector('input[name="translations_loaded"]')).toBeNull();
    expect(document.querySelector('[name="active"]')).toBeNull();
  });
});
