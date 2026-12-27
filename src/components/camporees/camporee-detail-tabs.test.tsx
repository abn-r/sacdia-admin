import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider, createTranslator } from "next-intl";
import messages from "../../../messages/es.json";
import { CamporeeDetailTabs } from "@/components/camporees/camporee-detail-tabs";
import type { CamporeeDetailData } from "@/lib/camporees/detail-data";
import { normalizeCamporee } from "@/lib/camporees/normalize";
import type { CamporeePhase } from "@/lib/api/camporees";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

const search = vi.hoisted(() => ({ value: "" }));
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard/campamentos/73",
  useSearchParams: () => new URLSearchParams(search.value),
}));

vi.mock("@/lib/api/camporees", () => ({
  getCamporeePendingApprovals: vi.fn(),
  getUnionCamporeePendingApprovals: vi.fn(),
}));

// The heavy panels belong to other modules and have their own tests.
vi.mock("@/components/camporee-events/camporee-events-tab", () => ({
  CamporeeEventsTab: () => <div data-testid="events-tab" />,
}));
vi.mock("@/components/camporee-events/venue-create-dialog", () => ({
  VenueCreateDialog: () => null,
}));
vi.mock("@/components/camporee-scoring/event-judge-assignments-panel", () => ({
  EventJudgeAssignmentsPanel: () => <div data-testid="assignments-panel" />,
}));
vi.mock("@/components/camporee-scoring/camporee-judges-panel", () => ({
  CamporeeJudgesPanel: () => <div data-testid="roster-panel" />,
}));
vi.mock("@/components/camporee-scoring/event-score-entry-panel", () => ({
  EventScoreEntryPanel: () => <div data-testid="entry-panel" />,
}));
vi.mock("@/components/camporee-scoring/camporee-leaderboard", () => ({
  CamporeeLeaderboard: () => <div data-testid="leaderboard" />,
}));
vi.mock("@/components/camporee-scoring/camporee-score-breakdown", () => ({
  CamporeeScoreBreakdown: () => <div data-testid="breakdown" />,
}));
vi.mock("@/components/camporees/camporee-staff-tab", () => ({
  CamporeeStaffTab: () => <div data-testid="staff-tab" />,
}));
vi.mock("next/dynamic", () => ({
  default: () => () => <div data-testid="dynamic-tab" />,
}));

const t = createTranslator({ locale: "es", messages, namespace: "camporees.panel" });
const te = createTranslator({ locale: "es", messages, namespace: "evaluation.camporees" });

const camporee = normalizeCamporee(
  {
    local_camporee_id: 73,
    name: "Camporee Valle Alto 2027",
    start_date: "2027-02-10",
    end_date: "2027-02-12",
    local_camporee_place: "Rancho El Encino",
    local_field_id: 4,
    local_fields: { local_field_id: 4, name: "Asociación Valle Alto" },
    registration_cost: 450,
    club_registration_deadline: "2027-01-20",
    payment_deadline: "2027-02-05T23:59:00.000Z",
  },
  "local",
);

type Tab = CamporeeDetailData["location"]["tab"];

function makeData(
  tab: Tab,
  phase: CamporeePhase,
  overrides: Partial<CamporeeDetailData> = {},
  view: string | null = null,
): CamporeeDetailData {
  return {
    kind: "local",
    id: 73,
    camporee,
    unionName: null,
    location: { tab, view },
    phase,
    members: [],
    membersMeta: undefined,
    membersFailure: null,
    clubs: [],
    clubsFailure: null,
    payments: [],
    paymentsFailure: null,
    paymentOrders: [],
    pending: { clubs: [], members: [], payments: [] },
    pendingFailure: null,
    events: [],
    eventsFailure: null,
    availableTemplates: [],
    venues: [],
    venuesFailure: null,
    staff: [],
    staffFailure: null,
    orders: null,
    supplyPlans: null,
    offeredArticles: null,
    judgeCandidates: [],
    judgeCandidatesError: null,
    judges: [],
    assignmentsByEvent: {},
    scoringTargetsByEvent: {},
    rubricsByEvent: {},
    leaderboard: null,
    scoreBreakdown: null,
    scoresFailure: null,
    ...overrides,
  };
}

const registration = {
  camporeeId: 73,
  closedAt: null,
  canManage: true,
  enrolledClubCount: 2,
};

function renderTabs(
  data: CamporeeDetailData,
  props: Partial<React.ComponentProps<typeof CamporeeDetailTabs>> = {},
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CamporeeDetailTabs
        data={data}
        canCreateEvents
        canEditEvents
        canEditJudgeAssignments
        canWrite
        registration={registration}
        today="2027-02-11"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

const pendingMembers = [
  { user_id: "a", camporee_member_id: 1, name: "Camila Ibarra" },
  { user_id: "b", camporee_member_id: 2, name: "Santiago Ríos" },
  { user_id: "c", camporee_member_id: 3, name: "Elena Paredes" },
];

const scoringEvent = (id: number, title = `Evento ${id}`) =>
  ({
    camporee_event_id: id,
    title,
    scoring_enabled: true,
    max_points: 100,
    day_number: 2,
    starts_at: "2027-02-11T09:00:00",
    status: "publicado",
  }) as never;

const heading = (name: string) => screen.getByRole("heading", { name });
const noHeading = (name: string) => expect(screen.queryByRole("heading", { name })).toBeNull();

describe("CamporeeDetailTabs", () => {
  beforeEach(() => {
    search.value = "";
    replace.mockReset();
  });
  afterEach(cleanup);

  it("has the six tabs, Ahora first", () => {
    renderTabs(makeData("ahora", "registration_open"));
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent?.replace(/\d+$/, "").trim());
    expect(tabs).toEqual(
      (["ahora", "inscripciones", "programa", "logistica", "puntuacion", "datos"] as const).map((k) =>
        t(`tabs.${k}`),
      ),
    );
    expect(screen.getByRole("tab", { name: t("tabs.ahora") })).toHaveAttribute("aria-selected", "true");
  });

  describe("Ahora composition per phase", () => {
    it("preparation: checklist + camporee data, nothing to attend", () => {
      renderTabs(makeData("ahora", "preparation"));
      expect(heading(t("lead.preparation.title"))).toBeVisible();
      expect(heading(t("checklist.title"))).toBeVisible();
      expect(heading(t("data.title"))).toBeVisible();
      noHeading(t("pending.title"));
      noHeading(t("dates.title"));
    });

    it("registration open: attention + enrolled sections | registration dates", () => {
      renderTabs(makeData("ahora", "registration_open"));
      expect(heading(t("lead.registration_open.title"))).toBeVisible();
      expect(screen.getByRole("heading", { name: new RegExp(`^${t("pending.title")}`) })).toBeVisible();
      expect(screen.getByRole("heading", { name: new RegExp(`^${t("sections.title")}`) })).toBeVisible();
      expect(heading(t("dates.title"))).toBeVisible();
      noHeading(t("checklist.title"));
    });

    it("registration closed: attention + judges summary | dates", () => {
      renderTabs(
        makeData("ahora", "registration_closed", {
          judges: [{ camporee_judge_id: "j1", user_id: "u1", name: "Ana Soto", status: "active", active: true }],
        }),
      );
      expect(heading(t("lead.registration_closed.title"))).toBeVisible();
      expect(screen.getByRole("heading", { name: new RegExp(`^${t("roster.title")}`) })).toBeVisible();
      expect(screen.getByText("Ana Soto")).toBeVisible();
      expect(screen.getByRole("link", { name: t("roster.viewAll") })).toHaveAttribute(
        "href",
        "/dashboard/campamentos/73?tab=puntuacion",
      );
      expect(heading(t("dates.title"))).toBeVisible();
    });

    it("in progress: attention + today's agenda | top standings + progress", () => {
      renderTabs(
        makeData("ahora", "in_progress", {
          events: [scoringEvent(1, "Nudos")],
        }),
      );
      expect(heading(t("lead.in_progress.title", { date: "11 de febrero de 2027" }))).toBeVisible();
      expect(heading(t("agendaToday.title"))).toBeVisible();
      expect(heading(t("standings.title"))).toBeVisible();
      expect(screen.getByRole("link", { name: t("standings.viewFull") })).toHaveAttribute(
        "href",
        "/dashboard/campamentos/73?tab=puntuacion",
      );
      expect(heading(t("progress.title"))).toBeVisible();
      // day 2 of 3, and the event of that day is listed
      expect(screen.getByText("Nudos", { selector: "span.block" })).toBeVisible();
    });

    it("finished: full standings | orders summary, nothing to attend", () => {
      renderTabs(makeData("ahora", "finished"));
      expect(heading(t("lead.finished.title"))).toBeVisible();
      expect(screen.getByTestId("leaderboard")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: new RegExp(`^${t("orders.title")}`) })).toBeVisible();
      noHeading(t("pending.title"));
    });
  });

  describe("Por atender", () => {
    it("lists late registrations with approve/reject and links to what else needs attention", () => {
      renderTabs(
        makeData("ahora", "registration_closed", {
          pending: {
            clubs: [],
            members: pendingMembers as never,
            payments: [{ camporee_payment_id: "p1", amount: "900.00", payment_type: "inscription" }],
          },
          events: [scoringEvent(1), scoringEvent(2)],
        }),
      );
      expect(screen.getByText("Camila Ibarra")).toBeVisible();
      expect(screen.getAllByRole("button", { name: te("pending.approve") })).toHaveLength(3);
      expect(screen.getAllByRole("button", { name: te("pending.reject") })).toHaveLength(3);
      expect(screen.getByText(te("summary.pending.payments", { count: 1, amount: "$900.00" }))).toBeVisible();
      const gaps = screen.getByText(t("pending.judgeGaps", { count: 2 })).closest("a") as HTMLElement;
      expect(gaps).toHaveAttribute("href", "/dashboard/campamentos/73?tab=puntuacion");
    });

    it("says nothing is pending when all is in order", () => {
      renderTabs(makeData("ahora", "registration_open"));
      expect(screen.getByText(t("pending.noneTitle"))).toBeVisible();
    });

    it("a failed pending load is an error, not 'nothing pending'", () => {
      renderTabs(
        makeData("ahora", "registration_open", {
          pendingFailure: { kind: "error", detail: { code: 500 } },
        }),
      );
      expect(screen.getByText(te("summary.pending.loadFailed"))).toBeVisible();
      expect(screen.queryByText(t("pending.noneTitle"))).toBeNull();
    });
  });

  describe("an account that may not work the queue (403)", () => {
    const forbidden = { pendingFailure: { kind: "forbidden" as const, detail: { code: 403 } } };

    it("sees no queue in Ahora instead of an access error", () => {
      renderTabs(makeData("ahora", "registration_open", forbidden));
      expect(screen.queryByText(t("pending.title"))).toBeNull();
      expect(screen.queryByText(t("pending.noneTitle"))).toBeNull();
    });

    it("has no 'Por aprobar' view in Inscripciones", () => {
      renderTabs(makeData("inscripciones", "registration_open", forbidden));
      expect(screen.queryByText(t("views.pending"))).toBeNull();
      expect(screen.getByText(t("views.members"))).toBeVisible();
    });
  });

  describe("tab counters", () => {
    const count = (name: string) =>
      screen.getByRole("tab", { name: new RegExp(`^${name}`) }).textContent?.replace(name, "").trim();

    it("registrations while open; judge gaps once frozen; orders only for reviewers", () => {
      const data = makeData("ahora", "in_progress", {
        pending: { clubs: [], members: pendingMembers as never, payments: [] },
        events: [scoringEvent(1), scoringEvent(2)],
        orders: [{ status: "PROOF_SUBMITTED" }, { status: "PAID" }] as never,
      });
      renderTabs(data, { canReviewOrders: true });
      expect(count(t("tabs.inscripciones"))).toBe("3");
      expect(count(t("tabs.puntuacion"))).toBe("2");
      expect(count(t("tabs.logistica"))).toBe("1");
    });

    it("none of them in preparation, and no orders count without review rights", () => {
      renderTabs(
        makeData("ahora", "preparation", {
          pending: { clubs: [], members: pendingMembers as never, payments: [] },
          orders: [{ status: "PROOF_SUBMITTED" }] as never,
        }),
        { canReviewOrders: false },
      );
      expect(count(t("tabs.inscripciones"))).toBe("");
      expect(count(t("tabs.logistica"))).toBe("");
    });
  });

  describe("Inscripciones", () => {
    it("opens on the summary with the mockup composition and keeps the detailed views", () => {
      search.value = "tab=inscripciones";
      renderTabs(makeData("inscripciones", "registration_open", {}, "summary"));
      expect(screen.getByRole("heading", { name: new RegExp(`^${t("pending.title")}`) })).toBeVisible();
      expect(screen.getByRole("heading", { name: new RegExp(`^${t("sections.title")}`) })).toBeVisible();
      expect(heading(t("money.title"))).toBeVisible();
      expect(heading(t("dates.title"))).toBeVisible();
      const radios = within(screen.getByRole("radiogroup")).getAllByRole("radio");
      expect(radios.map((r) => r.textContent?.replace(/\s*\d+$/, ""))).toEqual(
        ["summary", "pending", "members", "clubs", "payments"].map((k) => t(`views.${k as "summary"}`)),
      );
      expect(radios[0]).toHaveAttribute("aria-checked", "true");
    });

    it("the queue, members and payments stay reachable; a failed load is an error", async () => {
      const user = userEvent.setup();
      search.value = "tab=inscripciones&view=members";
      renderTabs(
        makeData(
          "inscripciones",
          "registration_open",
          { membersFailure: { kind: "error", detail: { code: 500 } } },
          "members",
        ),
      );
      expect(screen.getByText(te("errors.members"))).toBeVisible();
      await user.click(screen.getByRole("radio", { name: new RegExp(t("views.clubs")) }));
      expect(replace).not.toHaveBeenCalled();
      expect(window.location.search).toContain("view=clubs");
      expect(window.location.search).toContain("tab=inscripciones");
    });

    it("the pending view shows the full queue", () => {
      search.value = "tab=inscripciones&view=pending";
      renderTabs(
        makeData(
          "inscripciones",
          "registration_open",
          { pending: { clubs: [], members: pendingMembers as never, payments: [] } },
          "pending",
        ),
      );
      expect(screen.getByText(te("pending.membersTitle", { count: 3 }))).toBeVisible();
    });
  });

  it("Programa: agenda | venues + staff, and the staff view keeps the roster management", () => {
    search.value = "tab=programa";
    const { unmount } = renderTabs(makeData("programa", "registration_open", {}, "agenda"));
    expect(screen.getByTestId("events-tab")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: new RegExp(`^${t("venues.title")}`) })).toBeVisible();
    expect(screen.getByRole("heading", { name: new RegExp(`^${t("staff.title")}`) })).toBeVisible();
    unmount();

    renderTabs(makeData("programa", "registration_open", {}, "staff"));
    expect(screen.getByTestId("staff-tab")).toBeInTheDocument();
  });

  it("Logística: supplies | orders summary, with the tray link only for reviewers", () => {
    search.value = "tab=logistica";
    const { unmount } = renderTabs(makeData("logistica", "in_progress", { orders: [] }, "summary"), {
      canReviewOrders: true,
    });
    expect(heading(t("supplies.title"))).toBeVisible();
    expect(screen.getByRole("link", { name: t("orders.openTray") })).toHaveAttribute(
      "href",
      "/dashboard/campamentos/pedidos/bandeja",
    );
    unmount();

    renderTabs(makeData("logistica", "in_progress", { orders: [] }, "summary"));
    expect(screen.queryByRole("link", { name: t("orders.openTray") })).toBeNull();
    expect(screen.getByText(t("orders.consultHint"))).toBeVisible();
  });

  describe("Puntuación", () => {
    it("shows the gate until registration closes, with the close action for writers", () => {
      renderTabs(makeData("puntuacion", "registration_open", { clubs: [{}, {}] as never }));
      expect(screen.getByText(t("gate.title"))).toBeVisible();
      expect(screen.getByText(t("gate.bodyOpen", { count: 2 }))).toBeVisible();
      expect(screen.getByTestId("club-registration-close")).toBeVisible();
      expect(screen.queryByTestId("assignments-panel")).toBeNull();
    });

    it("has no close action for read-only users", () => {
      renderTabs(makeData("puntuacion", "registration_open"), {
        registration: { ...registration, canManage: false },
        canWrite: false,
      });
      expect(screen.getByText(t("gate.title"))).toBeVisible();
      expect(screen.queryByTestId("club-registration-close")).toBeNull();
    });

    it("once closed: assignments, roster, standings and progress; no score entry yet", () => {
      renderTabs(makeData("puntuacion", "registration_closed", { events: [scoringEvent(1)] }));
      expect(screen.getByTestId("assignments-panel")).toBeInTheDocument();
      expect(screen.getByTestId("roster-panel")).toBeInTheDocument();
      expect(screen.getByTestId("leaderboard")).toBeInTheDocument();
      expect(screen.getByTestId("breakdown")).toBeInTheDocument();
      expect(heading(t("progress.title"))).toBeVisible();
      expect(screen.queryByRole("button", { name: t("progress.register") })).toBeNull();
    });

    it("«Registrar puntaje» opens the score entry for writers once in progress", async () => {
      const user = userEvent.setup();
      renderTabs(makeData("puntuacion", "in_progress", { events: [scoringEvent(1)] }));
      await user.click(screen.getByRole("button", { name: t("progress.register") }));
      expect(await screen.findByTestId("entry-panel")).toBeInTheDocument();
    });

    it("read-only users do not get «Registrar puntaje»", () => {
      renderTabs(makeData("puntuacion", "in_progress", { events: [scoringEvent(1)] }), {
        canEditEvents: false,
        canEditJudgeAssignments: false,
        canWrite: false,
      });
      expect(screen.queryByRole("button", { name: t("progress.register") })).toBeNull();
    });

    it("a failed scores load shows the error instead of empty panels", () => {
      renderTabs(
        makeData("puntuacion", "in_progress", { scoresFailure: { kind: "offline" } }),
      );
      expect(screen.getByText(te("errors.scores"))).toBeVisible();
      expect(screen.queryByTestId("leaderboard")).toBeNull();
    });
  });

  it("Datos: camporee data and registration dates | venues", () => {
    renderTabs(makeData("datos", "registration_open"));
    expect(heading(t("data.title"))).toBeVisible();
    expect(heading(t("dates.title"))).toBeVisible();
    expect(screen.getByRole("heading", { name: new RegExp(`^${t("venues.title")}`) })).toBeVisible();
  });

  it("only offers «Editar» when the user can edit", () => {
    const { unmount } = renderTabs(makeData("datos", "registration_open"), { canEdit: true });
    expect(screen.getByRole("link", { name: t("data.edit") })).toHaveAttribute(
      "href",
      "/dashboard/campamentos/73/edit",
    );
    unmount();
    renderTabs(makeData("datos", "registration_open"));
    expect(screen.queryByRole("link", { name: t("data.edit") })).toBeNull();
  });
});
