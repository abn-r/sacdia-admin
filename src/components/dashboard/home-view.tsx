import Link from "next/link";
import type { ReactNode } from "react";
import { Building2, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { HomeChildrenTable } from "@/components/dashboard/home-children-table";
import { HomeClubsTable, type HomeClubRow } from "@/components/dashboard/home-clubs-table";
import { HomeHeader, type HomeHeaderProps } from "@/components/dashboard/home-header";
import { HomeMore } from "@/components/dashboard/home-more";
import { HomeQueueBoard } from "@/components/dashboard/home-queue-board";
import {
  HomeClubsField,
  HomeSectionsField,
  HomeTerritoryField,
} from "@/components/dashboard/home-territory-field";
import { HomeWorkField } from "@/components/dashboard/home-work-field";
import { ErrorState } from "@/components/shared/error-state";
import { SummaryField } from "@/components/shared/summary-field";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import type { OperationsDashboardChild, OperationsDashboardData } from "@/lib/api/operations-dashboard";
import type { HomeQueues } from "@/lib/dashboard/home-queues";
import { isClubsScope, type HomeMode } from "@/lib/dashboard/operations-home";

export type HomeQueuesBlock = { ok: true; data: HomeQueues } | { ok: false; error: ErrorStateFromError };

/** Only the «Por atender» field shows the failure; the rest of Inicio renders. */
function HomeQueuesError({ error, stretch }: { error: ErrorStateFromError; stretch?: boolean }) {
  const t = useTranslations("dashboardHub.home.work");
  return (
    <SummaryField variant="single" stretch={stretch} title={t("title")}>
      <div className="space-y-1">
        <ErrorState variant="inline" kind={error.kind} detail={error.detail} title={t("errorTitle")} retry />
        <p className="text-sm text-muted-foreground">{t("errorText")}</p>
      </div>
    </SummaryField>
  );
}

const PAIR = "grid gap-4 lg:grid-cols-[7fr_5fr] lg:items-stretch";

export type HomePastorViewProps = {
  header: HomeHeaderProps;
  queues: HomeQueuesBlock;
  /** «Mis clubes» row, only when he can open the clubs screen. */
  clubsHref: string | null;
};

/**
 * The pastor's Inicio: his three queues, full width, and a quiet way to his
 * clubs. No dashboard read: it does not open to him (R5).
 */
export function HomePastorView({ header, queues, clubsHref }: HomePastorViewProps) {
  const t = useTranslations("dashboardHub.home.pastorClubs");
  return (
    <div className="space-y-6">
      <HomeHeader {...header} scopeKind="district" />
      {queues.ok ? <HomeWorkField queues={queues.data} variant="pastor" /> : <HomeQueuesError error={queues.error} />}
      {clubsHref ? (
        <Link
          href={clubsHref}
          className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-5 py-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-6"
        >
          <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">{t("title")}</span>
            <span className="block text-xs text-muted-foreground">{t("text")}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

export type HomeViewProps = {
  header: HomeHeaderProps;
  mode: HomeMode;
  data: OperationsDashboardData;
  queues: HomeQueuesBlock;
  /** Scope named mid-sentence: «todo el sistema», «Unión Cordillera». */
  scopeName: string;
  /** Month of the reports («noviembre»), `null` before the first closed month. */
  monthLabel: string | null;
  drillHref: (child: OperationsDashboardChild) => string;
  /** Clubs of the scope, ranked, with the club link only when the actor can open it. */
  clubRows: HomeClubRow[];
  /** «Progreso anual» band, already gated on the screen access (a Suspense slot). */
  band?: ReactNode;
};

/**
 * Inicio of the dispatch roles (work first: «Por atender», «Bandejas», then
 * their clubs) and of the supervise roles (territory first, then the queues).
 */
export function HomeView({
  header,
  mode,
  data,
  queues,
  scopeName,
  monthLabel,
  drillHref,
  clubRows,
  band,
}: HomeViewProps) {
  const t = useTranslations("dashboardHub.home.clubsTable");
  const supervise = mode === "supervise";
  const coordinator = data.meta.scope.level === "coordinator";
  const clubsScope = isClubsScope(data.meta.scope);
  const hasMonth = monthLabel !== null;

  const workField = queues.ok ? (
    <HomeWorkField queues={queues.data} variant={supervise ? "narrow" : "wide"} />
  ) : (
    <HomeQueuesError error={queues.error} stretch />
  );

  const territoryField = coordinator ? (
    <HomeSectionsField data={data} monthLabel={monthLabel} />
  ) : clubsScope ? (
    <HomeClubsField data={data} supervise={supervise} scopeName={data.meta.scope.name} hasMonth={hasMonth} />
  ) : (
    <HomeTerritoryField
      data={data}
      variant={supervise ? "wide" : "narrow"}
      scopeName={scopeName}
      monthLabel={monthLabel}
      drillHref={drillHref}
    />
  );

  const territoryBlock = clubsScope ? (
    <HomeClubsTable
      title={coordinator ? t("titleSections") : supervise ? t("titleOf", { scope: scopeName }) : t("titleMine")}
      rows={clubRows}
      monthLabel={monthLabel}
      limit={supervise ? 10 : 6}
    />
  ) : (
    <HomeChildrenTable data={data} scopeName={scopeName} monthLabel={monthLabel} drillHref={drillHref} />
  );

  const board = queues.ok && queues.data.rows.length > 0 ? (
    <HomeQueueBoard queues={queues.data} compact={supervise} />
  ) : null;

  return (
    <div className="space-y-6">
      <HomeHeader {...header} />
      <div className={PAIR}>
        {supervise ? territoryField : workField}
        {supervise ? workField : territoryField}
      </div>
      {supervise ? territoryBlock : board}
      {supervise ? board : territoryBlock}
      {band}
      <HomeMore summary={data.summary} />
    </div>
  );
}
