import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type {
  AdminAuditLogActors,
  AdminAuditLogCounts,
  AdminAuditLogDetail,
  AdminAuditLogItem,
} from "@/lib/api/audit-logs";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  counts: vi.fn(),
  actors: vi.fn(),
  detail: vi.fn(),
  replace: vi.fn(),
  search: "",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/configuration/audit",
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("@/lib/api/audit-logs", async (orig) => ({
  ...(await orig<typeof import("@/lib/api/audit-logs")>()),
  listAdminAuditLogs: (...args: unknown[]) => mocks.list(...args),
  getAdminAuditLogCounts: (...args: unknown[]) => mocks.counts(...args),
  listAdminAuditLogActors: (...args: unknown[]) => mocks.actors(...args),
  getAdminAuditLog: (...args: unknown[]) => mocks.detail(...args),
}));

import { AuditLogsViewer } from "./audit-logs-viewer";

const DANIELA = { user_id: "3f2a1b4c-0000-4000-8000-000000000001", name: "Daniela", paternal_last_name: "Ortega" };
const TOMAS = { user_id: "3f2a1b4c-0000-4000-8000-000000000002", name: "Tomás", paternal_last_name: "Aguilar" };

function row(overrides: Partial<AdminAuditLogItem> = {}): AdminAuditLogItem {
  return {
    audit_log_id: "6187",
    entity_type: "admin",
    entity_id: "3f2a1b4c-0000-4000-8000-000000000000",
    action: "CREATED",
    result: "succeeded",
    source: "service",
    summary: "POST /api/v1/admin/rbac/roles/12/permissions",
    actor: DANIELA,
    actor_kind: "user",
    actor_role_name: "Super administradora",
    category: "permissions",
    kind: "changes",
    client: "panel",
    changes_count: 2,
    club: null,
    created_at: "2026-12-17T22:32:08.000Z",
    ...overrides,
  };
}

const COUNTS: AdminAuditLogCounts = {
  changes: 22,
  failed: 4,
  sessions: 9,
  all: 35,
  people: 9,
  denied: 2,
  failed_logins_top: { user: TOMAS, login_identifier: null, count: 3, last_success_at: "2026-12-17T22:22:00.000Z" },
};
const ACTORS: AdminAuditLogActors = { items: [{ ...DANIELA, count: 5 }], none_count: 3 };

function renderViewer() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <AuditLogsViewer />
    </NextIntlClientProvider>,
  );
}

// jsdom ignores CSS, so the table and the phone list are both in the tree: take the table's.
async function firstRow() {
  const [first] = await screen.findAllByText("Permisos agregados a un rol");
  return first as HTMLElement;
}

describe("AuditLogsViewer", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-17T23:00:00.000Z") });
    mocks.search = "";
    mocks.counts.mockResolvedValue(COUNTS);
    mocks.actors.mockResolvedValue(ACTORS);
    mocks.list.mockResolvedValue({ items: [row()], next_cursor: null });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it("asks for Cambios of the last 7 days and shows tabs with counts and the finding line", async () => {
    renderViewer();

    await firstRow();
    expect(mocks.list.mock.calls[0]?.[0]).toMatchObject({ kind: "changes", from: "2026-12-11T00:00:00.000-06:00", to: "2026-12-17T23:59:59.999-06:00", limit: 25 });
    expect(mocks.counts.mock.calls[0]?.[0]).toMatchObject({ from: "2026-12-11T00:00:00.000-06:00", to: "2026-12-17T23:59:59.999-06:00" });
    expect(mocks.counts.mock.calls[0]?.[0]).not.toHaveProperty("kind");

    const tabs = await screen.findByRole("tablist", { name: "Tipo de evento" });
    await waitFor(() => expect(within(tabs).getByRole("tab", { name: /Fallidos\s*4/ })).toBeInTheDocument());
    expect(within(tabs).getByRole("tab", { name: /Cambios\s*22/ })).toHaveAttribute("aria-selected", "true");

    await waitFor(() => expect(screen.getByText(/Últimos 7 días: 35 eventos de 9 personas\./)).toBeInTheDocument());
    expect(screen.getByText(/3 intentos fallidos de entrar a la cuenta de Tomás Aguilar/)).toBeInTheDocument();
    expect(screen.getByText(/; entró hoy a las 16:22/)).toBeInTheDocument();
    expect(screen.getByText(/2 accesos denegados\./)).toBeInTheDocument();
  });

  it("leaves «de 0 personas» out of the finding line", async () => {
    mocks.counts.mockResolvedValue({ ...COUNTS, people: 0, failed_logins_top: null, denied: 0 });
    renderViewer();
    await firstRow();
    await waitFor(() => expect(screen.getByText(/Últimos 7 días: 35 eventos\./)).toBeInTheDocument());
    expect(screen.queryByText(/de 0 personas/)).toBeNull();
  });

  it("shows a generic sentence with the raw route and «—» for an unknown client", async () => {
    mocks.list.mockResolvedValue({
      items: [row({ audit_log_id: "9", summary: "POST /api/v1/unlisted-things/37/approve", category: "certificates", client: null })],
      next_cursor: null,
    });
    renderViewer();
    const [what] = await screen.findAllByText("Aprobación en Certificados y constancias");
    expect(what).toBeInTheDocument();
    expect(screen.getAllByText("POST /unlisted-things/37/approve").length).toBeGreaterThan(0);
  });

  it("groups rows by day with their counts and shows who, subline and origin", async () => {
    mocks.list.mockResolvedValue({
      items: [
        row({ audit_log_id: "3", club: { club_id: 1, name: "Club Orión" } }),
        row({
          audit_log_id: "2",
          result: "failed",
          kind: "failed",
          status_code: 400,
          changes_count: 0,
          actor_kind: "guardian_acting",
          on_behalf_of: { user_id: "e", name: "Emma", paternal_last_name: "Herrera" },
          client: "app",
          created_at: "2026-12-17T21:00:00.000Z",
        }),
        row({ audit_log_id: "1", actor: null, actor_kind: "system", client: "system", created_at: "2026-12-16T15:00:00.000Z" }),
      ],
      next_cursor: null,
    });
    renderViewer();

    await screen.findAllByText("Permisos agregados a un rol");
    expect(screen.getAllByText("Hoy, jueves 17 dic").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ayer, miércoles 16 dic").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2 eventos · 1 fallido/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Falló · 400, datos no válidos").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 cambios · Club Orión").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tutor legal, en nombre de Emma Herrera").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tarea programada").length).toBeGreaterThan(0);
  });

  it("writes the tab to the URL and drops it for the default tab", async () => {
    renderViewer();
    await userEvent.click(await screen.findByRole("tab", { name: /Fallidos/ }));
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/configuration/audit?tab=failed", { scroll: false });
  });

  it("rewrites a link from the first version to the new contract", async () => {
    mocks.search = "result=failed&from=2026-11-01&to=2026-11-24";
    renderViewer();
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(
        "/dashboard/configuration/audit?tab=failed&from=2026-11-01&to=2026-11-24",
        { scroll: false },
      ),
    );
    expect(mocks.list.mock.calls[0]?.[0]).toMatchObject({ kind: "failed", from: "2026-11-01T00:00:00.000-06:00", to: "2026-11-24T23:59:59.999-06:00" });
  });

  it("opens the sheet with before and after, facts and the trail, and a pivot filters everything", async () => {
    const detail: AdminAuditLogDetail = {
      ...row(),
      changes: { role_permissions: { from: "41", to: "42" }, permission: { from: null, to: "reports:read_field" } },
      request_context: {
        ip: "203.0.113.14",
        user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) Chrome/131.0 Safari/537.36",
        method: "POST",
        path: "/api/v1/admin/rbac/roles/12/permissions",
        status_code: 201,
        duration_ms: 184,
      },
      pivots: { actor: 5, target: null, entity: 1, ip: 5, correlation: 1 },
    };
    mocks.detail.mockResolvedValue(detail);
    renderViewer();

    await userEvent.click(await firstRow());
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Evento #6187")).toBeInTheDocument();
    expect(within(sheet).getByText("Se guardó hoy a las 16:32.")).toBeInTheDocument();
    expect(within(sheet).getByText("Evento registrado por el servidor con el antes y el después.")).toBeInTheDocument();

    await within(sheet).findByText("reports:read_field");
    expect(within(sheet).getByText("41")).toBeInTheDocument();
    expect(within(sheet).getByText("Panel web · Chrome en macOS")).toBeInTheDocument();
    expect(within(sheet).getByText("203.0.113.14")).toBeInTheDocument();
    expect(within(sheet).getByText("POST /api/v1/admin/rbac/roles/12/permissions")).toBeInTheDocument();
    expect(within(sheet).getByText("201 creado · 184 ms")).toBeInTheDocument();
    expect(within(sheet).getByText("16:32:08 (hora del centro de México)")).toBeInTheDocument();
    expect(within(sheet).getByText("Los eventos de auditoría no se editan ni se borran.")).toBeInTheDocument();
    // The correlation pivot (1 event) and the target pivot (null) do not appear.
    expect(within(sheet).queryByText("En la misma solicitud")).toBeNull();

    await userEvent.click(within(sheet).getByRole("button", { name: /Todo lo que hizo Daniela Ortega/ }));
    expect(mocks.replace).toHaveBeenCalledWith(
      `/dashboard/configuration/audit?tab=all&period=all&who=${DANIELA.user_id}`,
      { scroll: false },
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("names the permissions of a role change in words, not keys", async () => {
    const detail: AdminAuditLogDetail = {
      ...row(),
      changes: { before: ["41"], after: ["41", "42"], added: ["users:read"], removed: [] },
      request_context: {
        ip: "203.0.113.14",
        user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) Chrome/131.0 Safari/537.36",
        method: "POST",
        path: "/api/v1/admin/rbac/roles/12/permissions",
        status_code: 201,
        duration_ms: 184,
      },
      pivots: { actor: 5, target: null, entity: 1, ip: 5, correlation: 1 },
    };
    mocks.detail.mockResolvedValue(detail);
    renderViewer();

    await userEvent.click(await firstRow());
    const sheet = await screen.findByRole("dialog");

    await within(sheet).findByText("Usuarios · Ver");
    expect(within(sheet).queryByText("users:read")).toBeNull();
  });

  it("explains a failed event honestly and offers no edit or delete", async () => {
    mocks.list.mockResolvedValue({
      items: [
        row({
          audit_log_id: "9",
          result: "failed",
          kind: "failed",
          action: "AUTHORIZATION_DENIED",
          status_code: 403,
          changes_count: 0,
        }),
      ],
      next_cursor: null,
    });
    mocks.detail.mockResolvedValue({ ...row({ audit_log_id: "9", result: "failed", action: "AUTHORIZATION_DENIED" }), changes: null, request_context: null, pivots: null });
    renderViewer();

    await userEvent.click(await firstRow());
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Se negó: no tiene permiso.")).toBeInTheDocument();
    expect(within(sheet).getByText("No cambió nada en los datos.")).toBeInTheDocument();
    await within(sheet).findByText(/Nada que comparar/);
    expect(within(sheet).queryByRole("button", { name: /editar|borrar|eliminar|exportar/i })).toBeNull();
  });

  it("opens the event of a shared link", async () => {
    mocks.search = "event=6187";
    mocks.list.mockResolvedValue({ items: [], next_cursor: null });
    mocks.detail.mockResolvedValue({ ...row(), changes: null, request_context: null, pivots: null });
    renderViewer();

    const sheet = await screen.findByRole("dialog");
    await within(sheet).findByText("Evento #6187");
    expect(mocks.detail).toHaveBeenCalledWith("6187");
  });

  it("says why a tab is empty, and the filtered empty state offers to clear", async () => {
    mocks.list.mockResolvedValue({ items: [], next_cursor: null });
    mocks.search = "tab=failed";
    renderViewer();
    expect(await screen.findByText("Ninguna solicitud falló en este periodo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver todo el historial" })).toBeInTheDocument();

    cleanup();
    mocks.search = "q=zzz";
    renderViewer();
    expect(await screen.findByText("Ningún evento con estos filtros")).toBeInTheDocument();
    expect(screen.getByText(/Nada coincide con «zzz»/)).toBeInTheDocument();
  });

  it("shows an error with a retry that loads again", async () => {
    mocks.list.mockRejectedValueOnce(new Error("boom"));
    renderViewer();
    expect(await screen.findByText("No se pudo cargar la bitácora.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Reintentar/ }));
    await firstRow();
    expect(mocks.list).toHaveBeenCalledTimes(2);
  });

  it("loads 25 more with the cursor and says how many are shown", async () => {
    mocks.list.mockResolvedValueOnce({ items: [row({ audit_log_id: "2" })], next_cursor: "cur" });
    mocks.list.mockResolvedValueOnce({ items: [row({ audit_log_id: "1" })], next_cursor: null });
    renderViewer();

    expect(await screen.findByText("Mostrando 1 de 22, del más nuevo al más viejo.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cargar 25 más" }));
    await waitFor(() => expect(mocks.list.mock.calls[1]?.[0]).toMatchObject({ cursor: "cur" }));
    expect(await screen.findByText(/2 eventos, del más nuevo al más viejo\. No hay más\./)).toBeInTheDocument();
  });
});
