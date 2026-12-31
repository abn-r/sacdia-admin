import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";

const mockReplace = vi.hoisted(() => vi.fn());
const mockPush = vi.hoisted(() => vi.fn());
const search = vi.hoisted(() => ({ value: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, refresh: vi.fn() }),
  usePathname: () => "/dashboard/institutional-certificate-requests",
  useSearchParams: () => new URLSearchParams(search.value),
}));

import { InstitutionalCertificateRequestListPage } from "@/components/institutional-certificate-requests/institutional-certificate-request-list-page";
import {
  approvedRequest,
  counts,
  pendingRequest,
  rejectedRequest,
  secondPending,
} from "@/components/institutional-certificate-requests/institutional-request-fixtures";

const classOptions = [
  { id: 9, name: "Guía Mayor Avanzado" },
  { id: 10, name: "Guía Mayor Instructor" },
];
const fieldOptions = [
  { id: 1, name: "Campo Valle Alto" },
  { id: 2, name: "Campo Río Claro" },
];

type Props = React.ComponentProps<typeof InstitutionalCertificateRequestListPage>;

function renderList(props: Partial<Props> = {}, messages: Record<string, unknown> = es, locale = "es") {
  const requests = props.requests ?? [pendingRequest, secondPending];
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <InstitutionalCertificateRequestListPage
        requests={requests}
        total={props.total ?? requests.length}
        page={1}
        limit={50}
        counts={counts()}
        tab="pending"
        filters={{ q: "", classId: null, fieldId: null }}
        classOptions={classOptions}
        fieldOptions={fieldOptions}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("Validación GM list", () => {
  beforeEach(() => {
    search.value = "";
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it("shows the four tabs with the counts the API sent, and no KPI tiles", () => {
    renderList();
    expect(screen.getByRole("tab", { name: "Por validar 5" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Validados 6" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Rechazados 3" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Todos 14" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /kpi/i })).not.toBeInTheDocument();
  });

  it("sends a tab to the URL keeping the filters and dropping the page", async () => {
    const user = userEvent.setup();
    search.value = "q=ana&class=9&page=3";
    renderList({ filters: { q: "ana", classId: 9, fieldId: null }, page: 3 });
    await user.click(screen.getByRole("tab", { name: /Rechazados/ }));
    expect(mockReplace).toHaveBeenCalledWith(
      "/dashboard/institutional-certificate-requests?q=ana&class=9&tab=rejected",
      { scroll: false },
    );
  });

  it("writes the class, Field and order filters to the URL", async () => {
    const user = userEvent.setup();
    renderList();
    await user.selectOptions(screen.getByLabelText("Clase"), "9");
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/institutional-certificate-requests?class=9", { scroll: false });
    await user.selectOptions(screen.getByLabelText("Campo"), "2");
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/institutional-certificate-requests?field=2", { scroll: false });
    await user.selectOptions(screen.getByLabelText("Ordenar"), "new");
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/institutional-certificate-requests?sort=new", { scroll: false });
    expect(screen.queryByRole("option", { name: "Atrasadas primero" })).not.toBeInTheDocument();
  });

  it("writes the search to the URL after a pause", async () => {
    const user = userEvent.setup();
    renderList();
    await user.type(screen.getByLabelText("Buscar"), "orión");
    await waitFor(() =>
      expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/institutional-certificate-requests?q=ori%C3%B3n", {
        scroll: false,
      }),
    );
  });

  it("lists insignia, person with club and Field, class, date, age against the minimum, attempt and wait", () => {
    renderList();
    const table = screen.getByRole("table", { name: "Solicitudes" });
    for (const header of ["Persona", "Clase", "Certificado del", "Edad ese año", "Intento", "Enviada"]) {
      expect(within(table).getByRole("columnheader", { name: header })).toBeInTheDocument();
    }
    expect(within(table).queryByRole("columnheader", { name: "Estado" })).not.toBeInTheDocument();
    const first = within(table).getByRole("row", { name: "Mateo Herrera Solís, Guía Mayor Avanzado" });
    expect(first).toHaveTextContent("Club Orión · Campo Valle Alto");
    expect(first).toHaveTextContent("23 · mín. 18");
    expect(first).toHaveTextContent("Primero");
    expect(first).toHaveTextContent("Hace 9 d");
    expect(within(first).getByRole("img", { name: "Guía Mayor Avanzado" })).toBeInTheDocument();
    const second = within(table).getByRole("row", { name: "Lucía Montoya Vega, Guía Mayor Instructor" });
    expect(second).toHaveTextContent("2.º intento");
    expect(second).toHaveTextContent("Ayer");
    // Waiting a week or more reads in the warning colour.
    expect(first.querySelector("[data-late], .text-warning")).not.toBeNull();
  });

  it("shows the state column only in Todos, and the decision date in the resolved tabs", () => {
    const { unmount } = renderList({ tab: "all", requests: [pendingRequest, approvedRequest, rejectedRequest] });
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Estado" })).toBeInTheDocument();
    expect(within(table).getByText("Validado")).toBeInTheDocument();
    expect(within(table).getByText("Rechazado")).toBeInTheDocument();
    expect(within(table).getByText("Por validar")).toBeInTheDocument();
    unmount();

    renderList({ tab: "rejected", requests: [rejectedRequest] });
    const resolved = screen.getByRole("table");
    expect(within(resolved).getByRole("columnheader", { name: "Decidido" })).toBeInTheDocument();
    expect(within(resolved).queryByRole("columnheader", { name: "Estado" })).not.toBeInTheDocument();
    expect(within(resolved).getAllByRole("row")[1]).toHaveTextContent(/dic/i);
  });

  it("operates by keyboard: the row takes focus and Enter opens the request", async () => {
    const user = userEvent.setup();
    renderList();
    const row = screen.getByRole("row", { name: "Mateo Herrera Solís, Guía Mayor Avanzado" });
    expect(row).toHaveAttribute("tabindex", "0");
    row.focus();
    await user.keyboard("{Enter}");
    expect(mockPush).toHaveBeenCalledWith(
      "/dashboard/institutional-certificate-requests/11111111-1111-1111-1111-111111111111",
    );
    mockPush.mockClear();
    await user.click(within(row).getByText("23 · mín. 18"));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("links the name to the request and keeps a stacked list for the phone", () => {
    renderList();
    const links = screen.getAllByRole("link", { name: /Mateo Herrera Solís/ });
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      expect(link).toHaveAttribute(
        "href",
        "/dashboard/institutional-certificate-requests/11111111-1111-1111-1111-111111111111",
      );
    }
    const phone = screen.getAllByRole("list", { name: "Solicitudes" })[0] as HTMLElement;
    expect(phone).toHaveTextContent("Club Orión · 23 años en 2018");
  });

  it("explains the GM-02 and GM-03 note", () => {
    renderList();
    expect(
      screen.getByText(/ya no se cursan en SACDIA\. Validar deja constancia del certificado; no inscribe a la clase ni crea una investidura\./),
    ).toBeInTheDocument();
  });

  it("says nothing is waiting in the first tab and what the other tabs hold", () => {
    const { unmount } = renderList({ requests: [], total: 0, counts: counts({ PENDING_REVIEW: 0 }) });
    expect(screen.getByText("Nada por validar")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    unmount();

    renderList({ tab: "approved", requests: [], total: 0 });
    expect(screen.getByText("Ninguna solicitud en esta pestaña")).toBeInTheDocument();
  });

  it("says no request has arrived when there is nothing at all", () => {
    renderList({ requests: [], total: 0, counts: counts({ PENDING_REVIEW: 0, APPROVED: 0, REJECTED: 0 }) });
    expect(screen.getByText("Todavía no llega ninguna solicitud")).toBeInTheDocument();
  });

  it("offers to clear the filters when they leave nothing, and clears them", async () => {
    const user = userEvent.setup();
    search.value = "q=zzz&class=9&field=2";
    renderList({ requests: [], total: 0, filters: { q: "zzz", classId: 9, fieldId: 2 } });
    expect(screen.getByText("Nada coincide con la búsqueda")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/institutional-certificate-requests", { scroll: false });
  });

  it("shows the total of the filtered list", () => {
    renderList({ total: 1, requests: [pendingRequest] });
    expect(screen.getByText("1 solicitud")).toBeInTheDocument();
  });

  it("renders in the active locale", () => {
    renderList({}, en, "en");
    expect(screen.getByRole("tab", { name: "To validate 5" })).toBeInTheDocument();
    expect(screen.getByLabelText("Class")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Age that year" })).toBeInTheDocument();
  });
});
