"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Files } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { AttentionSheet, type SheetWalk } from "@/components/reports/board/attention-sheet";
import { StateChip } from "@/components/reports/board/chips";
import {
  DeliverLateButton,
  GenerateOneButton,
  RecalculateButton,
  ReportPdfButton,
} from "@/components/reports/board/report-actions";
import {
  Facts,
  MonthlyGroups,
  MonthlyStatus,
  MonthsLine,
  Note,
  PeriodicGroups,
  PeriodicStatus,
  monthlyFacts,
  periodicFacts,
} from "@/components/reports/board/report-content";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getMonthlySectionReport,
  getPeriodicSectionReport,
  type MonthlyDeliveryRow,
  type PeriodicDeliveryRow,
  type PeriodicKind,
} from "@/lib/api/reports-delivery";
import { useFormatCurrency } from "@/lib/format-locale";
import { sectionReportHref } from "@/lib/reports/board-url";
import { monthlyChip, periodicChip } from "@/lib/reports/delivery-model";
import { formatPeriodParam, monthInSentence } from "@/lib/reports/period";

export type BoardActions = {
  deliverLate: boolean;
  generate: boolean;
  regenerate: boolean;
  /** Can generate but not recalculate: say why «Recalcular» is missing. */
  regenerateNote: boolean;
};

type SectionRefs = Pick<MonthlyDeliveryRow, "club" | "club_type" | "local_field" | "club_section_id">;

export function sectionTitle(row: Pick<SectionRefs, "club" | "club_type">): string {
  return [row.club?.name, row.club_type?.name].filter(Boolean).join(" · ");
}

function SheetLoading() {
  return (
    <div className="space-y-3" aria-busy="true">
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-lg" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  );
}

function SheetLogo({ row }: { row: Pick<SectionRefs, "club_type"> }) {
  return <ClubTypeLogo name={row.club_type?.name} slug={row.club_type?.slug} height={32} />;
}

export const monthlyDetailKey = (sectionId: number, year: number, month: number) =>
  ["reports", "monthly-section", sectionId, year, month] as const;
export const periodicDetailKey = (sectionId: number, kind: PeriodicKind, yearId: number, quarter: number | null) =>
  ["reports", "periodic-section", sectionId, kind, yearId, quarter] as const;

/** Sheet of a monthly report in «Por atender». */
export function MonthlySectionSheet({
  row,
  year,
  month,
  yearEnd,
  walk,
  actions,
  onClose,
  onRow,
}: {
  row: MonthlyDeliveryRow;
  year: number;
  month: number;
  yearEnd: string | null;
  walk: SheetWalk | null;
  actions: BoardActions;
  onClose: () => void;
  /** The row as the sheet last saw it: the frozen list shows its new state. */
  onRow: (row: MonthlyDeliveryRow) => void;
}) {
  const t = useTranslations("reportsBoard");
  const tFacts = useTranslations("reportsBoard.facts");
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const formatCurrency = useFormatCurrency();
  const sectionId = row.club_section_id;
  const query = useQuery({
    queryKey: monthlyDetailKey(sectionId, year, month),
    queryFn: () => getMonthlySectionReport(sectionId, year, month),
  });
  const detail = query.data;
  const current = detail?.row ?? row;

  useEffect(() => {
    if (detail?.row) onRow(detail.row);
  }, [detail, onRow]);

  const monthName = monthInSentence(month, locale);
  const what = t("sheet.monthlyWhat", { month: monthName, section: sectionTitle(row) });
  const period = formatPeriodParam({ kind: "monthly", year, month });
  const canDeliver = actions.deliverLate && current.state === "late" && current.late_reason !== "year_closed";

  const afterChange = (next?: MonthlyDeliveryRow) => {
    if (next) onRow(next);
    void queryClient.invalidateQueries({ queryKey: monthlyDetailKey(sectionId, year, month) });
    router.refresh();
  };

  return (
    <AttentionSheet
      open
      onClose={onClose}
      title={sectionTitle(row)}
      description={t("sheet.monthlySub", { month: monthName, field: row.local_field?.name ?? "—" })}
      leading={<SheetLogo row={row} />}
      chips={<StateChip chip={monthlyChip(current.state)} />}
      walk={walk}
      links={
        <>
          <Button asChild variant="outline" size="sm">
            <Link href={sectionReportHref(sectionId, "monthly", period)}>
              <Files aria-hidden />
              {t("sheet.openFull")}
            </Link>
          </Button>
          {current.monthly_report_id && (current.state === "delivered" || current.state === "empty") ? (
            <ReportPdfButton kind="monthly" reportId={current.monthly_report_id} what={what} />
          ) : null}
        </>
      }
    >
      <MonthlyStatus
        row={current}
        yearEnd={yearEnd}
        actions={
          canDeliver ? (
            <DeliverLateButton
              sectionId={sectionId}
              year={year}
              month={month}
              monthName={monthName}
              what={what}
              onDone={afterChange}
            />
          ) : null
        }
      />
      {current.state === "late" ? <Note>{t("status.lateNote")}</Note> : null}
      {query.isPending ? (
        <SheetLoading />
      ) : query.isError ? (
        <ErrorState variant="inline" {...errorStateFromError(query.error)} onRetry={() => void query.refetch()} />
      ) : detail ? (
        <>
          <Facts items={monthlyFacts(detail, (key) => tFacts(key), formatCurrency)} />
          <MonthlyGroups detail={detail} essential />
        </>
      ) : null}
    </AttentionSheet>
  );
}

/** Sheet of a quarterly or annual report in «Por atender». */
export function PeriodicSectionSheet({
  row,
  kind,
  yearId,
  quarter,
  periodLabel,
  closesAt,
  atYearClose,
  walk,
  actions,
  onClose,
  onRow,
}: {
  row: PeriodicDeliveryRow;
  kind: PeriodicKind;
  yearId: number;
  quarter: number | null;
  periodLabel: string;
  closesAt: string | null;
  atYearClose: boolean;
  walk: SheetWalk | null;
  actions: BoardActions;
  onClose: () => void;
  onRow: (row: PeriodicDeliveryRow) => void;
}) {
  const t = useTranslations("reportsBoard");
  const tFacts = useTranslations("reportsBoard.facts");
  const router = useRouter();
  const queryClient = useQueryClient();
  const formatCurrency = useFormatCurrency();
  const sectionId = row.club_section_id;
  const key = periodicDetailKey(sectionId, kind, yearId, quarter);
  const query = useQuery({
    queryKey: key,
    queryFn: () =>
      getPeriodicSectionReport(sectionId, {
        kind,
        ecclesiastical_year_id: yearId,
        ...(kind === "quarterly" && quarter ? { quarter } : {}),
      }),
  });
  const detail = query.data;
  const current = detail?.row ?? row;

  useEffect(() => {
    if (detail?.row) onRow(detail.row);
  }, [detail, onRow]);

  const what = t("sheet.periodicWhat", { period: periodLabel, section: sectionTitle(row) });
  const period =
    kind === "quarterly"
      ? formatPeriodParam({ kind, yearId, quarter: quarter ?? 1 })
      : formatPeriodParam({ kind: "annual", yearId });
  const afterChange = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    router.refresh();
  };

  const statusActions = !current.report_id ? (
    actions.generate ? (
      <GenerateOneButton
        sectionId={sectionId}
        kind={kind}
        yearId={yearId}
        quarter={quarter}
        what={what}
        onDone={afterChange}
      />
    ) : null
  ) : current.status === "closed" && actions.regenerate ? (
    <RecalculateButton reportId={current.report_id} kind={kind} what={what} onDone={afterChange} />
  ) : null;

  return (
    <AttentionSheet
      open
      onClose={onClose}
      title={sectionTitle(row)}
      description={t("sheet.periodicSub", {
        kind: t(`kindName.${kind}`),
        period: periodLabel,
        field: row.local_field?.name ?? "—",
      })}
      leading={<SheetLogo row={row} />}
      chips={<StateChip chip={periodicChip(current)} />}
      walk={walk}
      links={
        <>
          <Button asChild variant="outline" size="sm">
            <Link href={sectionReportHref(sectionId, kind, period)}>
              <Files aria-hidden />
              {t("sheet.openFull")}
            </Link>
          </Button>
          {current.report_id ? <ReportPdfButton kind={kind} reportId={current.report_id} what={what} /> : null}
        </>
      }
    >
      <PeriodicStatus
        row={current}
        periodLabel={periodLabel}
        closesAt={closesAt}
        atYearClose={atYearClose}
        actions={statusActions}
        note={current.status === "closed" && actions.regenerateNote ? t("status.closed.assistantNote") : undefined}
      />
      {query.isPending ? (
        <SheetLoading />
      ) : query.isError ? (
        <ErrorState variant="inline" {...errorStateFromError(query.error)} onRetry={() => void query.refetch()} />
      ) : detail ? (
        <>
          <MonthsLine months={detail.months} status={current.status} />
          {detail.report?.computed_data ? (
            <>
              <Facts
                items={periodicFacts(current, detail.report.computed_data, (k, values) => tFacts(k, values), formatCurrency)}
              />
              <PeriodicGroups data={detail.report.computed_data} essential />
            </>
          ) : null}
        </>
      ) : null}
    </AttentionSheet>
  );
}
