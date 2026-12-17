import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import type {
  ServiceCredentialOther,
  ServiceCredentialReviewDetail,
  ServiceCredentialReviewItem,
  ServiceCredentialReviewPage,
} from "@/lib/api/service-credentials";
import type { AuthUser } from "@/lib/auth/types";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const authState = vi.hoisted(() => ({ user: null as AuthUser | null }));
vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => ({ user: authState.user }) }));

/* eslint-disable @typescript-eslint/no-explicit-any */
const mockList = vi.fn<(...args: any[]) => Promise<ServiceCredentialReviewPage>>();
const mockDetail = vi.fn<(...args: any[]) => Promise<ServiceCredentialReviewDetail>>();
const mockApprove = vi.fn<(...args: any[]) => Promise<unknown>>();
const mockReject = vi.fn<(...args: any[]) => Promise<unknown>>();
/* eslint-enable @typescript-eslint/no-explicit-any */

vi.mock("@/lib/api/service-credentials", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/service-credentials")>();
  return {
    ...original,
    listServiceCredentialReviews: (...args: unknown[]) => mockList(...args),
    getServiceCredentialReview: (...args: unknown[]) => mockDetail(...args),
    approveServiceCredential: (...args: unknown[]) => mockApprove(...args),
    rejectServiceCredential: (...args: unknown[]) => mockReject(...args),
  };
});

vi.mock("@/components/shared/pdf-inline-viewer", () => ({
  PdfInlineViewer: ({ src, title, errorLabel }: { src: string; title: string; errorLabel?: string }) =>
    src.includes("fail") ? (
      <p>{errorLabel ?? "Failed to fetch"}</p>
    ) : (
      <iframe data-testid="pdf-viewer" src={src} title={title} />
    ),
}));

// Tabs live in the URL: a tiny reactive store stands in for the router.
const nav = vi.hoisted(() => {
  let search = "";
  const subs = new Set<() => void>();
  return {
    get: () => search,
    set(next: string) {
      search = next;
      subs.forEach((fn) => fn());
    },
    subscribe(fn: () => void) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
});
vi.mock("next/navigation", async () => {
  const react = await import("react");
  return {
    useRouter: () => ({ replace: (url: string) => nav.set(url.split("?")[1] ?? ""), refresh: () => {}, push: () => {} }),
    usePathname: () => "/dashboard/service-credentials",
    useSearchParams: () => new URLSearchParams(react.useSyncExternalStore(nav.subscribe, nav.get, nav.get)),
  };
});

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

import { ServiceCredentialReviewQueue } from "@/components/service-credentials/service-credential-review-queue";
import { todayIsoDate } from "@/components/service-credentials/service-credential-shared";
import { addYears } from "@/lib/service-credentials/view";
import { ServiceCredentialReviewSheet } from "@/components/service-credentials/service-credential-review-sheet";

const m = messages.service_credentials;

const DAY = 86_400_000;
const daysAgoIso = (n: number) => new Date(Date.now() - n * DAY).toISOString();
/** Calendar date (YYYY-MM-DD) `n` days from today, in the browser's calendar. */
function dayIso(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayIsoDate(d);
}

function item(id: string, name: string, overrides: Partial<ServiceCredentialReviewItem> = {}): ServiceCredentialReviewItem {
  return {
    credential_id: id,
    user: { user_id: `u-${id}`, name, photo_url: null },
    club_name: "Club Águilas",
    type: "COUNSELOR_TRAINING",
    completed_at: "2026-09-15",
    status: "PENDING_REVIEW",
    created_at: daysAgoIso(3),
    reviewed_at: null,
    reviewer_role: null,
    reviewer_name: null,
    owner_roles: ["counselor"],
    club_type: "conquistadores",
    local_field_name: "Campo Valle Alto",
    file_kind: "image",
    validity: null,
    previous: null,
    next: null,
    expires_at: null,
    decision_reason: null,
    ...overrides,
  };
}

type MetaOverrides = Partial<ServiceCredentialReviewPage["meta"]>;

function page(items: ServiceCredentialReviewItem[], total = items.length, meta: MetaOverrides = {}): ServiceCredentialReviewPage {
  return {
    items,
    meta: {
      page: 1,
      limit: 20,
      total,
      counts: { pending: 3, approved: 5, rejected: 1, approved_expiring: 2, approved_expired: 1 },
      pending_late: 0,
      oldest_pending: null,
      local_fields: [{ id: 1, name: "Campo Valle Alto" }],
      ...meta,
    },
  };
}

function detail(overrides: Partial<ServiceCredentialReviewDetail> = {}): ServiceCredentialReviewDetail {
  return {
    ...item("c1", "Ana López"),
    file_url: "https://files.example.com/c1.png?sig=abc",
    file_name: "constancia.png",
    mime_type: "image/png",
    decision_reason: null,
    expires_at: null,
    other_credentials: [],
    ...overrides,
  };
}

function other(id: string, overrides: Partial<ServiceCredentialOther> = {}): ServiceCredentialOther {
  return {
    credential_id: id,
    status: "REJECTED",
    completed_at: "2026-08-01",
    submitted_at: daysAgoIso(40),
    reviewed_at: daysAgoIso(38),
    reviewer_name: "Daniel Ruiz",
    reviewer_role: "coordinator",
    decision_reason: "No se lee el documento.",
    expires_at: null,
    ...overrides,
  };
}

function setUser(opts: { reviewer: boolean }) {
  authState.user = opts.reviewer
    ? buildAuthUser({
        roles: ["director-lf"],
        permissions: ["service_credentials:review"],
        capabilities: ["service_credentials.review"],
      })
    : buildAuthUser({ roles: ["director-lf"], permissions: ["users:read"], capabilities: [] });
}

function renderWithProviders(ui: React.ReactElement, client?: QueryClient) {
  const queryClient =
    client ?? new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const result = render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
  return { ...result, queryClient };
}

beforeEach(() => {
  nav.set("");
  mockList.mockReset();
  mockDetail.mockReset();
  mockApprove.mockReset();
  mockReject.mockReset();
  toastMock.success.mockReset();
  toastMock.error.mockReset();
  setUser({ reviewer: true });
  mockList.mockResolvedValue(page([item("c1", "Ana López"), item("c2", "Luis Pérez")]));
  mockDetail.mockResolvedValue(detail());
});

afterEach(() => cleanup());


/** Rows of the open tab, header excluded. */
function bodyRows() {
  return within(screen.getByRole("table")).getAllByRole("row").slice(1);
}
const headers = () => within(screen.getByRole("table")).getAllByRole("columnheader").map((h) => h.textContent?.trim());

describe("ServiceCredentialReviewQueue", () => {
  it("shows a skeleton, then the rows", async () => {
    renderWithProviders(<ServiceCredentialReviewQueue />);
    expect(screen.getByTestId("service-credentials-loading")).toBeInTheDocument();

    expect(await screen.findByText("Ana López")).toBeInTheDocument();
    expect(screen.getByText("Luis Pérez")).toBeInTheDocument();
    expect(screen.getAllByText("Club Águilas")).toHaveLength(2);
    expect(mockList).toHaveBeenCalledWith(expect.objectContaining({ status: "PENDING_REVIEW", page: 1, limit: 20 }));
  });

  it("renders the three tabs with the counts of the whole scope", async () => {
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    expect(screen.getByRole("tab", { name: `${m.tabs.pending} 3` })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: `${m.tabs.approved} 5` })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: `${m.tabs.rejected} 1` })).toBeInTheDocument();
  });

  it("Por revisar: the columns that decide the next move, the section logo and the file kind", async () => {
    mockList.mockResolvedValue(
      page([
        item("c1", "Ana López", { file_kind: "pdf", owner_roles: ["counselor", "treasurer"], club_type: "guias-mayores" }),
        item("c2", "Luis Pérez", { file_kind: "image" }),
      ]),
    );
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    expect(headers()).toEqual([m.table.person, m.table.section, m.table.club, m.table.completed, m.table.file, m.table.before, m.table.wait, m.table.actions]);
    expect(screen.getByText("Consejero, Tesorero")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Guías Mayores" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Conquistadores" })).toBeInTheDocument();
    expect(screen.getByText("PDF")).toBeInTheDocument();
    expect(screen.getByText("Imagen")).toBeInTheDocument();
  });

  it("Por revisar: «Antes» says Primera or what happened to the previous one", async () => {
    mockList.mockResolvedValue(
      page([
        item("c1", "Ana López"),
        item("c2", "Luis Pérez", { previous: { status: "REJECTED", submitted_at: daysAgoIso(40), reviewed_at: daysAgoIso(38) } }),
        item("c3", "Marta Ruiz", { previous: { status: "APPROVED", submitted_at: daysAgoIso(400), reviewed_at: daysAgoIso(399) } }),
        item("c4", "Rosa Díaz", { previous: { status: "PENDING_REVIEW", submitted_at: daysAgoIso(5), reviewed_at: null } }),
      ]),
    );
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    const rows = bodyRows();
    expect(within(rows[0] as HTMLElement).getByText(m.before.first)).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(m.before.REJECTED)).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(/^el \d{1,2} /)).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText(m.before.APPROVED)).toBeInTheDocument();
    expect(within(rows[3] as HTMLElement).getByText(m.before.PENDING_REVIEW)).toBeInTheDocument();
  });

  it("Por revisar: the wait shows the days, and from 10 days it turns to the warning tone with a clock", async () => {
    mockList.mockResolvedValue(
      page([item("c1", "Ana López", { created_at: daysAgoIso(3) }), item("c2", "Luis Pérez", { created_at: daysAgoIso(12) })]),
    );
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    const rows = bodyRows();
    expect(within(rows[0] as HTMLElement).getByText("3 d")).toBeInTheDocument();
    expect(rows[0]?.querySelector("[data-late]")).toBeNull();
    expect(within(rows[1] as HTMLElement).getByText(/^12 d/)).toBeInTheDocument();
    expect(rows[1]?.querySelector("[data-late='true']")).not.toBeNull();
    expect(within(rows[1] as HTMLElement).getByText(/^desde /)).toBeInTheDocument();
  });

  it("shows the field under the club only when the reviewer sees two or more fields, and the selector with them", async () => {
    const user = userEvent.setup();
    mockList.mockResolvedValue(
      page([item("c1", "Ana López")], 1, {
        local_fields: [
          { id: 1, name: "Campo Valle Alto" },
          { id: 2, name: "Campo Río Claro" },
        ],
      }),
    );
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    expect(within(bodyRows()[0] as HTMLElement).getByText("Campo Valle Alto")).toBeInTheDocument();
    const select = screen.getByLabelText(m.field.label);
    await user.selectOptions(select, "2");

    await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(expect.objectContaining({ local_field_id: 2, page: 1 })));
    expect(nav.get()).toContain("field=2");
  });

  it("hides the field selector and the field line with a single local field", async () => {
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    expect(screen.queryByLabelText(m.field.label)).not.toBeInTheDocument();
    expect(screen.queryByText("Campo Valle Alto")).not.toBeInTheDocument();
  });

  it("Aprobadas: columns, who approved, and the validity in its four shapes", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    mockList.mockResolvedValue(
      page(
        [
          item("a1", "Abel Sandoval", { status: "APPROVED", reviewed_at: daysAgoIso(30), reviewer_name: "Daniel Ruiz", reviewer_role: "coordinator", validity: "none" }),
          item("a2", "Berta Mora", { status: "APPROVED", reviewed_at: daysAgoIso(30), reviewer_name: "Daniel Ruiz", reviewer_role: "coordinator", validity: "valid", expires_at: dayIso(400) }),
          item("a3", "Carla Soto", { status: "APPROVED", reviewed_at: daysAgoIso(30), reviewer_name: "Daniel Ruiz", reviewer_role: "coordinator", validity: "expiring", expires_at: dayIso(12) }),
          item("a4", "Diego Paz", { status: "APPROVED", reviewed_at: daysAgoIso(30), reviewer_name: "Daniel Ruiz", reviewer_role: "coordinator", validity: "expired", expires_at: dayIso(-15) }),
        ],
        4,
      ),
    );
    await user.click(screen.getByRole("tab", { name: new RegExp(m.tabs.approved) }));
    await screen.findByText("Abel Sandoval");

    expect(headers()).toEqual([m.table.person, m.table.section, m.table.club, m.table.approvedOn, m.table.approvedBy, m.table.validity]);
    expect(mockList).toHaveBeenLastCalledWith(expect.objectContaining({ status: "APPROVED", page: 1 }));
    expect(screen.getAllByText("Daniel Ruiz")).toHaveLength(4);
    expect(screen.getAllByText("Coordinador")).toHaveLength(4);

    const rows = bodyRows();
    expect(within(rows[0] as HTMLElement).getByText(m.validity.none)).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(/^Hasta /)).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).queryByText(/vence en/)).not.toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText(/^Hasta /)).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText("vence en 12 d")).toBeInTheDocument();
    expect(within(rows[3] as HTMLElement).getByText(/^Venció el /)).toBeInTheDocument();
    expect(within(rows[3] as HTMLElement).getByText("hace 15 d")).toBeInTheDocument();
  });

  it("Aprobadas: the validity chips carry their counts and drive the URL and the request", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");
    // Chips belong to Aprobadas only.
    expect(screen.queryByRole("group", { name: m.validityFilter.label })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: new RegExp(m.tabs.approved) }));
    const group = await screen.findByRole("group", { name: m.validityFilter.label });
    expect(within(group).getByRole("button", { name: /Todas\s*5/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: /Vencen en 60 días\s*2/ })).toBeInTheDocument();
    const expired = within(group).getByRole("button", { name: /Vencidas\s*1/ });

    await user.click(expired);
    await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(expect.objectContaining({ status: "APPROVED", validity: "expired", page: 1 })));
    expect(nav.get()).toContain("validity=expired");
    expect(screen.getByRole("button", { name: /Vencidas/ })).toHaveAttribute("aria-pressed", "true");

    await user.click(within(screen.getByRole("group", { name: m.validityFilter.label })).getByRole("button", { name: /Todas/ }));
    await waitFor(() => expect(nav.get()).not.toContain("validity"));
  });

  it("leaving Aprobadas drops the validity filter and coming back starts at Todas", async () => {
    const user = userEvent.setup();
    nav.set("tab=approved&validity=expired");
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByRole("group", { name: m.validityFilter.label });

    await user.click(screen.getByRole("tab", { name: new RegExp(m.tabs.rejected) }));
    await waitFor(() => expect(nav.get()).not.toContain("validity"));
    expect(nav.get()).toContain("tab=rejected");

    await user.click(screen.getByRole("tab", { name: new RegExp(m.tabs.approved) }));
    const group = await screen.findByRole("group", { name: m.validityFilter.label });
    expect(within(group).getByRole("button", { name: /Todas/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("Rechazadas: the reason and what happened after", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    mockList.mockResolvedValue(
      page(
        [
          item("r1", "Ana Gil", { status: "REJECTED", reviewed_at: daysAgoIso(20), reviewer_name: "Daniel Ruiz", decision_reason: "Falta la firma.", next: null }),
          item("r2", "Beto Luna", { status: "REJECTED", reviewed_at: daysAgoIso(20), reviewer_name: "Daniel Ruiz", decision_reason: "Ilegible.", next: { status: "PENDING_REVIEW", submitted_at: daysAgoIso(4), reviewed_at: null } }),
          item("r3", "Cora Vega", { status: "REJECTED", reviewed_at: daysAgoIso(20), reviewer_name: "Daniel Ruiz", decision_reason: "Otro curso.", next: { status: "APPROVED", submitted_at: daysAgoIso(10), reviewed_at: daysAgoIso(9) } }),
          item("r4", "Dani Roca", { status: "REJECTED", reviewed_at: daysAgoIso(20), reviewer_name: "Daniel Ruiz", decision_reason: "Sin sello.", next: { status: "REJECTED", submitted_at: daysAgoIso(10), reviewed_at: daysAgoIso(9) } }),
        ],
        4,
      ),
    );
    await user.click(screen.getByRole("tab", { name: new RegExp(m.tabs.rejected) }));
    await screen.findByText("Ana Gil");

    expect(headers()).toEqual([m.table.person, m.table.section, m.table.club, m.table.rejectedOn, m.table.reason, m.table.after]);
    const rows = bodyRows();
    expect(within(rows[0] as HTMLElement).getByText("Falta la firma.")).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText(m.after.none)).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText("Daniel Ruiz")).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(m.after.PENDING_REVIEW)).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText(m.after.APPROVED)).toBeInTheDocument();
    expect(within(rows[3] as HTMLElement).getByText(m.after.REJECTED)).toBeInTheDocument();
  });

  it("debounces the search, keeps it in the URL and resets to the first page", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    await user.type(screen.getByLabelText(m.search.label), "ana");

    await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(expect.objectContaining({ search: "ana", page: 1 })));
    expect(nav.get()).toContain("q=ana");
    expect(screen.getByPlaceholderText(m.search.placeholder)).toBeInTheDocument();
  });

  it("header finding: what waits, the oldest, what is late", async () => {
    mockList.mockResolvedValue(
      page([item("c1", "Ana López")], 1, {
        counts: { pending: 5, approved: 12, rejected: 5, approved_expiring: 3, approved_expired: 3 },
        pending_late: 2,
        oldest_pending: { name: "Joel Cárdenas", submitted_at: daysAgoIso(14) },
      }),
    );
    renderWithProviders(<ServiceCredentialReviewQueue title="Constancias" description="Descripción fija" />);
    expect(screen.getByText("Descripción fija")).toBeInTheDocument();

    const finding = await screen.findByTestId("queue-finding");
    expect(finding.textContent).toBe("5 esperan tu revisión; la más antigua, de Joel Cárdenas, desde hace 14 d. 2 llevan más de 10 días.");
    // The extra line belongs to Aprobadas.
    expect(finding.textContent).not.toContain("ya vencieron");
  });

  it("header finding: nothing waiting", async () => {
    mockList.mockResolvedValue(
      page([], 0, { counts: { pending: 0, approved: 2, rejected: 0, approved_expiring: 0, approved_expired: 0 } }),
    );
    renderWithProviders(<ServiceCredentialReviewQueue title="Constancias" />);
    expect((await screen.findByTestId("queue-finding")).textContent).toBe(m.finding.none);
  });

  it("header finding: in Aprobadas a second line says what expired and what is about to", async () => {
    const user = userEvent.setup();
    mockList.mockResolvedValue(
      page([item("c1", "Ana López")], 1, {
        counts: { pending: 1, approved: 15, rejected: 5, approved_expiring: 3, approved_expired: 3 },
        pending_late: 0,
        oldest_pending: { name: "Ana López", submitted_at: daysAgoIso(1) },
      }),
    );
    renderWithProviders(<ServiceCredentialReviewQueue title="Constancias" />);
    await screen.findByTestId("queue-finding");
    expect(screen.getByTestId("queue-finding").textContent).toBe("1 espera tu revisión; la más antigua, de Ana López, desde hace 1 d.");

    await user.click(screen.getByRole("tab", { name: new RegExp(m.tabs.approved) }));
    await waitFor(() =>
      expect(screen.getByTestId("queue-finding").textContent).toContain("En aprobadas, 3 ya vencieron y 3 vencen en los próximos 60 días."),
    );
  });

  it("shows the empty state of the tab, and a no-results state with «Quitar filtros» when filtering", async () => {
    const user = userEvent.setup();
    mockList.mockResolvedValue(page([]));
    renderWithProviders(<ServiceCredentialReviewQueue />);
    expect(await screen.findByText(m.empty.pending.title)).toBeInTheDocument();

    await user.type(screen.getByLabelText(m.search.label), "zzz");
    expect(await screen.findByText(m.empty.noResultsTitle)).toBeInTheDocument();
    expect(screen.getByText("Nadie coincide con «zzz» en esta pestaña.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: m.empty.clearFilters }));
    expect(await screen.findByText(m.empty.pending.title)).toBeInTheDocument();
    expect(screen.getByLabelText(m.search.label)).toHaveValue("");
    expect(nav.get()).not.toContain("q=");
  });

  it.each([
    ["approved", m.empty.approved.title],
    ["rejected", m.empty.rejected.title],
  ])("has its own empty text in the %s tab", async (tab, title) => {
    nav.set(`tab=${tab}`);
    mockList.mockResolvedValue(page([]));
    renderWithProviders(<ServiceCredentialReviewQueue />);
    expect(await screen.findByText(title)).toBeInTheDocument();
  });

  it("shows an error with retry instead of an empty list", async () => {
    const user = userEvent.setup();
    mockList.mockRejectedValueOnce(new Error("boom"));
    renderWithProviders(<ServiceCredentialReviewQueue />);

    expect(await screen.findByText(m.error.title)).toBeInTheDocument();
    expect(screen.queryByText(m.empty.pending.title)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reintentar/i }));
    expect(await screen.findByText("Ana López")).toBeInTheDocument();
  });

  it("closes with the scope line", async () => {
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");
    expect(screen.getByText(m.scope)).toBeInTheDocument();
  });

  it("opens the detail of the clicked row", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    await user.click(screen.getByRole("button", { name: `${m.table.review}: Ana López` }));

    await waitFor(() => expect(mockDetail).toHaveBeenCalledWith("c1"));
    expect(await screen.findByRole("img", { name: "Constancia de Ana López" })).toBeInTheDocument();
  });

  it("opens from the row, walks the list, and «Aprobar y seguir» moves on to the next one", async () => {
    const user = userEvent.setup();
    mockApprove.mockResolvedValue(detail({ status: "APPROVED" }));
    mockDetail.mockImplementation(async (id: string) =>
      detail({ credential_id: id, user: { user_id: `u-${id}`, name: id === "c1" ? "Ana López" : "Luis Pérez", photo_url: null } }),
    );
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");

    await user.click(within(screen.getByRole("table")).getAllByText("Club Águilas")[0] as HTMLElement);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("1 de 2")).toBeInTheDocument();
    await waitFor(() => expect(mockDetail).toHaveBeenCalledWith("c1"));

    await user.click(within(sheet).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(mockDetail).toHaveBeenCalledWith("c2"));
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Siguiente" })).toBeDisabled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Anterior" }));

    // More are waiting: the button says so.
    await user.click(await screen.findByRole("button", { name: m.detail.approve.actionNext }));
    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith("c1", {}));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(m.toasts.approved));
    await waitFor(() => expect(mockDetail).toHaveBeenLastCalledWith("c2"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("2 de 2")).toBeInTheDocument();
  });

  it("j and k walk the list from the keyboard", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");
    await user.click(screen.getByRole("button", { name: `${m.table.review}: Ana López` }));
    await screen.findByRole("dialog");
    await waitFor(() => expect(mockDetail).toHaveBeenCalledWith("c1"));

    await user.keyboard("j");
    await waitFor(() => expect(mockDetail).toHaveBeenCalledWith("c2"));
    await user.keyboard("k");
    await waitFor(() => expect(mockDetail.mock.calls.filter(([id]) => id === "c1").length).toBeGreaterThanOrEqual(2));
  });

  it("closes the sheet after the last pending one is decided", async () => {
    const user = userEvent.setup();
    mockList.mockResolvedValue(page([item("c1", "Ana López")]));
    mockApprove.mockResolvedValue(detail({ status: "APPROVED" }));
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");
    await user.click(screen.getByRole("button", { name: `${m.table.review}: Ana López` }));

    // Alone in the list: no «y seguir».
    await user.click(await screen.findByRole("button", { name: m.detail.approve.action }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("«Ver esa constancia» switches the sheet to the other one", async () => {
    const user = userEvent.setup();
    mockDetail.mockImplementation(async (id: string) =>
      id === "c1"
        ? detail({ other_credentials: [other("o9")] })
        : detail({ credential_id: id, status: "REJECTED", decision_reason: "No se lee el documento.", reviewer_name: "Daniel Ruiz", reviewed_at: daysAgoIso(38) }),
    );
    renderWithProviders(<ServiceCredentialReviewQueue />);
    await screen.findByText("Ana López");
    await user.click(screen.getByRole("button", { name: `${m.table.review}: Ana López` }));

    await user.click(await screen.findByRole("button", { name: m.detail.others.view }));

    await waitFor(() => expect(mockDetail).toHaveBeenCalledWith("o9"));
    expect(await within(screen.getByRole("dialog")).findByText(m.detail.decided)).toBeInTheDocument();
  });
});

describe("ServiceCredentialReviewSheet", () => {
  function renderSheet(onOpenChange = vi.fn(), extra: Partial<React.ComponentProps<typeof ServiceCredentialReviewSheet>> = {}) {
    const utils = renderWithProviders(
      <ServiceCredentialReviewSheet credentialId="c1" open onOpenChange={onOpenChange} {...extra} />,
    );
    return { ...utils, onOpenChange };
  }
  const now = () => screen.getByTestId("sheet-now").textContent ?? "";

  it("previews an image, with its name, «Ver en grande» and «Descargar»", async () => {
    renderSheet();
    expect(await screen.findByRole("img", { name: "Constancia de Ana López" })).toHaveAttribute(
      "src",
      "https://files.example.com/c1.png?sig=abc",
    );
    expect(screen.getByText("constancia.png")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: m.detail.preview.download });
    expect(link).toHaveAttribute("href", "https://files.example.com/c1.png?sig=abc");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("button", { name: m.detail.preview.enlarge })).toBeInTheDocument();
  });

  it("opens the file in a bigger window", async () => {
    const user = userEvent.setup();
    renderSheet();
    await user.click(await screen.findByRole("button", { name: m.detail.preview.enlarge }));
    const big = await screen.findByRole("dialog", { name: "Constancia de Ana López" });
    expect(within(big).getByRole("img", { name: "Constancia de Ana López" })).toHaveAttribute(
      "src",
      "https://files.example.com/c1.png?sig=abc",
    );
  });

  it("previews a PDF in the inline viewer", async () => {
    mockDetail.mockResolvedValue(detail({ mime_type: "application/pdf", file_name: "c.pdf", file_url: "https://f.example.com/c.pdf" }));
    renderSheet();
    expect(await screen.findByTestId("pdf-viewer")).toHaveAttribute("src", "https://f.example.com/c.pdf");
  });

  it("shows the translated text, never the raw error, when the PDF cannot load", async () => {
    mockDetail.mockResolvedValue(detail({ mime_type: "application/pdf", file_name: "c.pdf", file_url: "https://f.example.com/fail.pdf" }));
    renderSheet();
    expect(await screen.findByText(m.detail.preview.failed)).toBeInTheDocument();
    expect(screen.queryByText("Failed to fetch")).not.toBeInTheDocument();
  });

  it("refetches the detail every time it opens (signed URL expires)", async () => {
    const { rerender, queryClient, onOpenChange } = renderSheet();
    await screen.findByRole("img", { name: /Constancia de/ });
    expect(mockDetail).toHaveBeenCalledTimes(1);

    const ui = (open: boolean) => (
      <NextIntlClientProvider locale="es" messages={messages}>
        <QueryClientProvider client={queryClient}>
          <ServiceCredentialReviewSheet credentialId="c1" open={open} onOpenChange={onOpenChange} />
        </QueryClientProvider>
      </NextIntlClientProvider>
    );
    rerender(ui(false));
    rerender(ui(true));
    await waitFor(() => expect(mockDetail).toHaveBeenCalledTimes(2));
  });

  it("translates every club role slug, including member", async () => {
    mockDetail.mockResolvedValue(detail({ owner_roles: ["director", "member"] }));
    renderSheet();
    expect((await screen.findAllByText(/Director, Miembro/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/member/)).not.toBeInTheDocument();
  });

  it("titles the sheet with the person and the role, club and section", async () => {
    mockDetail.mockResolvedValue(detail({ owner_roles: ["counselor"], club_type: "guias-mayores" }));
    renderSheet();
    expect(await screen.findByRole("heading", { name: "Ana López" })).toBeInTheDocument();
    expect(screen.getByText("Consejero · Club Águilas · Guías Mayores")).toBeInTheDocument();
    expect(screen.getByText(m.detail.title)).toBeInTheDocument();
  });

  it("says in one sentence that a pending one waits for you", async () => {
    mockDetail.mockResolvedValue(detail({ created_at: daysAgoIso(12) }));
    renderSheet();
    await screen.findByTestId("sheet-now");
    expect(now()).toContain("Espera tu revisión desde hace 12 d.");
    expect(now()).toContain("Una aprobación basta; la persona recibe un aviso con tu decisión.");
  });

  it("says who rejected it, why, and what happened after (none, pending, approved, rejected)", async () => {
    const base = { status: "REJECTED" as const, reviewer_name: "Daniel Ruiz", decision_reason: "Falta la firma.", reviewed_at: daysAgoIso(20) };
    mockDetail.mockResolvedValue(detail({ ...base, next: null }));
    const { unmount } = renderSheet();
    await screen.findByTestId("sheet-now");
    expect(now()).toMatch(/^Rechazada el .+ por Daniel Ruiz: «Falta la firma\.»/);
    expect(now()).toContain("No ha enviado otra (rechazada hace 20 d).");
    unmount();

    for (const [status, text] of [
      ["PENDING_REVIEW", "espera revisión."],
      ["APPROVED", "quedó aprobada."],
      ["REJECTED", "también se rechazó."],
    ] as const) {
      mockDetail.mockResolvedValue(detail({ ...base, next: { status, submitted_at: daysAgoIso(5), reviewed_at: null } }));
      const view = renderSheet();
      await screen.findByTestId("sheet-now");
      expect(now()).toContain(text);
      view.unmount();
    }
  });

  it("says an approval is valid, about to expire, or expired", async () => {
    const approved = { status: "APPROVED" as const, reviewer_name: "Daniel Ruiz", reviewed_at: daysAgoIso(30) };

    mockDetail.mockResolvedValue(detail({ ...approved, validity: "none", expires_at: null }));
    let view = renderSheet();
    await screen.findByTestId("sheet-now");
    expect(now()).toMatch(/^Aprobada el .+ por Daniel Ruiz\./);
    expect(now()).toContain("Sin vencimiento: cuenta para su cargo mientras siga aprobada.");
    view.unmount();

    mockDetail.mockResolvedValue(detail({ ...approved, validity: "expiring", expires_at: dayIso(12) }));
    view = renderSheet();
    await screen.findByTestId("sheet-now");
    expect(now()).toMatch(/^Vence el .+, en 12 d\./);
    expect(now()).toContain("Después de esa fecha deja de contar para su cargo.");
    view.unmount();

    mockDetail.mockResolvedValue(detail({ ...approved, validity: "expired", expires_at: dayIso(-15) }));
    view = renderSheet();
    await screen.findByTestId("sheet-now");
    expect(now()).toMatch(/^Venció el .+, hace 15 d: para su cargo ya no cuenta\./);
    expect(now()).toContain("la persona sube una constancia nueva desde la app");
    view.unmount();
  });

  it("lists the facts, the role this year and the field only when the reviewer sees several", async () => {
    mockDetail.mockResolvedValue(detail({ owner_roles: ["counselor", "treasurer"], local_field_name: "Campo Valle Alto" }));
    const { unmount } = renderSheet();
    await screen.findByTestId("sheet-now");
    const data = screen.getByRole("region", { name: m.detail.blocks.data });
    expect(within(data).getByText(m.detail.facts.type)).toBeInTheDocument();
    expect(within(data).getByText(m.detail.facts.typeValue)).toBeInTheDocument();
    expect(within(data).getByText("Consejero, Tesorero")).toBeInTheDocument();
    expect(within(data).getByText("Club Águilas · Conquistadores")).toBeInTheDocument();
    expect(within(data).queryByText(m.detail.facts.field)).not.toBeInTheDocument();
    expect(within(data).queryByText(m.detail.facts.approvedBy)).not.toBeInTheDocument();
    unmount();

    renderSheet(vi.fn(), { showField: true });
    await screen.findByTestId("sheet-now");
    expect(within(screen.getByRole("region", { name: m.detail.blocks.data })).getByText("Campo Valle Alto")).toBeInTheDocument();
  });

  it("lists who decided and when for a decided one", async () => {
    mockDetail.mockResolvedValue(
      detail({ status: "APPROVED", reviewer_name: "Daniel Ruiz", reviewer_role: "coordinator", reviewed_at: daysAgoIso(30), validity: "none" }),
    );
    renderSheet();
    await screen.findByTestId("sheet-now");
    const data = screen.getByRole("region", { name: m.detail.blocks.data });
    expect(within(data).getByText(m.detail.facts.approvedBy)).toBeInTheDocument();
    expect(within(data).getByText("Daniel Ruiz")).toBeInTheDocument();
    expect(within(data).getByText("Coordinador")).toBeInTheDocument();
    expect(within(data).getByText(m.detail.facts.decidedOn)).toBeInTheDocument();
    expect(within(data).getByText(m.validity.none)).toBeInTheDocument();
  });

  it("«Sus otras constancias»: first one, or one per row with «Ver esa constancia»", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    const { unmount } = renderSheet(vi.fn(), { onSelect });
    await screen.findByTestId("sheet-now");
    expect(screen.getByText(m.detail.others.first)).toBeInTheDocument();
    unmount();

    mockDetail.mockResolvedValue(
      detail({
        other_credentials: [
          other("o1", { status: "REJECTED", decision_reason: "No se lee el documento." }),
          other("o2", { status: "APPROVED", decision_reason: null }),
          other("o3", { status: "PENDING_REVIEW", reviewed_at: null, reviewer_name: null, reviewer_role: null, decision_reason: null }),
        ],
      }),
    );
    renderSheet(vi.fn(), { onSelect });
    await screen.findByTestId("sheet-now");
    const block = screen.getByRole("region", { name: m.detail.blocks.others });
    expect(within(block).getAllByText(/^Enviada el /)).toHaveLength(3);
    expect(within(block).getByText("«No se lee el documento.»")).toBeInTheDocument();
    expect(within(block).getByText(/^Rechazada el .+ por Daniel Ruiz$/)).toBeInTheDocument();
    expect(within(block).getByText(/^Aprobada el .+ por Daniel Ruiz$/)).toBeInTheDocument();
    expect(within(block).getByText(/^Espera revisión desde hace 40 d$/)).toBeInTheDocument();

    await user.click(within(screen.getByTestId("other-o2")).getByRole("button", { name: m.detail.others.view }));
    expect(onSelect).toHaveBeenCalledWith("o2");
  });

  it("approves without expiry by default, toasts, refreshes the list and closes", async () => {
    const user = userEvent.setup();
    mockApprove.mockResolvedValue(detail({ status: "APPROVED" }));
    const { onOpenChange, queryClient } = renderSheet();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    expect(await screen.findByRole("radio", { name: m.detail.approve.expires.none })).toBeChecked();
    await user.click(screen.getByRole("button", { name: m.detail.approve.action }));

    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith("c1", {}));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(m.toasts.approved));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["service-credentials", "review", "list"] });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each([
    ["1", m.detail.approve.expires.y1, 1],
    ["2", m.detail.approve.expires.y2, 2],
  ])("a %s-year preset shows «Vence el …» and sends that date-only string", async (_key, label, years) => {
    const user = userEvent.setup();
    mockApprove.mockResolvedValue(detail({ status: "APPROVED" }));
    renderSheet();

    await user.click(await screen.findByRole("radio", { name: label }));
    expect(screen.getByTestId("vigencia-until").textContent).toMatch(/^Vence el /);
    await user.click(screen.getByRole("button", { name: m.detail.approve.action }));

    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith("c1", { expires_at: addYears(todayIsoDate(), years) }));
  });

  it("«Otra fecha» asks for a date after today: an empty or past one shows the error and does not call the API", async () => {
    const user = userEvent.setup();
    mockApprove.mockResolvedValue(detail({ status: "APPROVED" }));
    renderSheet();

    await user.click(await screen.findByRole("radio", { name: m.detail.approve.expires.date }));
    const input = screen.getByLabelText(m.detail.approve.dateLabel);

    await user.click(screen.getByRole("button", { name: m.detail.approve.action }));
    expect(await screen.findByText(m.detail.approve.expiresPast)).toBeInTheDocument();
    expect(mockApprove).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "2020-01-01" } });
    expect(screen.queryByText(m.detail.approve.expiresPast)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: m.detail.approve.action }));
    expect(await screen.findByText(m.detail.approve.expiresPast)).toBeInTheDocument();
    expect(mockApprove).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "2099-12-31" } });
    await user.click(screen.getByRole("button", { name: m.detail.approve.action }));
    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith("c1", { expires_at: "2099-12-31" }));
  });

  it("rejecting takes two steps: the reason chips fill the text and the counter follows", async () => {
    const user = userEvent.setup();
    renderSheet();

    await user.click(await screen.findByRole("button", { name: m.detail.reject.action }));
    expect(mockReject).not.toHaveBeenCalled();
    expect(screen.getByText(/lo lee la persona en el aviso/)).toBeInTheDocument();
    expect(screen.getByTestId("reason-counter")).toHaveTextContent("0 / 500");

    const area = screen.getByLabelText(new RegExp(m.detail.reject.reasonLabel));
    await user.click(screen.getByRole("button", { name: m.detail.reject.reasons.missingSignature }));
    expect(area).toHaveValue("Falta la fecha o la firma.");
    await user.click(screen.getByRole("button", { name: m.detail.reject.reasons.unreadable }));
    expect(area).toHaveValue("Falta la fecha o la firma. No se lee el documento.");
    expect(screen.getByTestId("reason-counter")).toHaveTextContent("50 / 500");
    // Back to the decision.
    await user.click(screen.getByRole("button", { name: m.detail.reject.cancel }));
    expect(screen.getByRole("button", { name: m.detail.approve.action })).toBeInTheDocument();
  });

  it("asks for a valid reason inside the sheet before rejecting", async () => {
    const user = userEvent.setup();
    mockReject.mockResolvedValue(detail({ status: "REJECTED" }));
    const { onOpenChange } = renderSheet();

    await user.click(await screen.findByRole("button", { name: m.detail.reject.action }));
    // The reason is asked inside the sheet: there is no second dialog.
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    const dialog = await screen.findByRole("dialog");

    // too short: validation message, no call
    await user.type(within(dialog).getByLabelText(new RegExp(m.detail.reject.reasonLabel)), "mal");
    await user.click(within(dialog).getByRole("button", { name: m.detail.reject.confirm }));
    expect(await within(dialog).findByText("Escribe al menos 5 caracteres.")).toBeInTheDocument();
    expect(mockReject).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(new RegExp(m.detail.reject.reasonLabel)), " ilegible");
    await user.click(within(dialog).getByRole("button", { name: m.detail.reject.confirm }));

    await waitFor(() => expect(mockReject).toHaveBeenCalledWith("c1", "mal ilegible"));
    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith(m.toasts.rejected));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("rejects a reason longer than 500 characters without calling the API, and says so while typing", async () => {
    const user = userEvent.setup();
    renderSheet();
    await user.click(await screen.findByRole("button", { name: m.detail.reject.action }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(new RegExp(m.detail.reject.reasonLabel)), {
      target: { value: "x".repeat(501) },
    });
    expect(screen.getByTestId("reason-counter")).toHaveTextContent("501 / 500");
    expect(await within(dialog).findByText("El motivo no puede pasar de 500 caracteres.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: m.detail.reject.confirm }));
    expect(mockReject).not.toHaveBeenCalled();
  });

  it("maps 409 NOT_PENDING to its message, refreshes the list and reloads the detail", async () => {
    const user = userEvent.setup();
    mockApprove.mockRejectedValue(new ApiError("conflict", 409, { code: "SERVICE_CREDENTIAL_NOT_PENDING" }));
    const { queryClient, onOpenChange } = renderSheet();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await user.click(await screen.findByRole("button", { name: m.detail.approve.action }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith(m.errors.notPending));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["service-credentials", "review", "list"] });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    await waitFor(() => expect(mockDetail.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("maps 404 NOT_FOUND to its message and closes the sheet", async () => {
    const user = userEvent.setup();
    mockApprove.mockRejectedValue(new ApiError("nope", 404, { code: "SERVICE_CREDENTIAL_NOT_FOUND" }));
    const { onOpenChange } = renderSheet();

    await user.click(await screen.findByRole("button", { name: m.detail.approve.action }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith(m.errors.notFound));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows SELF_REVIEW inline and keeps the sheet open", async () => {
    const user = userEvent.setup();
    mockApprove.mockRejectedValue(new ApiError("self", 403, { code: "SERVICE_CREDENTIAL_SELF_REVIEW" }));
    const { onOpenChange } = renderSheet();

    await user.click(await screen.findByRole("button", { name: m.detail.approve.action }));

    expect(await screen.findByText(m.errors.selfReview)).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("keeps the inline reject form open and shows a server error next to the reason", async () => {
    const user = userEvent.setup();
    mockReject.mockRejectedValue(new ApiError("bad", 400, { code: "SOMETHING_ELSE" }));
    renderSheet();
    await user.click(await screen.findByRole("button", { name: m.detail.reject.action }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(new RegExp(m.detail.reject.reasonLabel)), "Documento ilegible");
    await user.click(within(dialog).getByRole("button", { name: m.detail.reject.confirm }));

    expect(await within(dialog).findByText(m.errors.generic)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("a decided one has no decision buttons, only the note that it does not change", async () => {
    mockDetail.mockResolvedValue(
      detail({ status: "REJECTED", decision_reason: "Archivo ilegible", reviewer_role: "coordinator", reviewer_name: "Daniel Ruiz", reviewed_at: "2026-10-03T00:00:00.000Z" }),
    );
    renderSheet();
    expect(await screen.findByText(/«Archivo ilegible»/)).toBeInTheDocument();
    expect(screen.getByText("Coordinador")).toBeInTheDocument();
    expect(screen.getByText(m.detail.decided)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: m.detail.approve.action })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: m.detail.reject.action })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("does not render approve or reject without the review capability", async () => {
    setUser({ reviewer: false });
    renderSheet();
    await screen.findByRole("img", { name: /Constancia de/ });
    expect(screen.queryByRole("button", { name: m.detail.approve.action })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: m.detail.reject.action })).not.toBeInTheDocument();
  });
});
