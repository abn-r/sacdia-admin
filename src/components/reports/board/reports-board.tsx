"use client";

import { useCallback, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, CheckCircle2, ChevronDown, Lock, RefreshCw } from "lucide-react";

import { SHEET_PANE_PADDING, walkOf } from "@/components/reports/board/attention-sheet";
import {
  BoardHeader,
  BoardPager,
  KindSwitch,
  PeriodBar,
  ViewSwitch,
  WorkCard,
} from "@/components/reports/board/board-chrome";
import { useExceptionText } from "@/components/reports/board/chips";
import { ChildrenTable, type ChildRow } from "@/components/reports/board/children-table";
import { GenerateMissingButton } from "@/components/reports/board/report-actions";
import {
  MonthlySectionSheet,
  PeriodicSectionSheet,
  sectionTitle,
  type BoardActions,
} from "@/components/reports/board/section-sheets";
import { MonthlyRowsTable, PeriodicRowsTable, type RowTarget } from "@/components/reports/board/section-tables";
import { useBoardSheet } from "@/components/reports/board/use-board-sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { BarLegend, StackedBar, SummaryField, SummaryFieldList, SummaryFieldListItem } from "@/components/shared/summary-field";
import type {
  ChildLevel,
  DeliveryChild,
  DeliveryPage,
  DeliveryScope,
  MonthlyCounts,
  MonthlyDeliveryRow,
  MonthlySummary,
  PeriodicCounts,
  PeriodicDeliveryRow,
  PeriodicKind,
  PeriodicSummary,
  ReportKind,
} from "@/lib/api/reports-delivery";
import { formatCalendarDate } from "@/lib/format-locale";
import {
  REPORTS_BASE,
  boardHref,
  encodeScope,
  sectionReportHref,
  territoryCrumbs,
  type BoardView,
} from "@/lib/reports/board-url";
import {
  clubEntries,
  exceptionTotal,
  flatEntries,
  monthlyBreakdown,
  monthlyNeedsAttention,
  orderByAttention,
  periodicBreakdown,
  periodicNeedsAttention,
  type Breakdown,
  type ReportPartKey,
} from "@/lib/reports/delivery-model";
import { daysUntil, formatInstantDay } from "@/lib/reports/format";
import {
  currentMonth,
  formatPeriodParam,
  monthInSentence,
  monthTitle,
  periodOfKind,
  quarterLabel,
  quarterShortLabel,
  stepPeriod,
  yearSpan,
  type PeriodRef,
  type YearBounds,
} from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export type BoardYear = YearBounds & { name: string };

type Common = {
  /** The period as it is in the URL. */
  period: string;
  periodRef: PeriodRef;
  years: readonly BoardYear[];
  view: BoardView;
  page: number;
  scope?: string;
  rootIsAll: boolean;
  /** Quarterly and annual exist for this actor (never for coordinators). */
  canPeriodic: boolean;
  actions: BoardActions;
};

export type ReportsBoardProps = Common &
  (
    | {
        kind: "monthly";
        summary: MonthlySummary;
        attention: DeliveryPage<MonthlyDeliveryRow>;
        sections: DeliveryPage<MonthlyDeliveryRow> | null;
      }
    | {
        kind: PeriodicKind;
        summary: PeriodicSummary;
        attention: DeliveryPage<PeriodicDeliveryRow>;
        sections: DeliveryPage<PeriodicDeliveryRow> | null;
      }
  );

const NEXT_LEVEL: Partial<Record<DeliveryScope["level"], ChildLevel>> = {
  all: "division",
  division: "union",
  union: "local_field",
  local_field: "club",
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function ReportsBoard(props: ReportsBoardProps) {
  const t = useTranslations("reportsBoard");
  const locale = useLocale();
  const router = useRouter();
  const exceptionText = useExceptionText();
  const { kind, summary, period, periodRef, years, view, scope, page } = props;
  const base = REPORTS_BASE[kind];
  const level = summary.scope.level;
  const isCoordinator = level === "coordinator";
  const inCapture = summary.period.state === "capture";
  const yearEnd = summary.ecclesiastical_year.end_date;
  const hrefWith = (patch: Partial<Parameters<typeof boardHref>[1]>) =>
    boardHref(base, { period, scope, view, ...patch });

  const breakdownOf = (counts: MonthlyCounts | PeriodicCounts): Breakdown<ReportPartKey> =>
    kind === "monthly" ? monthlyBreakdown(counts as MonthlyCounts, inCapture) : periodicBreakdown(counts as PeriodicCounts);
  const totals = breakdownOf(summary.totals);

  const scopeName =
    level === "all"
      ? t("work.allName")
      : isCoordinator
        ? t("work.coordinatorName")
        : (summary.scope.name ?? "");

  // ─── Period ─────────────────────────────────────────────────────────────────
  const yearRef = summary.ecclesiastical_year;
  const yearBounds = { start_date: yearRef.start_date, end_date: yearRef.end_date };
  const periodLabel =
    periodRef.kind === "monthly"
      ? monthTitle(periodRef.year, periodRef.month, locale)
      : periodRef.kind === "quarterly"
        ? quarterLabel(yearBounds, periodRef.quarter, locale)
        : t("period.annualLabel", { span: yearSpan(yearBounds) });
  const day = (iso: string | null) => formatInstantDay(iso, locale);
  const yearEndText = formatCalendarDate(yearEnd, locale, "short");
  const periodSub =
    kind === "monthly"
      ? inCapture
        ? summary.period.at_year_close
          ? t("period.monthlyCaptureYearEnd", { date: yearEndText })
          : t("period.monthlyCapture", { date: day(summary.period.cut_at) })
        : summary.period.at_year_close
          ? t("period.monthlyDeliveredYearEnd")
          : t("period.monthlyDelivered", { date: day(summary.period.cut_at) })
      : summary.period.state === "closed"
        ? t("period.periodicClosed")
        : t("period.periodicRunning", { done: summary.period.months_elapsed, total: summary.period.months_total });

  const stepHref = (delta: -1 | 1) => {
    const target = stepPeriod(periodRef, delta, years);
    return target ? boardHref(base, { period: formatPeriodParam(target), scope }) : null;
  };
  const kindHrefs: Partial<Record<ReportKind, string>> = {};
  if (props.canPeriodic && !isCoordinator) {
    for (const k of ["monthly", "quarterly", "annual"] as const) {
      const target = periodOfKind(periodRef, k, years);
      kindHrefs[k] = boardHref(REPORTS_BASE[k], { ...(target ? { period: formatPeriodParam(target) } : {}), scope });
    }
  }

  // ─── Header ─────────────────────────────────────────────────────────────────
  const crumbs = territoryCrumbs(summary.scope, (s) => boardHref(base, { period, scope: s }), props.rootIsAll);
  const parent = level === "local_field" ? summary.scope.path.at(-2)?.name : undefined;
  const context = isCoordinator
    ? t("context.coordinator", { sections: summary.scope.section_count })
    : level === "club"
      ? t("context.club", { sections: summary.scope.section_count })
      : [parent, t("context.territory", { clubs: summary.scope.club_count, sections: summary.scope.section_count })]
          .filter(Boolean)
          .join(" · ");

  // ─── Sheet ──────────────────────────────────────────────────────────────────
  const sheet = useBoardSheet<MonthlyDeliveryRow | PeriodicDeliveryRow>(props.attention.items);
  const sheetOpen = view === "attention" && Boolean(sheet.current);
  const refresh = useCallback(() => router.refresh(), [router]);

  // ─── Field ──────────────────────────────────────────────────────────────────
  const attentionCount = props.attention.total;
  const titleYear = periodRef.kind === "monthly" && periodRef.year !== currentMonth().year;
  const fieldTitle =
    periodRef.kind === "monthly"
      ? t(titleYear ? "field.monthlyTitleYear" : "field.monthlyTitle", {
          month: monthInSentence(periodRef.month, locale),
          year: periodRef.year,
        })
      : periodRef.kind === "quarterly"
        ? t("field.quarterlyTitle", { period: quarterShortLabel(yearBounds, periodRef.quarter, locale) })
        : t("field.annualTitle", { span: yearSpan(yearBounds) });
  const leadText =
    kind === "monthly" ? (inCapture ? t("field.leadCapture") : t("field.leadDelivered")) : t("field.leadPeriodic");
  const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;
  const line: { icon: typeof CalendarDays; text: ReactNode } =
    kind === "monthly"
      ? inCapture
        ? {
            icon: CalendarDays,
            text: summary.period.at_year_close
              ? t.rich("field.lineCaptureYearEnd", { b, date: yearEndText })
              : t.rich("field.lineCapture", { b, date: day(summary.period.cut_at), days: daysUntil(summary.period.cut_at) }),
          }
        : {
            icon: CheckCircle2,
            text: summary.period.at_year_close
              ? t.rich("field.lineDeliveredYearEnd", { b })
              : t.rich("field.lineDelivered", { b, date: day(summary.period.cut_at) }),
          }
      : summary.period.state === "closed"
        ? {
            icon: Lock,
            text: t.rich(summary.period.at_year_close ? "field.lineClosedYearEnd" : "field.lineClosed", {
              b,
              date: day(summary.period.finalized_at),
            }),
          }
        : {
            icon: RefreshCw,
            text: t.rich(summary.period.at_year_close ? "field.lineRunningYearEnd" : "field.lineRunning", {
              b,
              done: summary.period.months_elapsed,
              total: summary.period.months_total,
              date: summary.period.at_year_close ? yearEndText : day(summary.period.closes_at),
            }),
          };
  const LineIcon = line.icon;
  const segments = totals.parts.map((part) => ({ ...part, label: t(`parts.${part.key}`) }));
  const barLabel = `${fieldTitle}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`;

  const children = orderByAttention(
    summary.children as DeliveryChild<MonthlyCounts | PeriodicCounts>[],
    (child) => breakdownOf(child.counts),
  );
  const childHref = (childLevel: ChildLevel, id: number) =>
    childLevel === "section" ? null : boardHref(base, { period, scope: encodeScope(childLevel, id) });

  let aside: { title: string; children: ReactNode } | undefined;
  if (isCoordinator) {
    const top = sheet.rows.slice(0, 5);
    aside = {
      title: t("field.asideTitle"),
      children: top.length ? (
        <SummaryFieldList>
          {top.map((row) => (
            <SummaryFieldListItem
              key={row.club_section_id}
              label={
                <Link href={hrefWith({ view: "attention", open: row.club_section_id })} className="hover:underline">
                  {sectionTitle(row)}
                </Link>
              }
            />
          ))}
        </SummaryFieldList>
      ) : (
        <p className="text-muted-foreground text-sm">{t("field.asideCoordinatorEmpty")}</p>
      ),
    };
  } else if (level !== "club" && level !== "local_field") {
    const top = children.filter((c) => exceptionTotal(c.breakdown) > 0).slice(0, 5);
    aside = {
      title: t("field.asideTitle"),
      children: top.length ? (
        <SummaryFieldList>
          {top.map(({ child, breakdown }) => {
            const href = childHref(child.level, child.id);
            return (
              <SummaryFieldListItem
                key={`${child.level}-${child.id}`}
                label={href ? <Link href={href} className="hover:underline">{child.name}</Link> : child.name}
                value={exceptionText(breakdown.exceptions)}
              />
            );
          })}
        </SummaryFieldList>
      ) : (
        <p className="text-muted-foreground text-sm">{t("field.asideEmpty", { name: scopeName })}</p>
      ),
    };
  } else if (level === "local_field") {
    const top = sheet.rows.slice(0, 5);
    aside = {
      title: t("field.asideTitle"),
      children: top.length ? (
        <SummaryFieldList>
          {top.map((row) => (
            <SummaryFieldListItem
              key={row.club_section_id}
              label={
                <Link href={hrefWith({ view: "attention", open: row.club_section_id })} className="hover:underline">
                  {sectionTitle(row)}
                </Link>
              }
            />
          ))}
        </SummaryFieldList>
      ) : (
        <p className="text-muted-foreground text-sm">{t("field.asideEmpty", { name: scopeName })}</p>
      ),
    };
  }

  const periodicMissing =
    kind !== "monthly" ? (summary.totals as PeriodicCounts).not_generated : 0;
  const canGenerateMissing =
    kind !== "monthly" &&
    props.actions.generate &&
    !isCoordinator &&
    summary.period.state !== "closed" &&
    periodicMissing > 0;

  const foot = (
    <>
      <span>{t("field.computedAt", { date: day(summary.as_of) })}</span>
      <span className="flex flex-wrap items-center gap-2">
        {attentionCount > 0 && view !== "attention" ? (
          <Link
            href={`${hrefWith({ view: "attention", page: undefined, open: undefined })}#board-work`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            {t("field.seeAttention", { count: attentionCount })}
            <ChevronDown className="size-3.5" aria-hidden />
          </Link>
        ) : null}
        {canGenerateMissing && periodRef.kind !== "monthly" ? (
          <GenerateMissingButton
            count={periodicMissing}
            kind={periodRef.kind}
            yearId={periodRef.yearId}
            quarter={periodRef.kind === "quarterly" ? periodRef.quarter : null}
            scope={scope}
            scopeName={scopeName}
            periodLabel={periodRef.kind === "quarterly" ? quarterShortLabel(yearBounds, periodRef.quarter, locale) : yearSpan(yearBounds)}
            closesAt={summary.period.at_year_close ? yearEndText : day(summary.period.closes_at)}
            onDone={refresh}
          />
        ) : null}
      </span>
    </>
  );

  // ─── Work area ──────────────────────────────────────────────────────────────
  const reportHref = (sectionId: number) => sectionReportHref(sectionId, kind, period);
  const pageTarget: RowTarget = { kind: "page", hrefOf: reportHref };
  const sheetTarget: RowTarget = { kind: "sheet", onOpen: sheet.openRow, activeId: sheet.open };
  const periodicContext =
    periodRef.kind === "monthly"
      ? null
      : {
          kind: periodRef.kind,
          yearId: periodRef.yearId,
          quarter: periodRef.kind === "quarterly" ? periodRef.quarter : null,
          periodLabel,
          canGenerate: props.actions.generate,
          canRegenerate: props.actions.regenerate,
          onChanged: refresh,
        };

  const rowsTable = (
    rows: readonly (MonthlyDeliveryRow | PeriodicDeliveryRow)[],
    entries: "flat" | "club" | "type",
    caption: string,
    target: RowTarget,
  ) => {
    if (kind === "monthly" && periodRef.kind === "monthly") {
      const list = rows as MonthlyDeliveryRow[];
      return (
        <MonthlyRowsTable
          entries={entries === "club" ? clubEntries(list, monthlyNeedsAttention) : flatEntries(list, entries === "type" ? "type" : "club")}
          caption={caption}
          target={target}
          month={periodRef.month}
          yearEnd={yearEnd}
        />
      );
    }
    const list = rows as PeriodicDeliveryRow[];
    return (
      <PeriodicRowsTable
        entries={entries === "club" ? clubEntries(list, periodicNeedsAttention) : flatEntries(list, entries === "type" ? "type" : "club")}
        caption={caption}
        target={target}
        context={periodicContext!}
      />
    );
  };

  const pager = (data: DeliveryPage<unknown>) => (
    <BoardPager page={page} total={data.total} limit={data.limit} hrefOf={(p) => hrefWith({ page: p, open: undefined })} />
  );

  const switcher =
    level === "club" ? null : (
      <ViewSwitch
        view={view}
        count={attentionCount}
        territoryHref={hrefWith({ view: "territory", page: undefined, open: undefined })}
        attentionHref={hrefWith({ view: "attention", page: undefined, open: undefined })}
        allLabel={isCoordinator ? t("work.viewAll") : undefined}
      />
    );

  let work: ReactNode;
  if (level === "club") {
    const list = props.sections?.items ?? [];
    const title = t("work.sectionsTitle", { name: scopeName });
    work = (
      <WorkCard title={title} meta={periodLabel}>
        {list.length ? (
          rowsTable(list, "type", title, pageTarget)
        ) : (
          <EmptyState icon={CalendarDays} title={t("empty.clubTitle")} description={t("empty.clubText")} />
        )}
      </WorkCard>
    );
  } else if (view === "attention") {
    const title = t("work.attentionTitle", { name: scopeName });
    work = (
      <WorkCard title={title} meta={t("work.attentionMeta")} switcher={switcher}>
        {sheet.rows.length ? (
          <>
            {rowsTable(sheet.rows, "flat", title, sheetTarget)}
            {pager(props.attention)}
          </>
        ) : (
          <EmptyState icon={CheckCircle2} title={t("empty.attentionTitle")} description={t("empty.attentionText")} />
        )}
      </WorkCard>
    );
  } else if (isCoordinator || level === "local_field") {
    const list = props.sections?.items ?? [];
    const title = isCoordinator ? t("work.coordinatorTitle") : t("work.sectionsTitle", { name: scopeName });
    work = (
      <WorkCard
        title={title}
        meta={isCoordinator ? t("work.sectionsCount", { count: props.sections?.total ?? 0 }) : t("work.sectionsMeta")}
        switcher={switcher}
      >
        {list.length ? (
          <>
            {rowsTable(list, isCoordinator ? "flat" : "club", title, pageTarget)}
            {props.sections ? pager(props.sections) : null}
          </>
        ) : (
          <EmptyState icon={CalendarDays} title={t("empty.sectionsTitle")} description={t("empty.sectionsText")} />
        )}
      </WorkCard>
    );
  } else {
    const childLevel = NEXT_LEVEL[level] ?? "club";
    const levelWord = t(`levels.plural.${childLevel}`);
    const title = t("work.childrenTitle", { level: levelWord, name: scopeName });
    const rows: ChildRow[] = children.map(({ child, breakdown }) => {
      const pc = kind === "monthly" ? null : (child.counts as PeriodicCounts);
      return {
        key: `${child.level}-${child.id}`,
        name: child.name,
        sub:
          child.section_count === 0
            ? child.level === "club"
              ? t("table.clubNotOperating")
              : t("table.noSections")
            : child.level === "club"
              ? undefined
              : t("table.childSub", { clubs: child.club_count, sections: child.section_count }),
        clubTypes: child.level === "club" ? child.club_types : undefined,
        breakdown,
        noneGenerated: Boolean(pc && pc.owed > 0 && pc.not_generated === pc.owed),
        href: childHref(child.level, child.id),
        barLabel: `${child.name}: ${breakdown.parts.map((p) => `${t(`parts.${p.key}`)} ${p.value}`).join(", ")}`,
      };
    });
    work = (
      <WorkCard title={title} meta={t("work.childrenMeta")} switcher={switcher}>
        {rows.length ? (
          <ChildrenTable
            rows={rows}
            levelLabel={t(`levels.singular.${childLevel}`)}
            goodLabel={
              kind === "monthly" ? (inCapture ? t("table.goodCapture") : t("table.goodMonthly")) : t("table.goodPeriodic")
            }
            caption={`${title}: ${periodLabel}`}
          />
        ) : (
          <EmptyState icon={CalendarDays} title={t("empty.sectionsTitle")} description={t("empty.sectionsText")} />
        )}
      </WorkCard>
    );
  }

  // ─── Sheet ──────────────────────────────────────────────────────────────────
  const ids = sheet.rows.map((row) => row.club_section_id);
  const walk = walkOf(ids, sheet.open, sheet.step);
  let sheetNode: ReactNode = null;
  if (sheetOpen && sheet.current) {
    if (periodRef.kind === "monthly") {
      sheetNode = (
        <MonthlySectionSheet
          key={sheet.current.club_section_id}
          row={sheet.current as MonthlyDeliveryRow}
          year={periodRef.year}
          month={periodRef.month}
          yearEnd={yearEnd}
          walk={walk}
          actions={isCoordinator ? NO_ACTIONS : props.actions}
          onClose={sheet.close}
          onRow={sheet.remember as (row: MonthlyDeliveryRow) => void}
        />
      );
    } else {
      sheetNode = (
        <PeriodicSectionSheet
          key={sheet.current.club_section_id}
          row={sheet.current as PeriodicDeliveryRow}
          kind={periodRef.kind}
          yearId={periodRef.yearId}
          quarter={periodRef.kind === "quarterly" ? periodRef.quarter : null}
          periodLabel={periodLabel}
          closesAt={summary.period.at_year_close ? yearEnd : summary.period.closes_at}
          atYearClose={summary.period.at_year_close}
          walk={walk}
          actions={props.actions}
          onClose={sheet.close}
          onRow={sheet.remember as (row: PeriodicDeliveryRow) => void}
        />
      );
    }
  }

  return (
    <div className="space-y-5">
      <BoardHeader crumbs={crumbs} title={t("title")} context={context} />
      <PeriodBar
        kindSwitch={<KindSwitch current={kind} hrefs={kindHrefs} />}
        label={periodLabel}
        sub={periodSub}
        prev={{ href: stepHref(-1), label: t(`period.prev.${kind}`) }}
        next={{ href: stepHref(1), label: t(`period.next.${kind}`) }}
      />
      <SummaryField
        title={fieldTitle}
        meta={capitalize(scopeName)}
        lead={
          totals.total
            ? { value: t("table.ofTotal", { good: totals.good, total: totals.total }), text: leadText }
            : { value: "0", text: t("field.leadNone") }
        }
        bar={totals.total ? <StackedBar segments={segments} ariaLabel={barLabel} /> : undefined}
        legend={
          totals.total ? (
            <BarLegend items={segments.map((s) => ({ key: s.key, label: s.label, value: s.value, tone: s.tone }))} />
          ) : undefined
        }
        aside={aside}
        variant={aside ? "default" : "single"}
        foot={foot}
      >
        <p className="flex items-start gap-2 text-muted-foreground text-sm">
          <LineIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{line.text}</span>
        </p>
      </SummaryField>
      <div className={cn(sheetOpen && SHEET_PANE_PADDING)}>{work}</div>
      {sheetNode}
    </div>
  );
}

const NO_ACTIONS: BoardActions = { deliverLate: false, generate: false, regenerate: false, regenerateNote: false };
