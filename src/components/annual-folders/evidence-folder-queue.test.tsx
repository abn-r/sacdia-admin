import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { AnnualFolderEvaluationQueueItem } from "@/lib/api/annual-folders";

let search = "";
const mockPush = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: mockPush }),
  usePathname: () => "/dashboard/clubs/evidence-folders",
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/lib/auth/screen-catalog/use-screen-access", () => ({
  useScreenAccess: () => ({ canViewScreen: () => true, canCapability: () => true }),
}));

const mocks = vi.hoisted(() => ({ getEvaluationQueue: vi.fn() }));
vi.mock("@/lib/api/annual-folders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/annual-folders")>()),
  ...mocks,
}));

import { EvidenceFolderQueue } from "./evidence-folder-queue";
import { ApiError } from "@/lib/api/client";

function item(n: number, overrides: Partial<AnnualFolderEvaluationQueueItem> = {}): AnnualFolderEvaluationQueueItem {
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  return {
    annual_folder_id: `f${n}`,
    display_name: `Club ${n}`,
    club_name: `Club Orión ${n}`,
    club_section_name: "Conquistadores",
    club_type_name: "Conquistadores",
    local_field_name: "Campo Valle Norte",
    union_name: "Asociación Valle Alto",
    template_name: "Carpeta 2026",
    year_label: "2026",
    folder_status: "submitted",
    total_sections: 7,
    total_evidences: 9,
    submitted_sections_count: 1,
    preapproved_sections_count: 0,
    validated_sections_count: 5,
    rejected_sections_count: 0,
    pending_section_names: [],
    latest_submitted_at: daysAgo(3),
    created_at: null,
    situation: "por_evaluar",
    closable: false,
    closing_date: "2099-01-15",
    minimum_points: 250,
    total_earned_points: 264,
    total_max_points: 500,
    decided_sections_count: 5,
    requires_union_confirmation: true,
    oldest_submitted_at: daysAgo(14),
    missing_required_sections_count: 0,
    closed_at: null,
    ...overrides,
  };
}

const COUNTS = { por_evaluar: 45, en_union: 2, con_el_club: 7, lista_para_cerrar: 1, cerrada: 19 };

function renderQueue(props: { canConfirmUnion?: boolean; readOnly?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="es" messages={messages}>
        <EvidenceFolderQueue
          clubTypes={[]}
          ecclesiasticalYears={[]}
          unions={[]}
          localFields={[]}
          templates={[{ template_id: "t", active: true } as never]}
          rankingConfigs={[]}
          {...props}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  search = "";
  mocks.getEvaluationQueue.mockImplementation(async (params: { situation: string; page: number; limit: number }) => {
    const total = COUNTS[params.situation as keyof typeof COUNTS] ?? 0;
    const count = Math.min(params.limit, Math.max(0, total - (params.page - 1) * params.limit));
    return {
      data: Array.from({ length: count }, (_, i) =>
        item((params.page - 1) * params.limit + i + 1, { situation: params.situation as never }),
      ),
      total,
      page: params.page,
      limit: params.limit,
      counts: COUNTS,
    };
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("EvidenceFolderQueue", () => {
  it("shows the five exclusive tabs with the server counts, from a single request", async () => {
    renderQueue();
    const tabs = await screen.findByRole("tablist", { name: "Situación de las carpetas" });
    await waitFor(() => expect(within(tabs).getByRole("tab", { name: /Por evaluar\s*45/ })).toBeInTheDocument());
    expect(within(tabs).getByRole("tab", { name: /En unión\s*2/ })).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: /Con el club\s*7/ })).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: /Listas para cerrar\s*1/ })).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: /Cerradas\s*19/ })).toBeInTheDocument();
    // One call carries the rows and the counts of every tab.
    expect(mocks.getEvaluationQueue).toHaveBeenCalledTimes(1);
    expect(mocks.getEvaluationQueue).toHaveBeenCalledWith(
      expect.objectContaining({ situation: "por_evaluar", page: 1, limit: 20 }),
    );
  });

  it("pages through the API instead of hiding everything past the first 50", async () => {
    const user = userEvent.setup();
    renderQueue();
    expect(await within(await screen.findByRole("table")).findAllByText("Club Orión 1 · Conquistadores")).not.toHaveLength(0);
    expect(screen.getByText("Página 1 de 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() =>
      expect(mocks.getEvaluationQueue).toHaveBeenCalledWith(
        expect.objectContaining({ situation: "por_evaluar", page: 2, limit: 20 }),
      ),
    );
  });

  it("shows the logo column, the apartados, the points and the deadline of each folder", async () => {
    renderQueue();
    const table = await screen.findByRole("table");
    await within(table).findAllByText("Club Orión 1 · Conquistadores");
    for (const header of ["Carpeta", "Apartados", "Puntos", "Enviada", "Plazo"]) {
      expect(within(table).getByRole("columnheader", { name: header })).toBeInTheDocument();
    }
    const row = screen.getAllByRole("row")[1] as HTMLElement;
    expect(within(row).getByText("5 de 7")).toBeInTheDocument();
    expect(within(row).getByText("1 por evaluar")).toBeInTheDocument();
    expect(within(row).getByText("264")).toBeInTheDocument();
    expect(within(row).getByText(/faltan \d+ d/)).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: /Abrir carpeta/ })).toHaveAttribute(
      "href",
      "/dashboard/clubs/evidence-folders/f1",
    );
  });

  it("marks a folder that has waited 10 days or more, and says how far from the minimum", async () => {
    mocks.getEvaluationQueue.mockResolvedValue({
      data: [
        item(1, { total_earned_points: 126, oldest_submitted_at: new Date(Date.now() - 14 * 86_400_000).toISOString() }),
        item(2, { oldest_submitted_at: new Date(Date.now() - 2 * 86_400_000).toISOString(), latest_submitted_at: null }),
      ],
      total: 2,
      page: 1,
      limit: 20,
      counts: COUNTS,
    });
    renderQueue();
    const table = await screen.findByRole("table");
    await within(table).findAllByText("Club Orión 1 · Conquistadores");
    const rows = screen.getAllByRole("row");
    expect(rows[1]!.querySelector("[data-late]")).not.toBeNull();
    expect(rows[2]!.querySelector("[data-late]")).toBeNull();
    expect(within(rows[1] as HTMLElement).getByText("faltan 124 para el mínimo")).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).queryByText(/para el mínimo/)).not.toBeInTheDocument();
  });

  it("tells «Con el club» cells apart: nothing sent, missing required, rejected", async () => {
    mocks.getEvaluationQueue.mockResolvedValue({
      data: [
        item(1, {
          situation: "con_el_club",
          total_sections: 5,
          validated_sections_count: 0,
          submitted_sections_count: 0,
          preapproved_sections_count: 0,
          decided_sections_count: 0,
          missing_required_sections_count: 3,
          pending_section_names: ["A", "B", "C", "D"],
        }),
        item(2, {
          situation: "con_el_club",
          validated_sections_count: 2,
          submitted_sections_count: 0,
          decided_sections_count: 3,
          rejected_sections_count: 1,
          missing_required_sections_count: 2,
          pending_section_names: ["A", "B", "C"],
        }),
        item(3, {
          situation: "con_el_club",
          validated_sections_count: 2,
          submitted_sections_count: 0,
          decided_sections_count: 3,
          rejected_sections_count: 1,
          missing_required_sections_count: 0,
          pending_section_names: ["Opcional"],
        }),
      ],
      total: 3,
      page: 1,
      limit: 20,
      counts: COUNTS,
    });
    renderQueue();
    await within(await screen.findByRole("table")).findAllByText("Club Orión 1 · Conquistadores");
    const rows = screen.getAllByRole("row");
    expect(within(rows[1] as HTMLElement).getByText("nada enviado")).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText("faltan 2 requeridos · 1 rechazado")).toBeInTheDocument();
    // Optional apartados still PENDING do not count as missing.
    expect(within(rows[3] as HTMLElement).getByText("1 rechazado")).toBeInTheDocument();
  });

  it("states the year and the club deadline in the header, and the closing date of closed folders", async () => {
    search = "tab=cerrada";
    mocks.getEvaluationQueue.mockResolvedValue({
      data: [item(1, { situation: "cerrada", closing_date: "2099-01-15", closed_at: "2099-02-03T12:00:00.000Z" })],
      total: 1,
      page: 1,
      limit: 20,
      counts: COUNTS,
    });
    renderQueue();
    const table = await screen.findByRole("table");
    await within(table).findAllByText("Club Orión 1 · Conquistadores");
    expect(screen.getByText(/Año 2026 · .* · plazo de envío del club: /)).toBeInTheDocument();
    const row = screen.getAllByRole("row")[1] as HTMLElement;
    expect(within(row).getByText("Cerrada")).toBeInTheDocument();
    expect(within(row).getByText(/3 feb/)).toBeInTheDocument();
    expect(within(row).queryByText(/15 ene/)).not.toBeInTheDocument();
  });

  it("opens the folder from anywhere on the row, but not when a link is clicked", async () => {
    const user = userEvent.setup();
    renderQueue();
    await within(await screen.findByRole("table")).findAllByText("Club Orión 1 · Conquistadores");
    const row = screen.getAllByRole("row")[1] as HTMLElement;
    await user.click(within(row).getByText("5 de 7"));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/clubs/evidence-folders/f1");

    mockPush.mockClear();
    await user.click(within(row).getByRole("link", { name: /Abrir carpeta/ }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("opens the union on «En unión» and links with the union focus", async () => {
    renderQueue({ canConfirmUnion: true });
    const table = await screen.findByRole("table");
    await within(table).findAllByText("Club Orión 1 · Conquistadores");
    expect(mocks.getEvaluationQueue).toHaveBeenCalledWith(
      expect.objectContaining({ situation: "en_union", page: 1, limit: 20 }),
    );
    expect(within(table).getAllByRole("link", { name: /Abrir carpeta/ })[0]).toHaveAttribute(
      "href",
      "/dashboard/clubs/evidence-folders/f1?focus=union",
    );
    expect(screen.getByText(/Confirma o rechaza con un motivo/)).toBeInTheDocument();
  });

  it("reads the tab from the URL", async () => {
    search = "tab=cerrada";
    renderQueue();
    await within(await screen.findByRole("table")).findAllByText("Club Orión 1 · Conquistadores");
    expect(mocks.getEvaluationQueue).toHaveBeenCalledWith(
      expect.objectContaining({ situation: "cerrada" }),
    );
  });

  it("shows a failed load as an error with a retry, never as an empty queue", async () => {
    mocks.getEvaluationQueue.mockRejectedValue(new ApiError("Server error", 500, null));
    renderQueue();
    expect(await screen.findByText("No pudimos cargar las carpetas")).toBeInTheDocument();
    expect(screen.queryByText("Ninguna carpeta espera tus puntos.")).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Carpeta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reintentar/ })).toBeInTheDocument();
  });

  it("explains an empty tab honestly", async () => {
    mocks.getEvaluationQueue.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      counts: { ...COUNTS, por_evaluar: 0 },
    });
    renderQueue();
    expect(await screen.findByText("Ninguna carpeta espera tus puntos.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar filtros" })).not.toBeInTheDocument();
  });

  it("tells a read-only viewer there is nothing to act on", async () => {
    renderQueue({ readOnly: true });
    await within(await screen.findByRole("table")).findAllByText("Club Orión 1 · Conquistadores");
    expect(screen.getByText(/Tu rol consulta: sin acciones/)).toBeInTheDocument();
  });
});
