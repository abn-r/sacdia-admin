import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/annual-folders/rankings",
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("@/lib/api/annual-folders", () => ({ recalculateRankings: vi.fn() }));

import { ProgressFiltersBar } from "./progress-filters-bar";

afterEach(cleanup);

function renderBar(canRecalculate: boolean) {
  return render(
    <NextIntlClientProvider
      locale="es"
      messages={messages}
      // A missing ICU variable must fail the test, not log and render the key.
      onError={(error) => {
        throw error;
      }}
    >
      <ProgressFiltersBar
        clubTypes={[
          { id: 1, name: "Aventureros" },
          { id: 2, name: "Conquistadores" },
          { id: 3, name: "Guías Mayores" },
        ]}
        years={[{ id: 2026, name: "2026", active: true }]}
        clubTypeId={2}
        yearId={2026}
        canRecalculate={canRecalculate}
      />
    </NextIntlClientProvider>,
  );
}

describe("ProgressFiltersBar", () => {
  it("renders the recalculate action with every message variable provided", () => {
    expect(() => renderBar(true)).not.toThrow();
    expect(screen.getByRole("button", { name: /Más acciones/ })).toBeInTheDocument();
  });

  it("shows every club type with its logo and full name", () => {
    renderBar(false);
    const group = screen.getByRole("radiogroup");
    expect(screen.getByRole("radio", { name: "Guías Mayores" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Conquistadores" })).toHaveAttribute("aria-checked", "true");
    expect(group.querySelectorAll("img")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Más acciones/ })).toBeNull();
  });
});
