"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { BoardHeader, KindSwitch, PeriodBar, SEGMENT_GROUP, SEGMENT_ITEM } from "@/components/reports/board/board-chrome";
import { StateChip } from "@/components/reports/board/chips";
import {
  DeliverLateButton,
  GenerateOneButton,
  RecalculateButton,
  ReportPdfButton,
} from "@/components/reports/board/report-actions";
import {
  MonthlyGroups,
  MonthlyStatus,
  MonthsLine,
  Note,
  PeriodicGroups,
  PeriodicStatus,
} from "@/components/reports/board/report-content";
import { sectionTitle, type BoardActions } from "@/components/reports/board/section-sheets";
import type {
  MonthlySectionReport,
  PeriodicSectionReport,
  ReportKind,
} from "@/lib/api/reports-delivery";
import { REPORTS_BASE, boardHref, encodeScope, sectionReportHref, type Crumb } from "@/lib/reports/board-url";
import { monthlyChip, periodicChip } from "@/lib/reports/delivery-model";
import {
  formatPeriodParam,
  monthInSentence,
  monthTitle,
  periodOfKind,
  quarterLabel,
  stepPeriod,
  yearSpan,
  type PeriodRef,
  type YearBounds,
} from "@/lib/reports/period";

type Territory = { level: "union" | "local_field"; id: number; name: string };

export type SectionReportViewProps = {
  periodRef: PeriodRef;
  years: readonly YearBounds[];
  /** Year the period belongs to (labels, year end). */
  year: (YearBounds & { name: string }) | null;
  /** Territory crumbs above the club the actor may open (empty for coordinators). */
  territories: readonly Territory[];
  canPeriodic: boolean;
  actions: BoardActions;
  /** Periodic only: when the period closes and whether it closes with the year. */
  closesAt: string | null;
  atYearClose: boolean;
} & (
  | { kind: "monthly"; detail: MonthlySectionReport }
  | { kind: "quarterly" | "annual"; detail: PeriodicSectionReport }
);

/** One section's report for one period, with what can be done about it. */
export function SectionReportView(props: SectionReportViewProps) {
  const t = useTranslations("reportsBoard");
  const locale = useLocale();
  const router = useRouter();
  const { kind, periodRef, years, year } = props;
  const row = props.detail.row;
  const sectionId = row.club_section_id;
  const period = formatPeriodParam(periodRef);
  const refresh = () => router.refresh();
  const bounds = year ?? { start_date: "", end_date: "" };

  const periodLabel =
    periodRef.kind === "monthly"
      ? monthTitle(periodRef.year, periodRef.month, locale)
      : periodRef.kind === "quarterly"
        ? quarterLabel(bounds, periodRef.quarter, locale)
        : t("period.annualLabel", { span: yearSpan(bounds) });

  const base = REPORTS_BASE[kind];
  const crumbs: Crumb[] = [
    { key: "reports", label: t("title"), href: boardHref(base, { period }) },
    ...props.territories.map((item) => ({
      key: `${item.level}:${item.id}`,
      label: item.name,
      href: boardHref(base, { period, scope: encodeScope(item.level, item.id) }),
    })),
    ...(row.club && props.territories.length
      ? [{ key: "club", label: row.club.name, href: boardHref(base, { period, scope: encodeScope("club", row.club.club_id) }) }]
      : []),
    { key: "here", label: `${row.club_type?.name ?? ""} · ${periodLabel}` },
  ];

  const hrefOf = (ref: PeriodRef | null) => (ref ? sectionReportHref(sectionId, ref.kind, formatPeriodParam(ref)) : null);
  const kindHrefs: Partial<Record<ReportKind, string>> = {};
  if (props.canPeriodic) {
    for (const k of ["monthly", "quarterly", "annual"] as const) {
      const href = hrefOf(periodOfKind(periodRef, k, years));
      if (href) kindHrefs[k] = href;
    }
  }

  const what =
    periodRef.kind === "monthly"
      ? t("sheet.monthlyWhat", { month: monthInSentence(periodRef.month, locale), section: sectionTitle(row) })
      : t("sheet.periodicWhat", { period: periodLabel, section: sectionTitle(row) });
  const reportId = props.kind === "monthly" ? props.detail.row.monthly_report_id : props.detail.row.report_id;
  const hasDocument =
    props.kind === "monthly"
      ? Boolean(reportId) && (props.detail.row.state === "delivered" || props.detail.row.state === "empty")
      : Boolean(reportId);
  const chip = props.kind === "monthly" ? monthlyChip(props.detail.row.state) : periodicChip(props.detail.row);

  const siblings = props.kind === "monthly" ? props.detail.section.siblings : [];
  const sectionSwitch =
    siblings.length > 0 ? (
      <nav aria-label={t("page.sectionSwitch")} className={SEGMENT_GROUP}>
        {[{ club_section_id: sectionId, club_type: row.club_type }, ...siblings]
          .sort((a, b) => (a.club_type?.club_type_id ?? 0) - (b.club_type?.club_type_id ?? 0))
          .map((sibling) => (
            <Link
              key={sibling.club_section_id}
              href={sectionReportHref(sibling.club_section_id, kind, period)}
              aria-current={sibling.club_section_id === sectionId ? "page" : undefined}
              className={SEGMENT_ITEM}
            >
              <ClubTypeLogo name={sibling.club_type?.name} height={16} />
              {sibling.club_type?.name}
            </Link>
          ))}
      </nav>
    ) : null;

  const place = [row.local_field?.name, row.union?.name].filter(Boolean).join(" · ");

  let body: React.ReactNode;
  if (props.kind === "monthly" && periodRef.kind === "monthly") {
    const monthly = props.detail;
    const canDeliver =
      props.actions.deliverLate && monthly.row.state === "late" && monthly.row.late_reason !== "year_closed";
    body = (
      <>
        <MonthlyStatus
          row={monthly.row}
          yearEnd={year?.end_date ?? null}
          actions={
            canDeliver ? (
              <DeliverLateButton
                sectionId={sectionId}
                year={periodRef.year}
                month={periodRef.month}
                monthName={monthInSentence(periodRef.month, locale)}
                what={what}
                onDone={refresh}
              />
            ) : null
          }
        />
        {monthly.row.state === "late" ? <Note>{t("status.lateNote")}</Note> : null}
        <MonthlyGroups detail={monthly} />
      </>
    );
  } else if (props.kind !== "monthly" && periodRef.kind !== "monthly") {
    const periodic = props.detail;
    const yearId = periodRef.yearId;
    const quarter = periodRef.kind === "quarterly" ? periodRef.quarter : null;
    const current = periodic.row;
    const statusActions = !current.report_id ? (
      props.actions.generate ? (
        <GenerateOneButton sectionId={sectionId} kind={props.kind} yearId={yearId} quarter={quarter} what={what} onDone={refresh} />
      ) : null
    ) : current.status === "closed" && props.actions.regenerate ? (
      <RecalculateButton reportId={current.report_id} kind={props.kind} what={what} onDone={refresh} />
    ) : null;
    body = (
      <>
        <PeriodicStatus
          row={current}
          periodLabel={periodLabel}
          closesAt={props.closesAt}
          atYearClose={props.atYearClose}
          actions={statusActions}
          note={current.status === "closed" && props.actions.regenerateNote ? t("status.closed.assistantNote") : undefined}
        />
        <MonthsLine
          months={periodic.months}
          status={current.status}
          monthHref={(y, m) => sectionReportHref(sectionId, "monthly", formatPeriodParam({ kind: "monthly", year: y, month: m }))}
        />
        {periodic.report?.computed_data ? <PeriodicGroups data={periodic.report.computed_data} /> : null}
      </>
    );
  }

  return (
    <div className="space-y-5">
      <BoardHeader
        crumbs={crumbs}
        title={sectionTitle(row)}
        titleLeading={<ClubTypeLogo name={row.club_type?.name} slug={row.club_type?.slug} height={28} />}
        titleTrailing={<StateChip chip={chip} />}
        context={[place, t(`kindName.${kind}`)].filter(Boolean).join(" · ")}
        actions={hasDocument && reportId ? <ReportPdfButton kind={kind} reportId={reportId} what={what} /> : null}
      />
      <div className="flex flex-wrap items-center gap-3">
        <PeriodBar
          kindSwitch={<KindSwitch current={kind} hrefs={kindHrefs} />}
          label={periodLabel}
          prev={{ href: hrefOf(stepPeriod(periodRef, -1, years)), label: t(`period.prev.${kind}`) }}
          next={{ href: hrefOf(stepPeriod(periodRef, 1, years)), label: t(`period.next.${kind}`) }}
        />
        {sectionSwitch}
      </div>
      {body}
    </div>
  );
}
