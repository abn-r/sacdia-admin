"use client";

import { useCallback, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { Segmented, type SegmentedOption } from "@/components/shared/segmented";
import { UrlTabs } from "@/components/shared/url-tabs";
import {
  getCamporeePendingApprovals,
  getUnionCamporeePendingApprovals,
  type PendingApprovals,
} from "@/lib/api/camporees";
import type { CamporeeMembersTabProps } from "@/components/camporees/camporee-members-tab";
import type { CamporeeClubsTabProps } from "@/components/camporees/camporee-clubs-tab";
import type { CamporeePaymentsTabProps } from "@/components/camporees/camporee-payments-tab";
import type { CamporeePaymentOrdersTabProps } from "@/components/payment-orders/camporee-payment-orders-tab";
import type { ClubRegistrationActionsProps } from "@/components/camporees/club-registration-actions";
import {
  computePaymentBalance,
  inscriptionCreditsFromOrders,
} from "@/components/camporees/camporee-payment-balance";
import { CamporeePendingQueue } from "@/components/camporees/camporee-pending-queue";
import { CamporeeStaffTab } from "@/components/camporees/camporee-staff-tab";
import { CamporeeEventsTab } from "@/components/camporee-events/camporee-events-tab";
import { EventJudgeAssignmentsPanel } from "@/components/camporee-scoring/event-judge-assignments-panel";
import { CamporeeJudgesPanel } from "@/components/camporee-scoring/camporee-judges-panel";
import { CamporeeLeaderboard } from "@/components/camporee-scoring/camporee-leaderboard";
import { CamporeeScoreBreakdown } from "@/components/camporee-scoring/camporee-score-breakdown";
import {
  AgendaTodayBlock,
  ChecklistBlock,
  DatesBlock,
  DatosBlock,
  MoneyBlock,
  OrdersBlock,
  PendingBlock,
  SectionsBlock,
  StaffBlock,
  VenuesBlock,
  type Href,
} from "@/components/camporees/camporee-blocks";
import { Cols, GroupLabel, Lead } from "@/components/camporees/camporee-panel-ui";
import {
  JudgesCompact,
  ProgressBlock,
  ScoreEntrySheet,
  ScoringGate,
  StandingsTop,
} from "@/components/camporees/camporee-scoring-blocks";
import type { CamporeeDetailData, LoadFailure } from "@/lib/camporees/detail-data";
import {
  CAMPOREE_TAB_VIEWS,
  CAMPOREE_TABS,
  camporeeBasePath,
  camporeeTabHref,
  type CamporeeTab,
} from "@/lib/camporees/groups";
import {
  ahoraComposition,
  buildTabCounts,
  countEventsWithJudgeGaps,
  countOrdersToReview,
  countUnpaidPlans,
  dayNumberOn,
  totalDays,
  type AhoraBlock,
} from "@/lib/camporees/summary";
import { formatCalendarDate, formatCalendarDateRange } from "@/lib/format-locale";

const loadingBlock = () => <Skeleton className="h-48 w-full" />;

const CamporeeMembersTab = dynamic<CamporeeMembersTabProps>(
  () => import("@/components/camporees/camporee-members-tab").then((m) => m.CamporeeMembersTab),
  { ssr: false, loading: loadingBlock },
);
const CamporeeClubsTab = dynamic<CamporeeClubsTabProps>(
  () => import("@/components/camporees/camporee-clubs-tab").then((m) => m.CamporeeClubsTab),
  { ssr: false, loading: loadingBlock },
);
const CamporeePaymentsTab = dynamic<CamporeePaymentsTabProps>(
  () => import("@/components/camporees/camporee-payments-tab").then((m) => m.CamporeePaymentsTab),
  { ssr: false, loading: loadingBlock },
);
const CamporeePaymentOrdersTab = dynamic<CamporeePaymentOrdersTabProps>(
  () =>
    import("@/components/payment-orders/camporee-payment-orders-tab").then(
      (m) => m.CamporeePaymentOrdersTab,
    ),
  { ssr: false, loading: loadingBlock },
);
const CamporeeOrdersTab = dynamic(
  () => import("@/components/camporee-orders/camporee-orders-tab").then((m) => m.CamporeeOrdersTab),
  { ssr: false, loading: loadingBlock },
);
const CamporeeSuppliesTab = dynamic(
  () =>
    import("@/components/camporee-supplies/camporee-supplies-tab").then(
      (m) => m.CamporeeSuppliesTab,
    ),
  { ssr: false, loading: loadingBlock },
);

export interface CamporeeDetailTabsProps {
  data: CamporeeDetailData;
  canCreateEvents: boolean;
  canEditEvents: boolean;
  canEditJudgeAssignments: boolean;
  /** The user organizes this camporee (territory and capability checked by the page). */
  canWrite?: boolean;
  /** `camporees:update`: shows «Editar» beside the camporee data. */
  canEdit?: boolean;
  /** The user can open the article orders tray. */
  canReviewOrders?: boolean;
  /** Approve/reject late registrations (organizer of a local camporee; any reviewer on union ones). */
  canDecidePending?: boolean;
  /** False for who only reads camporees: the lists offer no enroll, approve, reject, edit or cancel. */
  canDecideRows?: boolean;
  /** Props of the close/reopen registration action, reused by the scoring gate. */
  registration?: ClubRegistrationActionsProps;
  /** Today in the display zone (`YYYY-MM-DD`), computed on the server. */
  today?: string;
}

function FailureBlock({ failure, title }: { failure: LoadFailure; title: string }) {
  return (
    <ErrorState
      kind={failure.kind}
      detail={failure.detail}
      title={failure.kind === "forbidden" ? undefined : title}
      retry
    />
  );
}

export function CamporeeDetailTabs({
  data,
  canCreateEvents,
  canEditEvents,
  canEditJudgeAssignments,
  canWrite = false,
  canEdit = false,
  canReviewOrders = false,
  canDecidePending = true,
  canDecideRows = true,
  registration,
  today = "",
}: CamporeeDetailTabsProps) {
  const t = useTranslations("camporees.panel");
  const tdet = useTranslations("evaluation.camporees.detail");
  const te = useTranslations("evaluation.camporees.errors");
  const tp = useTranslations("camporees.pages.detail");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();

  const { kind, id: camporeeId, camporee, location, phase } = data;
  const isUnion = kind === "union";
  const tab = location.tab;
  const ownerName = isUnion ? data.unionName : (camporee.local_field?.name ?? null);
  const href: Href = useCallback(
    (target, view) => camporeeTabHref(kind, camporeeId, target, view),
    [kind, camporeeId],
  );

  const [pending, setPending] = useState<PendingApprovals>(data.pending);
  const [pendingStaleAt, setPendingStaleAt] = useState<Date | null>(null);
  // Bumped after an approval so the member and club lists reload their rows.
  const [listsVersion, setListsVersion] = useState(0);
  const [scoreSheetOpen, setScoreSheetOpen] = useState(false);

  const refreshPending = useCallback(async () => {
    try {
      const payload = isUnion
        ? await getUnionCamporeePendingApprovals(camporeeId)
        : await getCamporeePendingApprovals(camporeeId);
      if (payload && typeof payload === "object") {
        setPending({
          clubs: payload.clubs ?? [],
          members: payload.members ?? [],
          payments: payload.payments ?? [],
        });
        setPendingStaleAt(null);
      }
    } catch {
      // Keep the numbers on screen but say they may be old.
      setPendingStaleAt((previous) => previous ?? new Date());
    }
  }, [camporeeId, isUnion]);

  const onPendingChanged = useCallback(() => {
    void refreshPending();
    setListsVersion((v) => v + 1);
    router.refresh();
  }, [refreshPending, router]);
  const retryPending = useCallback(() => {
    if (data.pendingFailure) router.refresh();
    else void refreshPending();
  }, [data.pendingFailure, refreshPending, router]);

  const pendingRegistrations = pending.members.length + pending.clubs.length;
  const membersTotal = data.membersMeta?.total ?? data.members.length;

  // The view inside the tab lives in the URL but changes without a server trip.
  const [viewState, setViewState] = useState<{ tab: CamporeeTab; view: string | null }>({
    tab,
    view: location.view,
  });
  const requestedView = viewState.tab === tab ? viewState.view : location.view;
  // Without `attendance:approve_late` the queue answers 403: it is not theirs to
  // work, so it leaves the screen instead of showing an access error.
  const hidesPending = data.pendingFailure?.kind === "forbidden";
  const view =
    hidesPending && requestedView === "pending"
      ? (CAMPOREE_TAB_VIEWS[tab][0] ?? null)
      : requestedView;
  const selectView = useCallback(
    (next: string) => {
      setViewState({ tab, view: next });
      const params = new URLSearchParams(window.location.search);
      params.set("tab", tab);
      params.set("view", next);
      window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
    },
    [tab],
  );
  void searchParams;

  const judgeGaps = countEventsWithJudgeGaps(data.events, data.assignmentsByEvent, data.scoringTargetsByEvent);
  const ordersToReview = countOrdersToReview(data.orders);
  const counts = buildTabCounts({
    phase,
    pendingRegistrations,
    judgeGaps,
    ordersToReview,
    canReviewOrders,
  });
  const tabs = CAMPOREE_TABS.map((key) => ({
    value: key,
    label: t(`tabs.${key}`),
    href: href(key),
    count: counts[key],
  }));

  const viewCounts: Record<string, number | undefined> = {
    pending: pendingRegistrations,
    members: membersTotal,
    clubs: data.clubs.length,
  };
  const viewOptions: SegmentedOption<string>[] = CAMPOREE_TAB_VIEWS[tab]
    .filter((key) => !(hidesPending && key === "pending"))
    .map((key) => {
      const label = t(`views.${key}`);
      const n = viewCounts[key];
      return { value: key, label: n && n > 0 ? `${label} ${n}` : label };
    });

  const scoringEnabledEvents = data.events.filter((event) => event.scoring_enabled);
  const frozen = phase === "registration_closed" || phase === "in_progress" || phase === "finished";
  const sectionsCount = data.clubs.length;

  // ── Blocks shared by several tabs ──────────────────────────────────────────
  const pendingBlock = (withLinks: boolean) =>
    hidesPending ? null : (
      <PendingBlock
        key="pending"
        camporeeId={camporeeId}
        isUnion={isUnion}
        phase={phase}
        pending={pending}
        pendingFailure={data.pendingFailure}
        pendingStaleAt={pendingStaleAt}
        onRetry={retryPending}
        onChanged={onPendingChanged}
        href={href}
        canDecide={canDecidePending}
        links={
          withLinks
            ? {
                judgeGapEvents: judgeGaps,
                ordersToReview,
                canReviewOrders,
                unpaidPlans: countUnpaidPlans(data.supplyPlans),
              }
            : undefined
        }
      />
    );

  const sectionsBlock = (
    <SectionsBlock
      key="sections"
      clubs={data.clubs}
      failure={data.clubsFailure}
      phase={phase}
      closedAt={camporee.club_registration_closed_at}
      manageHref={href("inscripciones", "clubs")}
    />
  );
  const datesBlock = <DatesBlock key="dates" camporee={camporee} phase={phase} />;
  const datosBlock = (
    <DatosBlock
      key="datos"
      camporee={camporee}
      ownerLabel={isUnion ? tp("labelUnionKpi") : tp("labelLocalFieldKpi")}
      ownerName={ownerName}
      editHref={canEdit ? `${camporeeBasePath(kind, camporeeId)}/edit` : undefined}
    />
  );
  const venuesBlock = (
    <VenuesBlock
      key="venues"
      venues={data.venues}
      events={data.events}
      failure={data.venuesFailure}
      camporeeId={camporeeId}
      isUnion={isUnion}
      canWrite={canCreateEvents}
    />
  );
  const staffBlock = (
    <StaffBlock
      key="staff"
      staff={data.staff}
      failure={data.staffFailure}
      manageHref={href("programa", "staff")}
    />
  );
  const ordersBlock = (
    <OrdersBlock key="orders" orders={data.orders} canReview={canReviewOrders} href={href} />
  );
  const standingsFull = (
    <section key="standings">
      <GroupLabel>{t("standings.title")}</GroupLabel>
      <CamporeeLeaderboard
        leaderboard={data.leaderboard}
        events={data.events}
        targetsByEvent={data.scoringTargetsByEvent}
        showRank
      />
    </section>
  );
  const progressBlock = (
    <ProgressBlock
      key="progress"
      events={data.events}
      targetsByEvent={data.scoringTargetsByEvent}
      startDate={camporee.start_date}
      phase={phase}
      canRegister={canEditEvents}
      onRegister={() => setScoreSheetOpen(true)}
    />
  );

  // ── Ahora ──────────────────────────────────────────────────────────────────
  function renderAhoraBlock(block: AhoraBlock): ReactNode {
    switch (block) {
      case "checklist":
        return (
          <ChecklistBlock
            key={block}
            camporee={camporee}
            venuesCount={data.venuesFailure ? null : data.venues.length}
            staffCount={data.staffFailure ? null : data.staff.length}
            events={data.events}
            offeredArticles={data.offeredArticles}
            href={href}
          />
        );
      case "datos":
        return datosBlock;
      case "pending":
        return pendingBlock(true);
      case "sections":
        return sectionsBlock;
      case "dates":
        return datesBlock;
      case "judges":
        return (
          <JudgesCompact
            key={block}
            judges={data.judges}
            assignmentsByEvent={data.assignmentsByEvent}
            failure={data.scoresFailure}
            href={href}
          />
        );
      case "agendaToday":
        return (
          <AgendaTodayBlock
            key={block}
            events={data.events}
            venues={data.venues}
            dayNumber={dayNumberOn(camporee.start_date, camporee.end_date, today)}
            href={href}
          />
        );
      case "standingsTop":
        return (
          <StandingsTop
            key={block}
            leaderboard={data.leaderboard}
            phase={phase}
            startDate={camporee.start_date}
            href={href}
          />
        );
      case "progress":
        return progressBlock;
      case "standings":
        return standingsFull;
      case "orders":
        return ordersBlock;
    }
  }

  function ahoraLead(): ReactNode {
    const { range, year } = formatCalendarDateRange(camporee.start_date, camporee.end_date, locale);
    const fmt = (value?: string | null) => (value ? formatCalendarDate(value, locale, "long") : null);
    switch (phase) {
      case "preparation": {
        const opens = fmt(camporee.club_registration_opens_at);
        return (
          <Lead
            title={t("lead.preparation.title")}
            subtitle={opens ? t("lead.preparation.sub", { date: opens }) : t("lead.preparation.subNoDate")}
          />
        );
      }
      case "registration_open": {
        const deadline = fmt(camporee.club_registration_deadline);
        return (
          <Lead
            title={t("lead.registration_open.title")}
            subtitle={
              deadline
                ? t("lead.registration_open.sub", { date: deadline, count: sectionsCount })
                : t("lead.registration_open.subNoDate", { count: sectionsCount })
            }
          />
        );
      }
      case "registration_closed":
        return (
          <Lead
            title={t("lead.registration_closed.title")}
            subtitle={t("lead.registration_closed.sub", {
              count: sectionsCount,
              date: fmt(camporee.start_date) ?? "—",
            })}
          />
        );
      case "in_progress": {
        const day = dayNumberOn(camporee.start_date, camporee.end_date, today);
        return (
          <Lead
            title={t("lead.in_progress.title", { date: today ? formatCalendarDate(today, locale, "long") : "—" })}
            subtitle={
              day
                ? t("lead.in_progress.sub", {
                    day,
                    days: totalDays(camporee.start_date, camporee.end_date),
                    members: membersTotal,
                  })
                : t("lead.in_progress.subNoDay", { members: membersTotal })
            }
          />
        );
      }
      case "finished":
        return (
          <Lead
            title={t("lead.finished.title")}
            subtitle={t("lead.finished.sub", { range: year ? `${range} ${year}` : range })}
          />
        );
    }
  }

  // ── Tab bodies ─────────────────────────────────────────────────────────────
  let content: ReactNode = null;
  switch (tab) {
    case "ahora": {
      const composition = ahoraComposition(phase);
      content = (
        <div className="space-y-5">
          {ahoraLead()}
          <Cols
            left={composition.left.map(renderAhoraBlock)}
            right={composition.right.map(renderAhoraBlock)}
          />
        </div>
      );
      break;
    }
    case "inscripciones": {
      if (view === "members") {
        content = data.membersFailure ? (
          <FailureBlock failure={data.membersFailure} title={te("members")} />
        ) : (
          <CamporeeMembersTab
            canDecide={canDecideRows}
            key={listsVersion}
            camporeeId={camporeeId}
            initialMembers={data.members}
            initialMeta={data.membersMeta}
            isUnionCamporee={isUnion}
            onAfterChange={refreshPending}
          />
        );
      } else if (view === "clubs") {
        content = data.clubsFailure ? (
          <FailureBlock failure={data.clubsFailure} title={te("clubs")} />
        ) : (
          <CamporeeClubsTab
            canDecide={canDecideRows}
            key={listsVersion}
            camporeeId={camporeeId}
            initialClubs={data.clubs}
            isUnionCamporee={isUnion}
            localFieldId={camporee.local_field?.local_field_id ?? camporee.local_field_id ?? null}
            includesAdventurers={camporee.includes_adventurers ?? false}
            includesPathfinders={camporee.includes_pathfinders ?? false}
            includesMasterGuides={camporee.includes_master_guides ?? false}
            onAfterChange={refreshPending}
          />
        );
      } else if (view === "payments") {
        content = data.paymentsFailure ? (
          <FailureBlock failure={data.paymentsFailure} title={te("payments")} />
        ) : (
          <CamporeePaymentsTab
            canDecide={canDecideRows}
            camporeeId={camporeeId}
            initialPayments={data.payments}
            initialMembers={data.members}
            initialOrders={data.paymentOrders}
            membersTotal={membersTotal}
            registrationCost={camporee.registration_cost}
            isUnionCamporee={isUnion}
            onAfterChange={refreshPending}
          />
        );
      } else if (view === "pending") {
        content = data.pendingFailure ? (
          <FailureBlock failure={data.pendingFailure} title={te("pending")} />
        ) : (
          <CamporeePendingQueue
            camporeeId={camporeeId}
            isUnionCamporee={isUnion}
            pending={pending}
            onChanged={onPendingChanged}
            canDecide={canDecidePending}
          />
        );
      } else {
        content = inscripcionesSummary();
      }
      break;
    }
    case "programa": {
      if (view === "staff") {
        content = (
          <CamporeeStaffTab
            camporeeId={camporeeId}
            camporeeType={isUnion ? "union" : "local"}
            canManage={canEditEvents}
          />
        );
      } else {
        content = (
          <Cols
            left={
              data.eventsFailure ? (
                <FailureBlock failure={data.eventsFailure} title={te("events")} />
              ) : (
                <CamporeeEventsTab
                  camporeeId={camporeeId}
                  initialEvents={data.events}
                  availableTemplates={data.availableTemplates}
                  venues={data.venues}
                  camporee={camporee}
                  isUnionCamporee={isUnion}
                  canCreate={canCreateEvents}
                />
              )
            }
            right={[venuesBlock, staffBlock]}
          />
        );
      }
      break;
    }
    case "logistica": {
      const kindProp = isUnion ? "union" : "local";
      if (view === "merchandise") {
        content = <CamporeeOrdersTab camporeeId={camporeeId} camporeeType={kindProp} />;
      } else if (view === "orders") {
        content = <CamporeePaymentOrdersTab camporeeId={camporeeId} camporeeType={kindProp} />;
      } else {
        content = (
          <Cols
            wideLeft
            left={
              <section>
                <GroupLabel>{t("supplies.title")}</GroupLabel>
                <CamporeeSuppliesTab camporeeId={camporeeId} camporeeType={kindProp} />
              </section>
            }
            right={ordersBlock}
          />
        );
      }
      break;
    }
    case "puntuacion": {
      if (!frozen) {
        content = registration ? (
          <ScoringGate phase={phase} sectionsCount={sectionsCount} registration={registration} />
        ) : null;
      } else if (data.scoresFailure) {
        content = <FailureBlock failure={data.scoresFailure} title={te("scores")} />;
      } else {
        content = (
          <div className="space-y-6">
            <EventJudgeAssignmentsPanel
              camporeeId={camporeeId}
              isUnionCamporee={isUnion}
              events={data.events}
              judges={data.judges}
              assignmentsByEvent={data.assignmentsByEvent}
              targetsByEvent={data.scoringTargetsByEvent}
              rubricsByEvent={data.rubricsByEvent}
              canEdit={canEditJudgeAssignments}
            />
            <CamporeeJudgesPanel
              camporeeId={camporeeId}
              isUnionCamporee={isUnion}
              judges={data.judges}
              judgeCandidates={data.judgeCandidates}
              judgeCandidatesError={data.judgeCandidatesError}
              canEdit={canEditJudgeAssignments && phase !== "finished"}
            />
            <Cols
              left={
                <>
                  {standingsFull}
                  {scoringEnabledEvents.length > 0 && (
                    <section>
                      <GroupLabel>{t("standings.byEvent")}</GroupLabel>
                      <CamporeeScoreBreakdown breakdown={data.scoreBreakdown} />
                    </section>
                  )}
                </>
              }
              right={progressBlock}
            />
          </div>
        );
      }
      break;
    }
    case "datos": {
      content = (
        <Cols left={datosBlock} right={[datesBlock, venuesBlock]} />
      );
      break;
    }
  }

  function inscripcionesSummary(): ReactNode {
    const balance = computePaymentBalance(
      data.members,
      data.payments,
      camporee.registration_cost,
      membersTotal,
      inscriptionCreditsFromOrders(data.paymentOrders),
    );
    return (
      <Cols
        left={[pendingBlock(false), sectionsBlock]}
        right={[
          <MoneyBlock
            key="money"
            failure={data.paymentsFailure}
            paidMembers={balance.paidCount}
            collected={balance.collectedApproved}
            ordersToReview={data.paymentOrders.filter((o) => o.status === "PROOF_SUBMITTED").length}
            latePayments={pending.payments.length}
            href={href}
          />,
          datesBlock,
        ]}
      />
    );
  }

  const scoreSheet = (
    <ScoreEntrySheet
      open={scoreSheetOpen}
      onOpenChange={setScoreSheetOpen}
      camporeeId={camporeeId}
      isUnionCamporee={isUnion}
      events={data.events}
      rubricsByEvent={data.rubricsByEvent}
      targetsByEvent={data.scoringTargetsByEvent}
      judges={data.judges}
      assignmentsByEvent={data.assignmentsByEvent}
      canEdit={canEditEvents}
    />
  );

  void canWrite;
  const showScoreSheet = tab === "puntuacion" && frozen && !data.scoresFailure;

  return (
    <div className="w-full min-w-0 space-y-5">
      <UrlTabs tabs={tabs} defaultValue="ahora" ariaLabel={tdet("groupsLabel")} />
      {viewOptions.length > 1 && (
        <Segmented
          options={viewOptions}
          value={view ?? viewOptions[0]?.value ?? ""}
          onChange={selectView}
          label={tdet("viewsLabel", { group: t(`tabs.${tab}`) })}
        />
      )}
      <div role="tabpanel" className="min-w-0">
        {content}
      </div>
      {showScoreSheet && scoreSheet}
    </div>
  );
}
