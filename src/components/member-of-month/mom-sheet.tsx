"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { AttentionSheet, type SheetWalk } from "@/components/reports/board/attention-sheet";
import { StateChip } from "@/components/reports/board/chips";
import { Note } from "@/components/reports/board/report-content";
import { sectionTitle } from "@/components/reports/board/section-sheets";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { errorStateFromError } from "@/lib/api/error-state";
import { getMomSectionHistory, type MomHistoryItem, type MomSectionRow } from "@/lib/api/member-of-month";
import { SHOW_NOT_EVALUATED, momKindChip, notifyChip } from "@/lib/reports/delivery-model";
import { formatInstantDay } from "@/lib/reports/format";
import { monthInSentence, monthTitle } from "@/lib/reports/period";

/** Months of history the sheet asks for: the current one plus a year back. */
const HISTORY_MONTHS = 13;

function EvaluationMeta({ evaluation }: { evaluation: MomSectionRow["evaluation"] }) {
  const t = useTranslations("memberOfMonthBoard.sheet");
  const locale = useLocale();
  if (!evaluation) return null;
  const how =
    evaluation.source === "manual"
      ? evaluation.evaluated_by_name
        ? t("manual", { name: evaluation.evaluated_by_name })
        : t("manualNoName")
      : t("auto");
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div className="rounded-lg bg-muted px-3 py-2">
        <dt className="text-muted-foreground text-xs">{t("evaluation")}</dt>
        <dd className="font-medium text-foreground">{how}</dd>
      </div>
      <div className="rounded-lg bg-muted px-3 py-2">
        <dt className="text-muted-foreground text-xs">{t("when")}</dt>
        <dd className="font-medium text-foreground">{formatInstantDay(evaluation.evaluated_at, locale)}</dd>
      </div>
    </dl>
  );
}

function CurrentMonth({ row }: { row: Pick<MomSectionRow, "kind" | "winners" | "evaluation"> }) {
  const t = useTranslations("memberOfMonthBoard.sheet");
  if (row.kind === "none") return <Note>{t("noneNote")}</Note>;
  if (row.kind === "not_evaluated") return <Note>{t("notEvaluatedNote")}</Note>;
  if (row.kind === "pending") return <Note>{t("pendingNote")}</Note>;
  return (
    <div className="space-y-2">
      <ul className="divide-y text-sm">
        {row.winners.map((winner) => {
          const chip = notifyChip(winner.notified);
          return (
            <li key={winner.user_id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">{winner.name}</span>
                <span className="text-muted-foreground text-xs">{t("points", { count: winner.points })}</span>
              </span>
              {chip ? <StateChip chip={chip} /> : null}
            </li>
          );
        })}
      </ul>
      {row.kind === "tie" ? <p className="text-muted-foreground text-sm">{t("tie", { count: row.winners.length })}</p> : null}
      {row.winners.some((winner) => !winner.notified) ? <Note>{t("unnotifiedNote")}</Note> : null}
    </div>
  );
}

function HistoryList({ items }: { items: readonly MomHistoryItem[] }) {
  const t = useTranslations("memberOfMonthBoard.sheet");
  const locale = useLocale();
  if (items.length === 0) return <p className="text-muted-foreground text-sm">{t("noPrevious")}</p>;
  return (
    <ul className="divide-y text-sm">
      {items.map((item) => {
        const chip = item.kind === "winner" ? null : momKindChip(item.kind);
        const sub =
          item.kind === "none"
            ? t("nobody")
            : item.kind === "not_evaluated"
              ? t("notEvaluated")
              : `${item.winners.map((w) => w.name).join(", ")} · ${t("points", { count: item.points ?? 0 })}`;
        return (
          <li key={`${item.year}-${item.month}`} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block font-medium text-foreground">{monthTitle(item.year, item.month, locale)}</span>
              <span className="block truncate text-muted-foreground text-xs">{sub}</span>
            </span>
            {chip ? <StateChip chip={chip} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Sheet of one section: the month on screen and the months before. Opened
 * from «Por atender» it walks the list; from the other views it is the
 * section's history.
 */
export function MomSheet({
  row,
  year,
  month,
  walk,
  onClose,
}: {
  row: MomSectionRow;
  year: number;
  month: number;
  walk: SheetWalk | null;
  onClose: () => void;
}) {
  const t = useTranslations("memberOfMonthBoard.sheet");
  const locale = useLocale();
  const history = useQuery({
    queryKey: ["member-of-month", "history", row.club_section_id],
    queryFn: () => getMomSectionHistory(row.club_section_id, HISTORY_MONTHS),
  });
  const before = (history.data ?? []).filter(
    (item) =>
      item.year * 12 + item.month < year * 12 + month &&
      item.kind !== "pending" &&
      (SHOW_NOT_EVALUATED || item.kind !== "not_evaluated"),
  );
  const kindChip = momKindChip(row.kind);
  const notice = row.kind === "none" ? null : notifyChip(row.notified);

  return (
    <AttentionSheet
      open
      onClose={onClose}
      title={sectionTitle(row)}
      description={t(walk ? "sub" : "historySub", {
        month: monthInSentence(month, locale),
        field: row.local_field?.name ?? "—",
      })}
      leading={<ClubTypeLogo name={row.club_type?.name} slug={row.club_type?.slug} height={32} />}
      chips={
        kindChip || notice ? (
          <>
            {kindChip ? <StateChip chip={kindChip} /> : null}
            {notice ? <StateChip chip={notice} /> : null}
          </>
        ) : undefined
      }
      walk={walk}
    >
      <section className="space-y-3">
        <h3 className="font-semibold text-foreground text-sm">{monthTitle(year, month, locale)}</h3>
        <CurrentMonth row={row} />
        <EvaluationMeta evaluation={row.evaluation} />
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold text-foreground text-sm">{t("previous")}</h3>
        {history.isPending ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : history.isError ? (
          <ErrorState variant="inline" {...errorStateFromError(history.error)} onRetry={() => void history.refetch()} />
        ) : (
          <HistoryList items={before} />
        )}
      </section>
    </AttentionSheet>
  );
}
