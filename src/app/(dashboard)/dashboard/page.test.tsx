import { isValidElement, type ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";
import type { OperationsDashboardData } from "@/lib/api/operations-dashboard";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";
import type { AuthUser } from "@/lib/auth/types";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async () => (key: string) => key,
}));

const requireAdminUserMock = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireAdminUser: () => requireAdminUserMock(),
}));

const fetchDashboardMock = vi.fn();
vi.mock("@/lib/api/operations-dashboard", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/operations-dashboard")>();
  return { ...original, fetchOperationsDashboard: (...args: unknown[]) => fetchDashboardMock(...args) };
});

const fetchCountsMock = vi.fn();
vi.mock("@/lib/api/review-queues", () => ({
  fetchReviewQueueCounts: (...args: unknown[]) => fetchCountsMock(...args),
}));

vi.mock("@/lib/annual-rankings/load-progress-page-data", () => ({
  loadProgressCatalogs: async () => ({
    ok: true,
    data: { clubTypes: [], years: [{ ecclesiastical_year_id: 4, name: "2026", active: true }] },
  }),
  resolveYear: (years: { name: string; active: boolean }[]) => years.find((year) => year.active) ?? null,
}));

vi.mock("@/components/dashboard/home-view", () => ({
  HomeView: () => null,
  HomePastorView: () => null,
}));
vi.mock("@/components/dashboard/home-header", () => ({ HomeHeader: () => null }));
vi.mock("@/components/dashboard/home-progress-band-loader", () => ({ HomeProgressBandLoader: () => null }));
vi.mock("@/components/dashboard/operations-dashboard-error", () => ({ OperationsDashboardError: () => null }));

import { HomePastorView, HomeView } from "@/components/dashboard/home-view";
import { OperationsDashboardError } from "@/components/dashboard/operations-dashboard-error";
import DashboardHomePage from "./page";

function buildUser(roles: string[]): AuthUser {
  return buildAuthUser({ roles, permissions: ["dashboard:read"] });
}

const COUNTS = {
  counts: {
    transfers: null,
    role_assignments: null,
    membership: null,
    club_enrollments: 2,
    honors: null,
    evidence: null,
    instructor_proposals: null,
    investitures: 1,
    certificate_imports: null,
    institutional_certificates: null,
    certification_requirements: null,
    certification_final: null,
    service_credentials: 0,
    evidence_folders: null,
  },
  oldest: { club_enrollments: "2026-12-01T10:00:00.000Z", investitures: "2026-12-07T10:00:00.000Z" },
};

const METRICS = {
  administrative_clubs: { total: 1, active: 1, inactive: 0 },
  operations: { operational_clubs: 1, non_operational_clubs: 0, operational_sections: 1, operational_rate_pct: 100 },
  people: { institutionally_active: 30, platform_accounts: { active: 20, inactive: 0 } },
  classes: { total_enrollments: 12, distinct_people: 12, by_class: [] },
  monthly_reports: {
    expected_sections: 2,
    submitted_sections: 1,
    draft_sections: 0,
    generated_sections: 0,
    missing_sections: 1,
    coverage_pct: 50,
  },
  honors: { in_progress: 1, pending_review: 0, approved: 4, attribution: "current_affiliation" as const },
  activities: { registered: 5, joint_registered: 0, distinct_participating_sections: 1 },
  queues: {
    role_assignments_pending: 0,
    transfers_pending: 0,
    class_validations_pending: 0,
    honors_review_pending: 0,
    annual_folders_pending_union: 0,
  },
};

const FIELD_DASHBOARD: OperationsDashboardData = {
  meta: {
    computed_at: "2026-12-09T14:00:00.000Z",
    cached: false,
    cache_ttl_seconds: 300,
    definitions_version: "1",
    scope: { level: "local_field", id: 7, name: "Campo Valle Alto", path: [{ level: "union", id: 3, name: "Unión Cordillera" }] },
    period: {
      ecclesiastical_year: { id: 4, start_date: "2026-01-01", end_date: "2026-12-31", active: true },
      reporting_month: { year: 2026, month: 11 },
    },
  },
  summary: METRICS,
  children: [{ id: 21, name: "Club Orión", level: "club", ...METRICS }],
  data_quality: [],
};

function asElement(value: unknown): ReactElement<Record<string, unknown>> {
  if (!isValidElement(value)) throw new Error("expected an element");
  return value as ReactElement<Record<string, unknown>>;
}

describe("DashboardHomePage", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    requireAdminUserMock.mockReset();
    fetchDashboardMock.mockReset();
    fetchCountsMock.mockReset();
    fetchDashboardMock.mockResolvedValue(FIELD_DASHBOARD);
    fetchCountsMock.mockResolvedValue(COUNTS);
  });

  it("gives a pastor-only user his own Inicio: counts only, no dashboard call, no redirect", async () => {
    requireAdminUserMock.mockResolvedValue(buildUser(["pastor"]));

    const element = asElement(await DashboardHomePage({ searchParams: Promise.resolve({}) }));

    expect(redirectMock).not.toHaveBeenCalled();
    expect(fetchDashboardMock).not.toHaveBeenCalled();
    expect(fetchCountsMock).toHaveBeenCalledWith({ includeOldest: true });
    expect(element.type).toBe(HomePastorView);
    expect(element.props.header).toEqual({ yearLabel: "2026" });
    const queues = element.props.queues as { ok: boolean };
    expect(queues.ok).toBe(true);
  });

  it("reads the dashboard and the counts with their ages for a field director", async () => {
    requireAdminUserMock.mockResolvedValue(buildUser(["director-lf"]));

    const element = asElement(await DashboardHomePage({ searchParams: Promise.resolve({}) }));

    expect(redirectMock).not.toHaveBeenCalled();
    expect(fetchDashboardMock).toHaveBeenCalledTimes(1);
    expect(fetchCountsMock).toHaveBeenCalledWith({ includeOldest: true });
    expect(element.type).toBe(HomeView);
    expect(element.props.mode).toBe("dispatch");
    expect(element.props.monthLabel).toBe("noviembre");
    const header = element.props.header as { scopeName: string; yearLabel: string; reportsLabel: string };
    expect(header).toMatchObject({ scopeName: "Campo Valle Alto", yearLabel: "2026", reportsLabel: "noviembre 2026" });
  });

  it("keeps the territory home for a pastor who also holds another admin role", async () => {
    requireAdminUserMock.mockResolvedValue(buildUser(["pastor", "director-lf"]));

    const element = asElement(await DashboardHomePage({ searchParams: Promise.resolve({}) }));

    expect(fetchDashboardMock).toHaveBeenCalledTimes(1);
    expect(element.type).toBe(HomeView);
  });

  it("renders the rest of Inicio when only the counts fail", async () => {
    requireAdminUserMock.mockResolvedValue(buildUser(["director-lf"]));
    fetchCountsMock.mockRejectedValue(new ApiError("Fallo", 500, null));

    const element = asElement(await DashboardHomePage({ searchParams: Promise.resolve({}) }));

    expect(element.type).toBe(HomeView);
    expect(element.props.queues).toMatchObject({ ok: false, error: { kind: "error" } });
  });

  it("shows the dashboard error, scope missing included, when the dashboard fails", async () => {
    requireAdminUserMock.mockResolvedValue(buildUser(["director-lf"]));
    fetchDashboardMock.mockRejectedValue(new ApiError("Sin alcance", 403, { code: "ADMIN_USER_SCOPE_MISSING" }));

    const element = asElement(await DashboardHomePage({ searchParams: Promise.resolve({}) }));
    const children = (element.props.children as unknown[]).map(asElement);
    const error = children.find((child) => child.type === OperationsDashboardError);

    expect(error?.props.error).toEqual({ status: 403, message: "Sin alcance", code: "ADMIN_USER_SCOPE_MISSING" });
  });

  it("supervises from a union and links back to the actor's scope when drilled down", async () => {
    requireAdminUserMock.mockResolvedValue(buildUser(["director-union"]));

    const element = asElement(await DashboardHomePage({ searchParams: Promise.resolve({ local_field_id: "7" }) }));

    expect(fetchDashboardMock).toHaveBeenCalledWith({ local_field_id: 7 });
    expect(element.props.mode).toBe("supervise");
    expect((element.props.header as { backHref?: string }).backHref).toBe("/dashboard");
  });
});
