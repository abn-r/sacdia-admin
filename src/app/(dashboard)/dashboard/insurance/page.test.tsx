import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../../../messages/es.json";
import { ApiError } from "@/lib/api/client";

vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn().mockResolvedValue({}) }));

const canView = vi.fn();
vi.mock("@/lib/auth/screen-catalog", () => ({
  canViewScreen: (...a: unknown[]) => canView(...a),
  canCapability: () => false,
}));

vi.mock("next-intl/server", async () => {
  const { createTranslator: make } = await import("next-intl");
  const all = (await import("../../../../../messages/es.json")).default;
  return {
    getTranslations: async (namespace: string) =>
      make({ locale: "es", messages: all, namespace: namespace as never }),
  };
});

const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirect(url),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/insurance",
  useSearchParams: () => new URLSearchParams(),
}));

const getCoverage = vi.fn();
const getOverview = vi.fn();
vi.mock("@/lib/api/insurance-coverage", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/insurance-coverage")>();
  return {
    ...original,
    getInsuranceCoverage: (...a: unknown[]) => getCoverage(...a),
    getClubInsuranceOverview: (...a: unknown[]) => getOverview(...a),
  };
});

vi.mock("@/components/insurance/coverage-view", () => ({
  CoverageView: () => <p>coverage-view</p>,
  PAYMENT_ORDERS_HREF: "/dashboard/payment-orders",
}));
vi.mock("@/components/insurance/club-coverage-view", () => ({
  ClubCoverageView: (props: { viewer: unknown }) => <p>club-view {props.viewer ? "with-viewer" : "no-viewer"}</p>,
}));

import InsuranceCoveragePage from "./page";
import ClubInsuranceCoveragePage from "./clubs/[clubId]/page";


async function show(element: Promise<React.ReactNode>) {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      {await element}
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  canView.mockReset().mockReturnValue(true);
  getCoverage.mockReset();
  getOverview.mockReset();
  redirect.mockClear();
});

afterEach(cleanup);

describe("InsuranceCoveragePage", () => {
  const open = (search: Record<string, string> = {}) =>
    InsuranceCoveragePage({ searchParams: Promise.resolve(search) });

  it("restricts access without the screen", async () => {
    canView.mockReturnValue(false);
    await show(open());
    expect(screen.getByText("Acceso restringido")).toBeTruthy();
    expect(getCoverage).not.toHaveBeenCalled();
  });

  it("restricts access when the API says the actor has no territory", async () => {
    getCoverage.mockRejectedValue(
      new ApiError("Forbidden", 403, { code: "INSURANCE_COVERAGE_SCOPE_FORBIDDEN" }),
    );
    await show(open());
    expect(screen.getByText("Acceso restringido")).toBeTruthy();
    expect(screen.getByText(/Tu rol no tiene un territorio/)).toBeTruthy();
  });

  it("shows an error with retry when the load fails", async () => {
    getCoverage.mockRejectedValue(new ApiError("Boom", 500, {}));
    await show(open());
    expect(screen.getByText("No se pudo cargar la cobertura de los clubes")).toBeTruthy();
  });

  it("sends the old ?club= links to the club page", async () => {
    await expect(open({ club: "12", section: "3" })).rejects.toThrow(
      "redirect:/dashboard/insurance/clubs/12",
    );
  });

  it("renders the coverage view", async () => {
    getCoverage.mockResolvedValue({});
    await show(open());
    expect(screen.getByText("coverage-view")).toBeTruthy();
  });
});

describe("ClubInsuranceCoveragePage", () => {
  const open = (clubId: string) =>
    ClubInsuranceCoveragePage({
      params: Promise.resolve({ clubId }),
      searchParams: Promise.resolve({}),
    });

  it("says the club is outside the territory on 403", async () => {
    getOverview.mockRejectedValue(new ApiError("Forbidden", 403, {}));
    await show(open("10"));
    expect(screen.getByText("Ese club no está en tu territorio.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ver mis clubes" }).getAttribute("href")).toBe("/dashboard/insurance");
  });

  it("says the club does not exist on 404 or a bad id", async () => {
    getOverview.mockRejectedValue(new ApiError("Not found", 404, {}));
    await show(open("10"));
    expect(screen.getByText("Ese club no existe.")).toBeTruthy();
    cleanup();
    await show(open("abc"));
    expect(screen.getByText("Ese club no existe.")).toBeTruthy();
  });

  it("asks for the viewer only when a section has no price", async () => {
    const base = {
      club: { club_id: 10, name: "Orión", church_name: null, local_field: { local_field_id: 1, name: "Campo Norte" } },
      year: { ecclesiastical_year_id: 7, label: "2026-2027", start_date: "2026-08-01", end_date: "2027-07-31" },
      free_coverages: [],
      reassignments: [],
    };
    getOverview.mockResolvedValue({ ...base, sections: [{ cycle: {} }] });
    await show(open("10"));
    expect(getCoverage).not.toHaveBeenCalled();
    expect(screen.getByText("club-view no-viewer")).toBeTruthy();
    cleanup();

    getOverview.mockResolvedValue({ ...base, sections: [{ cycle: null }] });
    getCoverage.mockResolvedValue({ viewer: { can_configure: true } });
    await show(open("10"));
    expect(getCoverage).toHaveBeenCalledWith(1);
    expect(screen.getByText("club-view with-viewer")).toBeTruthy();
  });
});
