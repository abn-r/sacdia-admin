"use client";

import { camporeeJudgeName } from "@/lib/camporees/judge-name";
import { Award, Lock, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ErrorState } from "@/components/shared/error-state";
import { UserAvatar } from "@/components/users/user-avatar";
import {
  ClubRegistrationActions,
  type ClubRegistrationActionsProps,
} from "@/components/camporees/club-registration-actions";
import {
  EventScoreEntryPanel,
  type EventScoreEntryPanelProps,
} from "@/components/camporee-scoring/event-score-entry-panel";
import {
  Group,
  GroupLabel,
  InfoRow,
  LabelButton,
  LabelLink,
  Meter,
  StateRow,
} from "@/components/camporees/camporee-panel-ui";
import type { Href } from "@/components/camporees/camporee-blocks";
import type { BackendCamporeeEvent } from "@/lib/api/camporee-events";
import type {
  CamporeeEventJudgeAssignment,
  CamporeeJudge,
  CamporeeLeaderboard,
  CamporeeScoringTarget,
} from "@/lib/api/camporee-scoring";
import type { CamporeePhase } from "@/lib/api/camporees";
import type { LoadFailure } from "@/lib/camporees/detail-data";
import { orderResults } from "@/lib/camporee-events/results-order";
import { formatCalendarDate, formatTabularNumber } from "@/lib/format-locale";

/** Registration still open: scoring has no frozen sections to work on. */
export function ScoringGate({
  phase,
  sectionsCount,
  registration,
}: {
  phase: CamporeePhase;
  sectionsCount: number;
  registration: ClubRegistrationActionsProps;
}) {
  const t = useTranslations("camporees.panel.gate");
  return (
    <section>
      <GroupLabel>{t("label")}</GroupLabel>
      <Group>
        <StateRow
          icon={Lock}
          tone="warning"
          title={t("title")}
          text={phase === "registration_open" ? t("bodyOpen", { count: sectionsCount }) : t("bodyNotOpen")}
        >
          {phase === "registration_open" && registration.canManage && (
            <ClubRegistrationActions {...registration} />
          )}
        </StateRow>
      </Group>
    </section>
  );
}

/** Compact roster for Ahora (registration closed): first five judges and a link to all. */
export function JudgesCompact({
  judges,
  assignmentsByEvent,
  failure,
  href,
}: {
  judges: CamporeeJudge[];
  assignmentsByEvent: Record<number, CamporeeEventJudgeAssignment[]>;
  failure: LoadFailure | null;
  href: Href;
}) {
  const t = useTranslations("camporees.panel.roster");
  const active = judges.filter((j) => j.active);
  const countOf = (judge: CamporeeJudge) =>
    Object.values(assignmentsByEvent)
      .flat()
      .filter((a) => a.active && a.camporee_judge_id === judge.camporee_judge_id).length;
  return (
    <section>
      <GroupLabel aside={<LabelLink href={href("puntuacion")}>{t("viewAll")}</LabelLink>}>
        {t("title")}
        {!failure && <span className="ml-1.5 font-normal tabular-nums">{active.length}</span>}
      </GroupLabel>
      {failure ? (
        <ErrorState kind={failure.kind} detail={failure.detail} title={t("loadFailed")} retry variant="inline" />
      ) : (
        <Group>
          {active.length === 0 ? (
            <StateRow icon={Award} title={t("emptyTitle")} text={t("emptyText")} />
          ) : (
            active.slice(0, 5).map((judge) => {
              const n = countOf(judge);
              return (
                <div key={judge.camporee_judge_id} className="flex min-h-12 items-center gap-3 px-3.5 py-2 text-sm">
                  <UserAvatar src={judge.user_image} name={camporeeJudgeName(judge)} email={judge.email} size={28} />
                  <span className="min-w-0 flex-1 truncate font-medium">{camporeeJudgeName(judge) || judge.user_id}</span>
                  <span className="shrink-0 text-[13px] text-muted-foreground">
                    {n > 0 ? t("assignments", { count: n }) : t("unassigned")}
                  </span>
                </div>
              );
            })
          )}
          {active.length > 5 && (
            <div className="px-3.5 py-2 text-[13px] text-muted-foreground tabular-nums">
              {t("countOf", { shown: 5, total: active.length })}
            </div>
          )}
        </Group>
      )}
    </section>
  );
}

function scoredCount(targets: CamporeeScoringTarget[] | undefined): number {
  return (targets ?? []).filter((target) => Boolean(target.active_result_id)).length;
}

/** Avance de la puntuación: sections scored per scoring event. */
/** `starts_at` is only the hour ("09:00"): the day comes from `day_number`. */
function eventStart(startDate: string, event: BackendCamporeeEvent, locale: string): string {
  const day = new Date(`${startDate.slice(0, 10)}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + Math.max(0, (event.day_number ?? 1) - 1));
  const date = formatCalendarDate(day.toISOString().slice(0, 10), locale, "short");
  return event.starts_at ? `${date}, ${event.starts_at}` : date;
}

export function ProgressBlock({
  events,
  targetsByEvent,
  startDate,
  phase,
  canRegister,
  onRegister,
}: {
  events: BackendCamporeeEvent[];
  targetsByEvent: Record<number, CamporeeScoringTarget[]>;
  startDate?: string | null;
  phase: CamporeePhase;
  canRegister: boolean;
  onRegister: () => void;
}) {
  const t = useTranslations("camporees.panel.progress");
  const locale = useLocale();
  const scoring = events.filter((e) => e.scoring_enabled);
  const started = phase === "in_progress" || phase === "finished";
  return (
    <section>
      <GroupLabel
        aside={canRegister && phase === "in_progress" ? <LabelButton onClick={onRegister}>{t("register")}</LabelButton> : undefined}
      >
        {t("title")}
      </GroupLabel>
      <Group>
        {scoring.length === 0 ? (
          <StateRow icon={Award} title={t("emptyTitle")} text={t("emptyText")} />
        ) : (
          scoring.map((event) => {
            const targets = targetsByEvent[event.camporee_event_id] ?? [];
            return (
              <div
                key={event.camporee_event_id}
                className="flex min-h-10 items-center justify-between gap-4 px-3.5 py-2.5 text-sm"
              >
                <span className="min-w-0 truncate text-muted-foreground">{event.title}</span>
                <span className="shrink-0 font-medium">
                  {started ? (
                    <Meter
                      done={scoredCount(targets)}
                      total={targets.length}
                      label={t("meter", { done: scoredCount(targets), total: targets.length })}
                    />
                  ) : (
                    <span className="font-normal text-muted-foreground">
                      {startDate
                        ? t("startsOn", { date: eventStart(startDate, event, locale) })
                        : t("notStarted")}
                    </span>
                  )}
                </span>
              </div>
            );
          })
        )}
      </Group>
    </section>
  );
}

/** Tabla de posiciones, short version for Ahora (top 5). */
export function StandingsTop({
  leaderboard,
  phase,
  startDate,
  href,
  top = 5,
}: {
  leaderboard: CamporeeLeaderboard | null;
  phase: CamporeePhase;
  startDate: string;
  href: Href;
  top?: number;
}) {
  const t = useTranslations("camporees.panel.standings");
  const locale = useLocale();
  const rows = orderResults(leaderboard?.rows ?? []).slice(0, top);
  // The `own` view has no positions (`rank: null`); never number it.
  const withRank = rows.some((row) => row.rank != null);
  return (
    <section>
      <GroupLabel aside={<LabelLink href={href("puntuacion")}>{t("viewFull")}</LabelLink>}>{t("title")}</GroupLabel>
      <Group>
        {rows.length === 0 ? (
          <StateRow
            icon={Trophy}
            title={t("emptyTitle")}
            text={t("emptyText", { date: formatCalendarDate(startDate, locale, "short") })}
          />
        ) : (
          rows.map((row) => (
            <InfoRow
              key={row.club_section_id}
              icon={undefined}
              title={
                <span className="flex items-center gap-3">
                  {withRank && (
                    <span className="w-5 text-right text-muted-foreground tabular-nums">{row.rank ?? "—"}</span>
                  )}
                  <span className="truncate">{row.club_name ?? "—"}</span>
                </span>
              }
              subtitle={<span className={withRank ? "pl-8" : undefined}>{row.section_name ?? ""}</span>}
              end={<span className="font-medium tabular-nums">{formatTabularNumber(row.total_awarded_points)}</span>}
            />
          ))
        )}
        {rows.length > 0 && phase !== "finished" && (
          <div className="px-3.5 py-2 text-[13px] text-muted-foreground">{t("partial")}</div>
        )}
      </Group>
    </section>
  );
}

/** Existing score entry, opened as a sheet from «Registrar puntaje». */
export function ScoreEntrySheet({
  open,
  onOpenChange,
  ...panel
}: EventScoreEntryPanelProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("camporees.panel.progress");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 overflow-y-auto data-[side=right]:sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>{t("sheetTitle")}</SheetTitle>
          <SheetDescription>{t("sheetDescription")}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <EventScoreEntryPanel {...panel} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
