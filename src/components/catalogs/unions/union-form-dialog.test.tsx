import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/es.json";
import type { AdminUnion } from "@/lib/catalogs/unions/types";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/catalogs/unions/actions", () => ({
  createUnionAction: vi.fn(),
  updateUnionAction: vi.fn(),
}));

import { UnionFormDialog } from "@/components/catalogs/unions/union-form-dialog";

afterEach(() => cleanup());

function makeUnion(id: number, countryId: number, divisionId: number, en: string): AdminUnion {
  return {
    union_id: id,
    name: `Union ${id}`,
    abbreviation: `U${id}`,
    country_id: countryId,
    division_id: divisionId,
    translations: [{ locale: "en", name: en }],
  } as unknown as AdminUnion;
}

const unionA = makeUnion(1, 11, 21, "Alpha");
const unionB = makeUnion(2, 12, 22, "Beta");

function ui(open: boolean, union: AdminUnion) {
  return (
    <NextIntlClientProvider locale="es" messages={messages}>
      <UnionFormDialog
        open={open}
        onOpenChange={vi.fn()}
        mode="edit"
        union={union}
        countries={[]}
        divisions={[]}
      />
    </NextIntlClientProvider>
  );
}

const countryValue = () =>
  (document.querySelector('input[name="country_id"]') as HTMLInputElement).value;

describe("UnionFormDialog reopen", () => {
  it("resets edits on reopen and follows a different record", () => {
    const { rerender } = render(ui(true, unionA));
    expect(countryValue()).toBe("11");
    const name = () => screen.getByLabelText("Nombre en English") as HTMLInputElement;
    expect(name()).toHaveValue("Alpha");

    fireEvent.change(name(), { target: { value: "Edited" } });
    expect(name()).toHaveValue("Edited");

    rerender(ui(false, unionA));
    rerender(ui(true, unionA));
    expect(name()).toHaveValue("Alpha");
    expect(countryValue()).toBe("11");

    rerender(ui(false, unionA));
    rerender(ui(true, unionB));
    expect(name()).toHaveValue("Beta");
    expect(countryValue()).toBe("12");
  });
});
