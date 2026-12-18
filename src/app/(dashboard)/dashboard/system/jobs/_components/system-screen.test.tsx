/**
 * Sistema, V2 «Lo que falla primero»: what needs someone first, the 24 tasks with
 * filters, queues and services in the rail, the history at the end. Rendered with
 * the real Spanish messages (a missing key or a broken ICU message throws), and
 * the write controls checked per role: super admin gets them, admin and
 * assistant-admin get a lock note instead.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "../../../../../../../messages/es.json";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";
import type { AuthUser } from "@/lib/auth/types";
import type {
  CronAlertsPage,
  CronHistoryPage,
  CronJobDefinition,
  CronJobStats,
  CronRecentRun,
  CronRunsSummary,
  HealthDetails,
  JobsOverview,
} from "@/lib/api/analytics";
import type { Block } from "@/lib/system/system-model";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  user: null as AuthUser | null,
  refresh: vi.fn(),
  push: vi.fn(),
  retryJob: vi.fn(),
  runCronJob: vi.fn(),
  resolveCronAlert: vi.fn(),
  getCronRunsHistory: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: mocks.user, isLoading: false, refresh: async () => {} }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, push: mocks.push }),
  usePathname: () => "/dashboard/system/jobs",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError, info: mocks.toastInfo },
}));

vi.mock("@/lib/api/analytics", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/analytics")>();
  return {
    ...original,
    retryJob: (...a: unknown[]) => mocks.retryJob(...a),
    runCronJob: (...a: unknown[]) => mocks.runCronJob(...a),
    resolveCronAlert: (...a: unknown[]) => mocks.resolveCronAlert(...a),
    getCronRunsHistory: (...a: unknown[]) => mocks.getCronRunsHistory(...a),
  };
});

import { SystemScreen, type SystemScreenProps } from "./system-screen";

const SUPER_ADMIN = buildAuthUser({ id: "sa-1", email: "mateo@example.com", roles: ["super-admin"] });
const ADMIN = buildAuthUser({ id: "a-1", email: "rebeca@example.com", roles: ["admin"] });
const ASSISTANT = buildAuthUser({ id: "as-1", email: "ivan@example.com", roles: ["assistant-admin"] });

// Thursday 17 Dec 2026, 10:42 in Mexico City.
const NOW = "2026-12-17T16:42:00.000Z";

function def(job_name: string, schedule: string, time_zone: string | null = "UTC"): CronJobDefinition {
  return { job_name, schedule, time_zone, runnable: true, description: "backend", next_run_at: "2026-12-18T15:00:00.000Z" };
}

function run(job_name: string, status: string, started_at: string, error: string | null = null): CronRecentRun {
  return {
    job_name,
    run_id: 7,
    started_at,
    ended_at: null,
    status,
    duration_ms: 400,
    items_processed: null,
    error_message: error,
    trigger: "scheduled",
    triggered_by: null,
  };
}

function stat(job_name: string, extra: Partial<CronJobStats> = {}): CronJobStats {
  return {
    job_name,
    avg_duration_ms_30d: null,
    failure_rate_7d: null,
    last_success: null,
    last_failure: null,
    total_runs_7d: 7,
    failures_7d: 0,
    consecutive_failures: 0,
    ...extra,
  };
}

const CATALOG: CronJobDefinition[] = [
  def("activities-reminder", "*/15 * * * *"),
  def("monthly-reports-reminders", "0 9 * * *", "America/Mexico_City"),
  def("data-export-cleanup", "0 4 * * *"),
  def("rankings-recalculate", "0 2 * * *"),
  def("quarterly-reports-auto-generate", "0 3 * * *"),
  def("cron-alert-check", "5,20,35,50 * * * *", null),
];

const RUNS: CronRunsSummary = {
  recent: [
    run("activities-reminder", "completed", "2026-12-17T16:30:00.000Z"),
    run("monthly-reports-reminders", "failed", "2026-12-17T15:00:00.000Z", "No se pudo leer la lista de secciones."),
    run("data-export-cleanup", "completed", "2026-12-17T04:00:00.000Z"),
    run("rankings-recalculate", "completed", "2026-12-17T02:00:00.000Z"),
    run("quarterly-reports-auto-generate", "completed", "2026-12-17T03:00:00.000Z"),
    run("cron-alert-check", "completed", "2026-12-17T16:35:00.000Z"),
  ],
  stats: [
    stat("activities-reminder", { total_runs_7d: 672 }),
    stat("monthly-reports-reminders", { failures_7d: 3, consecutive_failures: 3 }),
    stat("data-export-cleanup"),
    stat("rankings-recalculate"),
    stat("quarterly-reports-auto-generate", { failures_7d: 1 }),
    stat("cron-alert-check", { total_runs_7d: 672 }),
  ],
};

const OVERVIEW: JobsOverview = {
  queues: [
    { name: "notifications", waiting: 0, active: 0, completed: 100, failed: 1, delayed: 0, paused: 0 },
    { name: "emails", waiting: 2, active: 0, completed: 61, failed: 2, delayed: 1, paused: 0 },
    { name: "achievements", waiting: 0, active: 0, completed: 5, failed: 0, delayed: 0, paused: 0 },
    { name: "background-jobs", waiting: 0, active: 1, completed: 37, failed: 0, delayed: 0, paused: 0 },
    { name: "master-honors", waiting: 0, active: 0, completed: 12, failed: 0, delayed: 0, paused: 0 },
    { name: "certificate-import-ocr", waiting: 0, active: 0, completed: 9, failed: 0, delayed: 0, paused: 0 },
  ],
  recent_failed: [
    { job_id: "n-1", queue: "notifications", name: "send-to-user", failed_reason: "El token ya no es válido.", attempts: 3, timestamp: "2026-12-17T15:47:00.000Z" },
    { job_id: "e-1", queue: "emails", name: "email.password-reset", failed_reason: "Tope diario de correos.", attempts: 3, timestamp: "2026-12-17T04:14:00.000Z" },
    { job_id: "e-2", queue: "emails", name: "email.password-reset", failed_reason: "Tope diario de correos.", attempts: 3, timestamp: "2026-12-17T04:20:00.000Z" },
  ],
};

const ALERTS: CronAlertsPage = {
  total: 1,
  page: 1,
  limit: 50,
  items: [
    {
      id: 40,
      job_name: "quarterly-reports-auto-generate",
      condition: "duration",
      details: { conditionDetail: "Last run took 432000 ms (threshold: 300000 ms)" },
      alerted_at: "2026-12-16T21:20:00.000Z",
      resolved_at: null,
    },
  ],
};

// Three open «failure_rate» alerts of one task (re-sent every 6 h) and one «duration» alert.
const GROUPED_ALERTS: CronAlertsPage = {
  total: 4,
  page: 1,
  limit: 50,
  items: [
    { id: 60, job_name: "rankings-recalculate", condition: "failure_rate", details: { conditionDetail: "Failure rate is high (2/2 runs failed in the last 24h)" }, alerted_at: "2026-05-04T12:00:00.000Z", resolved_at: null },
    { id: 62, job_name: "rankings-recalculate", condition: "failure_rate", details: { conditionDetail: "Failure rate is high (1/1 runs failed in the last 24h)" }, alerted_at: "2026-12-16T22:00:00.000Z", resolved_at: null },
    { id: 61, job_name: "rankings-recalculate", condition: "failure_rate", details: { conditionDetail: "Failure rate is high (2/2 runs failed in the last 24h)" }, alerted_at: "2026-06-10T12:00:00.000Z", resolved_at: null },
    { ...ALERTS.items[0]! },
  ],
};

const HEALTH: HealthDetails = {
  status: "ok",
  timestamp: NOW,
  uptime: 3 * 86_400 + 14 * 3600,
  dependencies: {
    database: { ok: true },
    cache: { ok: true },
    fcm: { configured: true, initialized: true },
    sentry: { configured: false },
  },
};

const HISTORY: CronHistoryPage = {
  total: 23,
  page: 1,
  limit: 10,
  items: [
    {
      run_id: 501,
      job_name: "monthly-reports-reminders",
      started_at: "2026-12-17T15:00:00.000Z",
      ended_at: null,
      duration_ms: 30_000,
      status: "failed",
      items_processed: null,
      error_message: "No se pudo leer la lista de secciones.",
      metadata: { trigger: "scheduled" },
    },
  ],
};

const ok = <T,>(data: T): Block<T> => ({ ok: true, data });
const fail = <T,>(): Block<T> => ({ ok: false, error: { kind: "error", detail: { code: 500 } } });

function props(overrides: Partial<SystemScreenProps> = {}): SystemScreenProps {
  return {
    now: NOW,
    overview: ok(OVERVIEW),
    runs: ok(RUNS),
    catalog: ok(CATALOG),
    alerts: ok(ALERTS),
    health: ok(HEALTH),
    history: ok(HISTORY),
    filters: { page: 1 },
    ...overrides,
  };
}

function renderScreen(user: AuthUser, overrides: Partial<SystemScreenProps> = {}) {
  mocks.user = user;
  return render(
    <NextIntlClientProvider
      locale="es"
      messages={esMessages}
      timeZone="America/Mexico_City"
      onError={(error) => {
        throw error;
      }}
    >
      <SystemScreen {...props(overrides)} />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mocks.refresh.mockReset();
  mocks.push.mockReset();
  mocks.retryJob.mockReset().mockResolvedValue(undefined);
  mocks.runCronJob.mockReset().mockResolvedValue({ enqueued: false, status: "completed", items_processed: 3 });
  mocks.resolveCronAlert.mockReset().mockResolvedValue(undefined);
  mocks.getCronRunsHistory.mockReset().mockResolvedValue({ total: 0, page: 1, limit: 8, items: [] });
  mocks.toastSuccess.mockReset();
  mocks.toastError.mockReset();
  mocks.toastInfo.mockReset();
});

afterEach(() => cleanup());

const taskRow = (name: string) => document.querySelector(`tr[data-job="${name}"]`) as HTMLElement;

describe("the page", () => {
  it("says what fails in the header and lists what needs attention in order", () => {
    renderScreen(SUPER_ADMIN);
    expect(screen.getByRole("heading", { level: 1, name: "Sistema" })).toBeInTheDocument();
    expect(screen.getByText(/1 tarea programada falla, 3 trabajos fallidos en 2 colas y 1 aviso abierto\./)).toBeInTheDocument();
    expect(screen.getByText(/lleva 3 fallos seguidos/)).toBeInTheDocument();

    const panel = screen.getByRole("region", { name: "Necesita atención" });
    const kinds = within(panel)
      .getAllByRole("listitem")
      .map((li) => li.querySelector("[data-kind]")?.getAttribute("data-kind"));
    // failing task, open alert, then failed jobs (newest group first: notifications, emails)
    expect(kinds).toEqual(["task", "alert", "jobs", "jobs"]);
    expect(within(panel).getByText("4")).toBeInTheDocument();
    expect(within(panel).getByText("2 correos")).toBeInTheDocument();
    expect(within(panel).getByText(/Tope diario de correos\./)).toBeInTheDocument();
  });

  it("says the alert in Spanish, never the backend's English text", () => {
    renderScreen(SUPER_ADMIN);
    expect(screen.getByText(/Tardó 7 min 12 s; el límite es 5 min/)).toBeInTheDocument();
    expect(screen.queryByText(/Last run took/)).not.toBeInTheDocument();
  });

  it("shows the calm line and the all-good finding when nothing fails", () => {
    renderScreen(SUPER_ADMIN, {
      overview: ok({ ...OVERVIEW, queues: OVERVIEW.queues.map((q) => ({ ...q, failed: 0 })), recent_failed: [] }),
      runs: ok({ recent: RUNS.recent.map((r) => ({ ...r, status: "completed", error_message: null })), stats: [] }),
      alerts: ok({ ...ALERTS, items: [] }),
    });
    expect(screen.getByText("Todo corre bien.")).toBeInTheDocument();
    expect(screen.getByText("Nada necesita atención.")).toBeInTheDocument();
    expect(screen.getByText(/La revisión de tareas que fallan corrió/)).toBeInTheDocument();
  });

  it("shows the queues with their counts and the services in words", () => {
    renderScreen(SUPER_ADMIN);
    const queues = screen.getByRole("region", { name: "Colas" });
    expect(within(queues).getAllByRole("listitem")).toHaveLength(6);
    expect(within(queues).getByText("Lectura de certificados")).toBeInTheDocument();
    expect(within(queues).getByText(/2 en espera · 0 activas · 1 retrasada/)).toBeInTheDocument();
    expect(within(queues).getByRole("button", { name: /Ver los fallidos de Correos: 2 fallidas/ })).toBeInTheDocument();
    expect(within(queues).getByText("1 activa")).toBeInTheDocument();

    const services = screen.getByRole("region", { name: "Servicios" });
    expect(within(services).getByText("encendido hace 3 d 14 h")).toBeInTheDocument();
    expect(within(services).getByText("Base de datos")).toBeInTheDocument();
    expect(within(services).getAllByText("Bien")).toHaveLength(3);
    expect(within(services).getByText("Con problema")).toBeInTheDocument();
  });

  it("filters the tasks with chips that carry their counts, and groups them by frequency", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    const chips = screen.getByRole("group", { name: "Filtrar tareas" });
    expect(within(chips).getByRole("button", { name: /^Todas\s*6$/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(chips).getByRole("button", { name: /^Con fallos\s*2$/ })).toBeInTheDocument();
    expect(within(chips).getByRole("button", { name: /^Envían avisos\s*3$/ })).toBeInTheDocument();
    expect(within(chips).getByRole("button", { name: /^Borran datos\s*1$/ })).toBeInTheDocument();

    // both the table and the phone list carry the group header
    expect(screen.getAllByText("Varias veces al día · 2")).toHaveLength(2);
    expect(screen.getAllByText("Una vez al día · 4")).toHaveLength(2);

    await user.click(within(chips).getByRole("button", { name: /Borran datos/ }));
    expect(taskRow("data-export-cleanup")).toBeTruthy();
    expect(taskRow("activities-reminder")).toBeFalsy();
    expect(screen.queryAllByText("Varias veces al día · 2")).toHaveLength(0);
  });

  it("writes each row with the schedule in words and the failures as «f de n»", () => {
    renderScreen(SUPER_ADMIN);
    const row = taskRow("monthly-reports-reminders");
    expect(within(row).getByText("Recordatorios de informe mensual")).toBeInTheDocument();
    expect(within(row).getByText("Diario, 09:00")).toBeInTheDocument();
    expect(within(row).getByText("3")).toBeInTheDocument();
    expect(within(row).getByText("de 7")).toBeInTheDocument();
    expect(within(taskRow("activities-reminder")).getByText("Cada 15 min")).toBeInTheDocument();
  });

  it("keeps working when one block fails to load", () => {
    renderScreen(SUPER_ADMIN, { overview: fail(), health: fail() });
    // tasks, history and the rest are still there
    expect(taskRow("monthly-reports-reminders")).toBeTruthy();
    expect(screen.getByRole("region", { name: /Historial/ })).toBeInTheDocument();
    // the failed blocks say so in place
    expect(screen.getByText(/No se pudieron cargar las colas\./)).toBeInTheDocument();
    expect(screen.getByText("No se pudo revisar el servicio.")).toBeInTheDocument();
    // and the page never claims everything is fine
    expect(screen.queryByText("Todo corre bien.")).not.toBeInTheDocument();
    expect(screen.queryByText("Nada necesita atención.")).not.toBeInTheDocument();
  });

  it("falls back to the known jobs, without schedule, when the catalog fails", () => {
    renderScreen(SUPER_ADMIN, { catalog: fail() });
    expect(screen.getByText(/No se pudo cargar el calendario de las tareas/)).toBeInTheDocument();
    expect(taskRow("monthly-reports-reminders")).toBeTruthy();
    expect(document.querySelectorAll("tr[data-job]")).toHaveLength(24);
  });

  it("shows the history, opens a run from a row and writes filters to the URL", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN, { filters: { page: 2, status: "failed" } });
    const history = screen.getByRole("region", { name: /Historial/ });
    expect(within(history).getByText("23 ejecuciones")).toBeInTheDocument();
    expect(within(history).getByText("11–20 de 23")).toBeInTheDocument();

    await user.click(within(history).getByRole("button", { name: "Siguiente" }));
    expect(mocks.push).toHaveBeenCalledWith("/dashboard/system/jobs?status=failed&page=3#historial", { scroll: false });

    await user.click(within(history).getByRole("row", { name: /Recordatorios de informe mensual, / }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Recordatorios de informe mensual" })).toBeInTheDocument();
    expect(within(sheet).getByText("#501")).toBeInTheDocument();
  });
});

describe("write controls follow the capabilities", () => {
  it("super admin: «Marcar como atendida», «Ver y reintentar», «Ejecutar ahora» and no lock note", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);

    expect(screen.getAllByRole("button", { name: "Marcar como atendida" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Ver y reintentar" })).toBeInTheDocument();
    expect(screen.getByText(/Como super admin puedes reintentar trabajos/)).toBeInTheDocument();

    await user.click(taskRow("data-export-cleanup"));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("button", { name: "Ejecutar ahora" })).toBeInTheDocument();
    expect(within(sheet).queryByText(/Solo un super admin/)).not.toBeInTheDocument();
  });

  it.each([
    ["admin", ADMIN],
    ["assistant-admin", ASSISTANT],
  ])("%s: no write control anywhere, lock notes instead", async (_name, who) => {
    const user = userEvent.setup();
    renderScreen(who);

    expect(screen.queryByRole("button", { name: "Marcar como atendida" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver y reintentar" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Ver" }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Lees todo lo de Sistema/)).toBeInTheDocument();

    // task sheet
    await user.click(taskRow("data-export-cleanup"));
    let sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByRole("button", { name: "Ejecutar ahora" })).not.toBeInTheDocument();
    expect(within(sheet).getByText(/Solo un super admin puede ejecutar tareas a mano/)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // job sheet (single failed job)
    await user.click(screen.getByRole("button", { name: "Ver" }));
    sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByRole("button", { name: /Reintentar/ })).not.toBeInTheDocument();
    expect(within(sheet).getByText(/Solo un super admin puede reintentar/)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // jobs sheet (a group of two)
    await user.click(screen.getByRole("button", { name: "Ver los 2" }));
    sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(within(sheet).getByText(/Solo un super admin puede reintentar/)).toBeInTheDocument();
  });
});

describe("actions", () => {
  it("runs a task after confirming: default wording", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(taskRow("rankings-recalculate"));
    const sheet = await screen.findByRole("dialog");
    await user.click(within(sheet).getByRole("button", { name: "Ejecutar ahora" }));

    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText("¿Ejecutar «Progreso anual» ahora?")).toBeInTheDocument();
    expect(within(confirm).queryByText(/Envía avisos o correos reales/)).not.toBeInTheDocument();
    expect(mocks.runCronJob).not.toHaveBeenCalled();
    await user.click(within(confirm).getByRole("button", { name: "Ejecutar" }));

    await waitFor(() => expect(mocks.runCronJob).toHaveBeenCalledWith("rankings-recalculate"));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled());
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("warns and renames the button for a task that sends notices", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(taskRow("activities-reminder"));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Ejecutar ahora" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText(/Envía avisos o correos reales a las personas/)).toBeInTheDocument();
    expect(within(confirm).getByRole("button", { name: "Ejecutar y avisar" })).toBeInTheDocument();
  });

  it("asks twice as loud for a task that deletes data", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(taskRow("data-export-cleanup"));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Ejecutar ahora" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText(/Borra datos para siempre\. No se puede deshacer\./)).toBeInTheDocument();
    expect(within(confirm).getByRole("button", { name: "Ejecutar y borrar" })).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));
    expect(mocks.runCronJob).not.toHaveBeenCalled();
  });

  it("explains a refused run in plain words", async () => {
    const { ApiError } = await import("@/lib/api/client");
    mocks.runCronJob.mockRejectedValue(new ApiError("x", 409, null));
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(taskRow("rankings-recalculate"));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Ejecutar ahora" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Ejecutar" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("La tarea ya está corriendo."));
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("retries a failed job after confirming", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(screen.getByRole("button", { name: "Ver y reintentar" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Aviso push a una persona" })).toBeInTheDocument();
    expect(within(sheet).getByText("send-to-user")).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Reintentar" }));

    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText("¿Reintentar «Aviso push a una persona»?")).toBeInTheDocument();
    expect(within(confirm).getByText(/la persona recibe el aviso con retraso/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Reintentar" }));

    await waitFor(() => expect(mocks.retryJob).toHaveBeenCalledWith("notifications", "n-1"));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("«Aviso push a una persona» volvió a la cola Avisos."));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("retries one job inline from the list of a group", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(screen.getByRole("button", { name: "Ver los 2" }));
    const sheet = await screen.findByRole("dialog");
    const retryButtons = within(sheet).getAllByRole("button", { name: "Reintentar" });
    expect(retryButtons).toHaveLength(2);
    await user.click(retryButtons[0]!);
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reintentar" }));
    // the newest job of the group comes first
    await waitFor(() => expect(mocks.retryJob).toHaveBeenCalledWith("emails", "e-2"));
  });

  it("marks an alert as handled without asking, then toasts and refreshes", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    const panel = screen.getByRole("region", { name: "Necesita atención" });
    const alertItem = panel.querySelector('[data-kind="alert"]') as HTMLElement;
    await user.click(within(alertItem).getByRole("button", { name: "Marcar como atendida" }));
    await waitFor(() => expect(mocks.resolveCronAlert).toHaveBeenCalledWith(40));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled());
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("«Ver todas sus ejecuciones» sets the task filter on the history", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN);
    await user.click(taskRow("monthly-reports-reminders"));
    const sheet = await screen.findByRole("dialog");
    await user.click(within(sheet).getByRole("button", { name: "Ver todas sus ejecuciones" }));
    expect(mocks.push).toHaveBeenCalledWith(
      "/dashboard/system/jobs?job_name=monthly-reports-reminders#historial",
      { scroll: false },
    );
  });

  it("marks every alert of a group as handled, one call each, newest first", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN, { alerts: ok(GROUPED_ALERTS) });
    const panel = screen.getByRole("region", { name: "Necesita atención" });
    const items = panel.querySelectorAll('[data-kind="alert"]');
    expect(items).toHaveLength(2);
    const group = items[0] as HTMLElement;
    expect(group.textContent).toMatch(/3 avisos desde el 4 may/);
    expect(group.textContent).toMatch(/1 de 1 corrida falló/);
    expect(group.textContent).toMatch(/Después corrió bien/);
    expect(within(items[1] as HTMLElement).getByRole("button", { name: "Marcar como atendida" })).toBeInTheDocument();
    // the header still counts alerts, not groups
    expect(screen.getByText(/4 avisos abiertos/)).toBeInTheDocument();

    await user.click(within(group).getByRole("button", { name: "Marcar los 3 como atendidos" }));
    await waitFor(() => expect(mocks.resolveCronAlert).toHaveBeenCalledTimes(3));
    expect(mocks.resolveCronAlert.mock.calls.map((c) => c[0])).toEqual([62, 61, 60]);
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith(expect.stringContaining("3 avisos")));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("stops a bulk resolve at the first failure and says how many went through", async () => {
    mocks.resolveCronAlert.mockReset().mockResolvedValueOnce(undefined).mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN, { alerts: ok(GROUPED_ALERTS) });
    const group = screen.getByRole("region", { name: "Necesita atención" }).querySelector('[data-kind="alert"]') as HTMLElement;
    await user.click(within(group).getByRole("button", { name: "Marcar los 3 como atendidos" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining("Se marcó 1 aviso de 3.")));
    expect(mocks.resolveCronAlert).toHaveBeenCalledTimes(2);
    expect(mocks.refresh).toHaveBeenCalled();
  });
});

describe("plurals, numbers and tasks without a run log", () => {
  it("reads «1 de 1 corrida falló» and «3 de 3 corridas fallaron»", () => {
    renderScreen(SUPER_ADMIN, {
      alerts: ok({
        ...ALERTS,
        items: [
          { ...GROUPED_ALERTS.items[0]!, id: 70, job_name: "data-export-cleanup", details: { conditionDetail: "Failure rate is high (3/3 runs failed in the last 24h)" } },
        ],
      }),
    });
    expect(screen.getByText(/3 de 3 corridas fallaron/)).toBeInTheDocument();
  });

  it("formats the pager like the header: 18.707 in Spanish", () => {
    renderScreen(SUPER_ADMIN, { history: ok({ ...HISTORY, total: 18_707 }) });
    const history = screen.getByRole("region", { name: /Historial/ });
    expect(within(history).getByText("18.707 ejecuciones")).toBeInTheDocument();
    expect(within(history).getByText("1–10 de 18.707")).toBeInTheDocument();
  });

  const withoutLog = {
    recent: RUNS.recent.filter((r) => r.job_name !== "cron-alert-check"),
    stats: RUNS.stats.filter((r) => r.job_name !== "cron-alert-check"),
  };

  it("says «No registra corridas» instead of «Aún no corre» for a job that is not tracked", () => {
    renderScreen(SUPER_ADMIN, { runs: ok(withoutLog) });
    const row = taskRow("cron-alert-check");
    expect(within(row).getByText("No registra corridas")).toBeInTheDocument();
    expect(within(row).getByText("—", { selector: "span" })).toBeInTheDocument();
    expect(within(row).queryByText("Sin registro")).not.toBeInTheDocument();
    expect(within(row).queryByText("Aún no corre")).not.toBeInTheDocument();
    expect(within(row).queryByText("No corre")).not.toBeInTheDocument();
  });

  it("says it too in the task sheet, and leaves the calm check line out when there is no run", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN, { runs: ok(withoutLog) });
    await user.click(taskRow("cron-alert-check"));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("No registra corridas.")).toBeInTheDocument();
    expect(within(sheet).queryByText("Aún no ha corrido.")).not.toBeInTheDocument();
  });

  it("replaces the recent runs of a job without a run log by one note: no history call, no link", async () => {
    const user = userEvent.setup();
    renderScreen(SUPER_ADMIN, { runs: ok(withoutLog) });
    await user.click(taskRow("cron-alert-check"));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Esta tarea no guarda sus corridas en el historial.")).toBeInTheDocument();
    expect(within(sheet).queryByText("Sin ejecuciones registradas.")).not.toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "Ver todas sus ejecuciones" })).not.toBeInTheDocument();
    expect(mocks.getCronRunsHistory).not.toHaveBeenCalled();
  });

  it("omits «La revisión de tareas que fallan corrió …» when the check has no run", () => {
    renderScreen(SUPER_ADMIN, {
      overview: ok({ ...OVERVIEW, queues: OVERVIEW.queues.map((q) => ({ ...q, failed: 0 })), recent_failed: [] }),
      runs: ok({ recent: withoutLog.recent.map((r) => ({ ...r, status: "completed", error_message: null })), stats: [] }),
      alerts: ok({ ...ALERTS, items: [] }),
    });
    expect(screen.getByText("Nada necesita atención.")).toBeInTheDocument();
    expect(screen.queryByText(/La revisión de tareas que fallan corrió/)).not.toBeInTheDocument();
  });
});
