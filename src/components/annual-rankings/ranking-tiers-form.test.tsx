import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { RankingTier } from "@/lib/api/annual-rankings";

const mockUpdate = vi.fn();
vi.mock("@/lib/api/annual-rankings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/annual-rankings")>()),
  updateRankingTier: (...args: unknown[]) => mockUpdate(...args),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams("tab=config&union_id=9&club_type_id=2&year_id=2026"),
}));

import { RankingTiersForm } from "./ranking-tiers-form";

const tier = (n: number, name: string, band: number): RankingTier => ({
  ranking_tier_id: `a0000000-0000-4000-8000-00000000000${n}`,
  name,
  slug: name.toLowerCase(),
  band_percentage: band,
  color: null,
  icon: null,
  sort_order: n,
  active: true,
});

function renderForm() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <RankingTiersForm tiers={[tier(1, "Diamante", 5), tier(2, "Oro", 10), tier(3, "Plata", 15)]} />
    </NextIntlClientProvider>,
  );
}

describe("RankingTiersForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockResolvedValue(tier(1, "Diamante", 5));
  });
  afterEach(cleanup);

  it("shows each recognition as «desde %» of the maximum", () => {
    renderForm();
    expect(screen.getByRole("spinbutton", { name: "Diamante desde (% del máximo)" })).toHaveValue(95);
    expect(screen.getByRole("spinbutton", { name: "Oro desde (% del máximo)" })).toHaveValue(85);
    expect(screen.getByRole("spinbutton", { name: "Plata desde (% del máximo)" })).toHaveValue(70);
  });

  it("sends only the bands that change", async () => {
    renderForm();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Oro desde (% del máximo)" }), {
      target: { value: "80" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar reconocimientos" }));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(2));
    expect(mockUpdate.mock.calls.map((call) => (call[1] as { band_percentage: number }).band_percentage)).toEqual([
      15, 10,
    ]);
  });

  it("refuses thresholds that are not descending", async () => {
    renderForm();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Plata desde (% del máximo)" }), {
      target: { value: "90" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar reconocimientos" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Cada reconocimiento debe empezar por debajo del anterior.");
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
