import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type {
  CertificateBulkImportListMeta,
  CertificateBulkImportSummary,
  CertificateBulkImportTab,
} from "@/lib/api/certificate-bulk-imports";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import ptBR from "../../../messages/pt-BR.json";

const messagesByLocale = { es, en, fr, "pt-BR": ptBR };

const mockPush = vi.hoisted(() => vi.fn());
const mockReplace = vi.hoisted(() => vi.fn());

// Filters and tabs live in the URL: a tiny reactive store stands in for the router.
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
    useRouter: () => ({
      refresh: vi.fn(),
      push: mockPush,
      replace: (url: string) => {
        mockReplace(url);
        nav.set(url.split("?")[1] ?? "");
      },
    }),
    usePathname: () => "/dashboard/certificate-bulk-imports",
    useSearchParams: () => new URLSearchParams(react.useSyncExternalStore(nav.subscribe, nav.get, nav.get)),
  };
});

import { CertificateBatchQueue } from "@/components/certificate-bulk-imports/certificate-batch-queue";

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();

function row(overrides: Partial<CertificateBulkImportSummary> = {}): CertificateBulkImportSummary {
  return {
    batch_id: "batch-1",
    submitted_at: daysAgo(2),
    reviewed_at: null,
    local_field: { local_field_id: 1, name: "Campo Valle Alto" },
    user: { user_id: "u1", name: "Sofía", paternal_last_name: "Ramos", maternal_last_name: "Gil", email: "s@example.com" },
    member_club: {
      club_id: 1,
      club_name: "Club Orión",
      club_section_id: 3,
      club_type: { club_type_id: 2, name: "Conquistadores" },
    },
    items: [
      { item_id: "a", item_type: "HONOR", status: "SUBMITTED", honor: { honor_id: 1, name: "Nudos y amarres", honor_image: null } },
      { item_id: "b", item_type: "HONOR", status: "RESUBMITTED", honor: { honor_id: 2, name: "Nutrición", honor_image: null } },
      { item_id: "c", item_type: "CLASS", status: "APPROVED", class: { class_id: 4, name: "Orientador", asset_code: "CQ-04" } },
    ],
    item_counts: { total: 3, open: 2, resubmitted: 1, approved: 1, rejected: 0 },
    file_count: 2,
    ...overrides,
  };
}

function metaOf(overrides: Partial<CertificateBulkImportListMeta> = {}): CertificateBulkImportListMeta {
  return {
    page: 1,
    limit: 20,
    total: 1,
    counts: { decide: 8, member: 3, done: 5 },
    open_items: 21,
    oldest_submitted_at: daysAgo(9),
    scope: { global: false, local_field: { local_field_id: 1, name: "Campo Valle Alto" } },
    ...overrides,
  };
}

function renderQueue(
  props: Partial<React.ComponentProps<typeof CertificateBatchQueue>> = {},
  locale: keyof typeof messagesByLocale = "es",
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messagesByLocale[locale]}>
      <CertificateBatchQueue items={[row()]} meta={metaOf()} tab="decide" {...props} />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => nav.set(""));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CertificateBatchQueue", () => {
  it("states what waits for a decision and how long the oldest upload has waited", () => {
    renderQueue();
    expect(screen.getByRole("heading", { name: "Cargas por certificado" })).toBeInTheDocument();
    expect(screen.getByText(/de Campo Valle Alto subieron desde la app/)).toBeInTheDocument();
    expect(screen.getByText("21 certificados esperan")).toBeInTheDocument();
    expect(screen.getByText(/la carga más antigua, hace 9 d/)).toBeInTheDocument();
  });

  it("says nothing is left when no certificate is open", () => {
    renderQueue({ meta: metaOf({ open_items: 0, oldest_submitted_at: null }) });
    expect(screen.getByText(/No queda nada por decidir\./)).toBeInTheDocument();
  });

  it("shows the three tabs with their counts and no KPI tiles", () => {
    renderQueue();
    const tabs = within(screen.getByRole("tablist", { name: "Situación de las cargas" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Por decidir8", "Con el miembro3", "Terminadas5"]);
    expect(screen.getByRole("tab", { name: /Por decidir/ })).toHaveAttribute("aria-selected", "true");
  });

  it("moves between tabs through the URL and drops the page", async () => {
    nav.set("tab=decide&page=2");
    const user = userEvent.setup();
    renderQueue();
    await user.click(screen.getByRole("tab", { name: /Con el miembro/ }));
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/certificate-bulk-imports?tab=member");
  });

  it("writes the search to the URL as ?q= and goes back to the first page", async () => {
    nav.set("page=3");
    const user = userEvent.setup();
    renderQueue();
    await user.type(screen.getByRole("searchbox", { name: "Buscar por miembro, club o certificado" }), "Sofía");
    await waitFor(() => expect(mockReplace).toHaveBeenCalled(), { timeout: 2000 });
    const last = String(mockReplace.mock.calls.at(-1)?.[0]);
    expect(last).toContain("q=Sof%C3%ADa");
    expect(last).not.toContain("page=");
  });

  it("shows the field select only to reviewers with global scope", () => {
    const { unmount } = renderQueue();
    expect(screen.queryByRole("combobox", { name: "Campo local" })).not.toBeInTheDocument();
    unmount();
    renderQueue({
      meta: metaOf({
        scope: { global: true },
        fields: [
          { local_field_id: 1, name: "Campo Valle Alto" },
          { local_field_id: 2, name: "Campo Costa" },
        ],
      }),
    });
    expect(screen.getByRole("combobox", { name: "Campo local" })).toBeInTheDocument();
    expect(screen.getByText(/de todos los campos subieron/)).toBeInTheDocument();
    // The row names the field when the reviewer sees several.
    expect(screen.getByText(/Club Orión · Campo Valle Alto/)).toBeInTheDocument();
  });

  it("offers the club type select from the rows when the catalog gave none", () => {
    renderQueue();
    expect(screen.getByRole("combobox", { name: "Tipo de club" })).toBeInTheDocument();
  });

  it("describes each upload in its row", () => {
    renderQueue();
    const table = screen.getByRole("table");
    const body = within(table);
    expect(body.getByRole("link", { name: /Sofía Ramos Gil, Club Orión/ })).toHaveAttribute(
      "href",
      "/dashboard/certificate-bulk-imports/batch-1",
    );
    expect(body.getByText("Club Orión")).toBeInTheDocument();
    expect(body.getByText("2 especialidades y 1 clase")).toBeInTheDocument();
    expect(body.getByText("1 corregida")).toBeInTheDocument();
    // Section logo in its own column, named in text.
    expect(body.getByText("Conquistadores", { selector: ".sr-only" })).toBeInTheDocument();
  });

  it("marks an upload that has waited 7 days or more as late", () => {
    renderQueue({ items: [row({ submitted_at: daysAgo(9) })] });
    expect(screen.getByText(/9 d · atrasada/)).toBeInTheDocument();
  });

  it("shows a «+N» after five certificates", () => {
    const items = Array.from({ length: 7 }, (_, i) => ({
      item_id: `i${i}`,
      item_type: "HONOR" as const,
      status: "SUBMITTED" as const,
      honor: { honor_id: i, name: `Esp ${i}`, honor_image: null },
    }));
    renderQueue({ items: [row({ items, item_counts: { total: 7, open: 7, resubmitted: 0, approved: 0, rejected: 0 } })] });
    expect(screen.getByText("+2")).toBeInTheDocument();
    expect(screen.getByText("7 especialidades")).toBeInTheDocument();
  });

  it("opens the upload when its row is clicked", async () => {
    const user = userEvent.setup();
    renderQueue();
    await user.click(screen.getByTestId("batch-row-batch-1"));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/certificate-bulk-imports/batch-1");
  });

  it("shows progress and date by tab: returned and finished uploads", () => {
    const returned = row({
      reviewed_at: "2026-12-04T10:00:00Z",
      item_counts: { total: 2, open: 0, resubmitted: 0, approved: 1, rejected: 1 },
    });
    const { unmount } = renderQueue({ items: [returned], tab: "member" });
    expect(screen.getByRole("columnheader", { name: "Devueltas" })).toBeInTheDocument();
    expect(screen.getByText("1 aprobada")).toBeInTheDocument();
    unmount();
    renderQueue({
      items: [row({ reviewed_at: "2026-12-04T10:00:00Z", item_counts: { total: 3, open: 0, resubmitted: 0, approved: 3, rejected: 0 } })],
      tab: "done",
    });
    expect(screen.getByRole("columnheader", { name: "Terminada" })).toBeInTheDocument();
    expect(screen.getByText("3 aprobadas")).toBeInTheDocument();
  });

  it("writes each tab's hint above the table", () => {
    renderQueue();
    expect(screen.getByText(/la carga no se aprueba entera/)).toBeInTheDocument();
  });

  it.each<[CertificateBulkImportTab, string]>([
    ["decide", "No hay certificados por decidir."],
    ["member", "Ninguna carga está con el miembro."],
    ["done", "Aún no hay cargas terminadas."],
  ])("explains the empty %s tab", (tab, title) => {
    renderQueue({ items: [], tab, meta: metaOf({ total: 0, counts: { decide: 1, member: 1, done: 1 } }) });
    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it("explains there are no uploads at all", () => {
    renderQueue({ items: [], meta: metaOf({ total: 0, counts: { decide: 0, member: 0, done: 0 }, open_items: 0, oldest_submitted_at: null }) });
    expect(screen.getByText("Aún no hay cargas de certificados en tu campo.")).toBeInTheDocument();
  });

  it("offers to clear the filters when nothing matches them", async () => {
    nav.set("q=zzz");
    const user = userEvent.setup();
    renderQueue({ items: [], meta: metaOf({ total: 0, counts: { decide: 0, member: 0, done: 0 } }) });
    expect(screen.getByText("Ninguna carga de «Por decidir» coincide con el filtro.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/certificate-bulk-imports");
  });

  it("shows the error without tabs when the list failed", () => {
    renderQueue({ items: [], meta: null, loadError: { kind: "error" } });
    expect(screen.getByText("No se pudieron mostrar las cargas.")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it.each(["en", "fr", "pt-BR"] as const)("renders the queue in %s without missing messages", (locale) => {
    renderQueue({}, locale);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText(/certificate_bulk_imports\./)).not.toBeInTheDocument();
  });
});
