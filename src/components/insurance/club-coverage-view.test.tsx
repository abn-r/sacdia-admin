import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type {
  ClubInsuranceOverview,
  ClubInsuranceSection,
  InsuranceCounts,
  InsurancePerson,
} from "@/lib/api/insurance-coverage";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/insurance/clubs/10",
  useSearchParams: () => new URLSearchParams(),
}));

import { ClubCoverageView } from "@/components/insurance/club-coverage-view";
import { TooltipProvider } from "@/components/ui/tooltip";

const YEAR = { ecclesiastical_year_id: 7, label: "2026-2027", start_date: "2026-08-01", end_date: "2027-07-31" };

function counts(over: Partial<InsuranceCounts> = {}): InsuranceCounts {
  return { total: 0, covered: 0, uninsured: 0, in_order: 0, in_review: 0, proof_rejected: 0, free: 0, ...over };
}

function person(id: string, name: string, over: Partial<InsurancePerson> = {}): InsurancePerson {
  return {
    user_id: id,
    name,
    picture: null,
    role_label: "Miembro",
    is_staff: false,
    status: "uninsured",
    coverage: null,
    active_order: null,
    ...over,
  };
}

const COVERED_LATE = person("p-late", "Lucía Paz", {
  status: "covered",
  coverage: {
    source: "paid_here",
    paid_in_section_name: null,
    paid_in_club_name: null,
    order_folio: "SEG-0001",
    approved_at: "2026-11-02",
    valid_until: "2027-07-31",
    reassigned_from_name: null,
    reassigned_by_name: null,
    reassigned_at: null,
    classification: "EXTRAORDINARY",
  },
});
const IN_REVIEW = person("p-review", "Iván Soto", {
  status: "in_review",
  active_order: { order_id: "ord-9", folio: "SEG-0009", status: "PROOF_SUBMITTED", expires_at: null, proof_submitted_at: "2026-12-01T10:00:00Z" },
});
const UNINSURED = person("p-none", "Mateo Herrera", { is_staff: true, role_label: "Consejero" });

function section(id: number, name: string, people: InsurancePerson[], over: Partial<ClubInsuranceSection> = {}): ClubInsuranceSection {
  const c = counts({ total: people.length });
  for (const p of people) {
    if (p.status === "covered") c.covered += 1;
    else if (p.status === "uninsured") c.uninsured += 1;
    else if (p.status === "in_order") c.in_order += 1;
    else if (p.status === "in_review") c.in_review += 1;
    else c.proof_rejected += 1;
  }
  return {
    club_section_id: id,
    club_type_id: id,
    club_type_name: name,
    cycle: { insurance_cycle_config_id: 1, unit_cost: "350.00", purchase_deadline: "2027-02-28", currency: "MXN" },
    counts: c,
    people,
    ...over,
  };
}

function overview(over: Partial<ClubInsuranceOverview> = {}): ClubInsuranceOverview {
  return {
    club: { club_id: 10, name: "Orión", church_name: "Iglesia Central", local_field: { local_field_id: 1, name: "Campo Norte" } },
    year: YEAR,
    counts: counts({ total: 4, covered: 2, uninsured: 1, in_review: 1 }),
    sections: [
      section(100, "Conquistadores", [UNINSURED, IN_REVIEW, COVERED_LATE]),
      section(101, "Aventureros", [person("p-ok", "Ana Ruiz", { status: "covered", coverage: { ...COVERED_LATE.coverage!, classification: "ORDINARY" } })]),
    ],
    free_coverages: [],
    reassignments: [],
    ...over,
  };
}

function renderView(props: Partial<React.ComponentProps<typeof ClubCoverageView>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      <TooltipProvider>
        <ClubCoverageView overview={overview()} viewer={null} canReviewOrders={false} {...props} />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );
}

const group = (id: number) => screen.getByTestId(`coverage-section-${id}`);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T15:00:00Z"));
  window.history.replaceState(null, "", "/dashboard/insurance/clubs/10");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ClubCoverageView", () => {
  it("heads the page with the club, its field and church, and the breadcrumb", () => {
    renderView();
    expect(screen.getByRole("heading", { level: 1, name: "Orión" })).toBeTruthy();
    expect(screen.getByText("Campo Norte · Iglesia Central")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cobertura" }).getAttribute("href")).toBe("/dashboard/insurance");
  });

  it("folds a section with nothing pending and unfolds it on demand", () => {
    renderView();
    const pending = within(group(100)).getByRole("button", { expanded: true });
    expect(pending.textContent).toContain("Conquistadores");
    const done = within(group(101)).getByRole("button", { expanded: false });
    expect(within(group(101)).queryByRole("table")).toBeNull();
    fireEvent.click(done);
    expect(within(group(101)).getByRole("button", { expanded: true })).toBeTruthy();
    expect(within(group(101)).getByRole("table")).toBeTruthy();
  });

  it("filters by state with counts and shows how many match per section", () => {
    renderView();
    const chips = screen.getByRole("radiogroup", { name: "Filtrar por estado" });
    expect(within(chips).getByRole("radio", { name: "Todas 4" })).toBeTruthy();
    fireEvent.click(within(chips).getByRole("radio", { name: "Con seguro 2" }));
    expect(within(group(100)).queryByRole("button", { expanded: true })).toBeNull();
    expect(within(group(100)).getByText("1 coincide")).toBeTruthy();
    expect(within(group(101)).getByText("1 coincide")).toBeTruthy();
    expect(within(group(100)).queryByText("Mateo Herrera")).toBeNull();
  });

  it("searches a person in the club and says when nobody matches", () => {
    renderView();
    const box = screen.getByRole("searchbox", { name: "Buscar persona en Orión" });
    fireEvent.change(box, { target: { value: "ivan" } });
    expect(screen.queryByTestId("coverage-section-101")).toBeNull();
    expect(within(group(100)).getAllByText("Iván Soto").length).toBeGreaterThan(0);
    fireEvent.change(box, { target: { value: "zzz" } });
    expect(screen.getByText("Nadie se llama así en Orión.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Quitar filtros" })[0]);
    expect(group(101)).toBeTruthy();
  });

  it("marks the directiva and explains each state in the table", () => {
    renderView();
    const row = screen.getByTestId("coverage-person-p-none");
    expect(within(row).getByText("Directiva")).toBeTruthy();
    expect(within(row).getByText("No está en ninguna orden")).toBeTruthy();
    expect(within(screen.getByTestId("coverage-person-p-review")).getByText("10 días en revisión")).toBeTruthy();
  });

  it("opens the sheet of a covered person paid after the deadline", () => {
    renderView();
    fireEvent.click(screen.getAllByRole("button", { name: "Lucía Paz, Con seguro" })[0]);
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Pagado fuera de plazo")).toBeTruthy();
    expect(within(sheet).getByText("SEG-0001")).toBeTruthy();
    expect(within(sheet).queryByRole("link", { name: /Órdenes de pago/ })).toBeNull();
    expect(window.location.search).toBe("?person=p-late");
  });

  it("counts review days and gates the order link", () => {
    renderView();
    fireEvent.click(screen.getAllByRole("button", { name: "Iván Soto, En revisión" })[0]);
    let sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("10 días en revisión")).toBeTruthy();
    expect(within(sheet).queryByRole("link", { name: "Abrir en Órdenes de pago" })).toBeNull();
    expect(within(sheet).getByText("Las revisa el Campo local que cobra cada orden.")).toBeTruthy();
    cleanup();

    renderView({ canReviewOrders: true });
    fireEvent.click(screen.getAllByRole("button", { name: "Iván Soto, En revisión" })[0]);
    sheet = screen.getByRole("dialog");
    expect(within(sheet).getByRole("link", { name: "Abrir en Órdenes de pago" }).getAttribute("href")).toBe(
      "/dashboard/payment-orders?orderId=ord-9",
    );
  });

  it("tells an uninsured person's directiva what to do", () => {
    renderView();
    fireEvent.click(screen.getAllByRole("button", { name: "Mateo Herrera, Sin seguro" })[0]);
    expect(within(screen.getByRole("dialog")).getByText(/La directiva de la sección lo incluye en una orden/)).toBeTruthy();
  });

  it("opens ?person= on load, unfolding its section", () => {
    renderView({ initialPersonId: "p-ok" });
    // The open sheet hides the page from the accessibility tree.
    expect(within(group(101)).getByRole("button", { expanded: true, hidden: true })).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText("Ana Ruiz")).toBeTruthy();
  });

  it("shows the rail's empty texts", () => {
    renderView();
    const rail = screen.getByTestId("coverage-club-rail");
    expect(within(rail).getByText(/Ninguno\. Cuando alguien con seguro deja el club/)).toBeTruthy();
    expect(within(rail).getByText("Sin reasignaciones en 2026-2027.")).toBeTruthy();
  });

  it("warns inside a section without a price, with Configuración for who configures", () => {
    const noPrice = overview({ sections: [section(100, "Conquistadores", [UNINSURED], { cycle: null })] });
    renderView({
      overview: noPrice,
      viewer: { can_configure: true, config_local_field_id: 1, can_choose_config_field: false },
    });
    expect(within(group(100)).getByText(/no ha fijado el precio de Conquistadores/)).toBeTruthy();
    expect(within(group(100)).getByRole("link", { name: /Fijar el precio/ }).getAttribute("href")).toBe(
      "/dashboard/insurance/config",
    );
  });

  it("says when the club has nobody and when there is no year", () => {
    renderView({ overview: overview({ counts: counts(), sections: [section(100, "Conquistadores", [])] }) });
    expect(screen.getByText("Orión no tiene personas activas en 2026-2027.")).toBeTruthy();
    cleanup();
    renderView({ overview: overview({ year: null }) });
    expect(screen.getByText("No hay año eclesiástico activo.")).toBeTruthy();
  });
});
