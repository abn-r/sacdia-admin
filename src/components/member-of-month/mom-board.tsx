"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { BellOff, CalendarDays, CheckCircle2, ChevronDown, Clock, Crown } from "lucide-react";

import { MomRowsTable } from "@/components/member-of-month/mom-rows-table";
import { MomSheet } from "@/components/member-of-month/mom-sheet";
import { SHEET_PANE_PADDING, walkOf } from "@/components/reports/board/attention-sheet";
import { BoardHeader, BoardPager, PeriodBar, ViewSwitch, WorkCard } from "@/components/reports/board/board-chrome";
import { useExceptionText } from "@/components/reports/board/chips";
import { ChildrenTable, type ChildRow } from "@/components/reports/board/children-table";
import { useBoardSheet } from "@/components/reports/board/use-board-sheet";
import { EmptyState } from "@/components/shared/empty-state";
import {
  BarLegend,
  StackedBar,
  SummaryField,
  SummaryFieldList,
  SummaryFieldListItem,
} from "@/components/shared/summary-field";
import type { MomCoverage, MomSectionRow, MomSectionsPage } from "@/lib/api/member-of-month";
import type { ChildLevel, DeliveryScope } from "@/lib/api/reports-delivery";
import { MOM_BASE, boardHref, encodeScope, territoryCrumbs, type BoardView } from "@/lib/reports/board-url";
import { clubEntries, exceptionTotal, flatEntries, momBreakdown, momNeedsAttention, orderByAttention } from "@/lib/reports/delivery-model";
import { formatInstantDay, formatInstantDayLong } from "@/lib/reports/format";
import {
  currentMonth,
  formatPeriodParam,
  monthInSentence,
  monthTitle,
  stepPeriod,
  type MonthlyPeriodRef,
  type YearBounds,
} from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export type MomBoardProps = {
  period: string;
  periodRef: MonthlyPeriodRef;
  years: readonly YearBounds[];
  view: BoardView;
  page: number;
  scope?: string;
  rootIsAll: boolean;
  coverage: MomCoverage;
  attention: MomSectionsPage;
  /** Every section of the scope: field, club and coordinator levels. */
  sections: MomSectionsPage | null;
};

const NEXT_LEVEL: Partial<Record<DeliveryScope["level"], ChildLevel>> = {
  all: "division",
  division: "union",
  union: "local_field",
  local_field: "club",
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function MomBoard({
  period,
  periodRef,
  years,
  view,
  page,
  scope,
  rootIsAll,
  coverage,
  attention,
  sections,
}: MomBoardProps) {
  const t = useTranslations("memberOfMonthBoard");
  const tReports = useTranslations("reportsBoard");
  const locale = useLocale();
  const exceptionText = useExceptionText();
  const level = coverage.scope.level;
  const isCoordinator = level === "coordinator";
  const hrefWith = (patch: Partial<Parameters<typeof boardHref>[1]>) =>
    boardHref(MOM_BASE, { period, scope, view, ...patch });
  const day = (iso: string | null) => formatInstantDay(iso, locale);

  const scopeName =
    level === "all"
      ? tReports("work.allName")
      : isCoordinator
        ? tReports("work.coordinatorName")
        : (coverage.scope.name ?? "");
  const monthWord = monthInSentence(periodRef.month, locale);
  const periodLabel = monthTitle(periodRef.year, periodRef.month, locale);

  const sheet = useBoardSheet<MomSectionRow>(attention.items);
  const sheetOpen = view === "attention" && Boolean(sheet.current);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const allRows = sections?.items ?? [];
  const historyRow = historyId ? allRows.find((row) => row.club_section_id === historyId) : undefined;

  // ─── Header and period ──────────────────────────────────────────────────────
  const crumbs = territoryCrumbs(coverage.scope, (s) => boardHref(MOM_BASE, { period, scope: s }), rootIsAll);
  const parent = level === "local_field" ? coverage.scope.path.at(-2)?.name : undefined;
  const context = isCoordinator
    ? tReports("context.coordinator", { sections: coverage.scope.section_count })
    : level === "club"
      ? tReports("context.club", { sections: coverage.scope.section_count })
      : [parent, tReports("context.territory", { clubs: coverage.scope.club_count, sections: coverage.scope.section_count })]
          .filter(Boolean)
          .join(" · ");
  const stepHref = (delta: -1 | 1) => {
    const target = stepPeriod(periodRef, delta, years);
    return target ? boardHref(MOM_BASE, { period: formatPeriodParam(target), scope }) : null;
  };
  // A due month can still lack an evaluation on record: never "Evaluated on —".
  const evaluatedAt = coverage.period.evaluated_at;
  const periodSub = coverage.period.evaluated
    ? evaluatedAt
      ? t("period.evaluated", { date: day(evaluatedAt) })
      : t("period.notEvaluated")
    : t(coverage.period.at_year_close ? "period.evaluatesAtYearEnd" : "period.evaluatesAt", {
        date: day(coverage.period.evaluates_at),
      });

  // ─── Field ──────────────────────────────────────────────────────────────────
  const totals = momBreakdown(coverage.totals);
  const segments = totals.parts.map((part) => ({ ...part, label: t(`parts.${part.key}`) }));
  const fieldTitle = t(periodRef.year !== currentMonth().year ? "field.titleYear" : "field.title", {
    month: monthWord,
    year: periodRef.year,
  });
  const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;
  const evaluated = coverage.period.evaluated;
  const unnotified = coverage.totals.unnotified;

  const children = orderByAttention(coverage.children, (child) => momBreakdown(child.counts));
  const childHref = (childLevel: ChildLevel, id: number) =>
    childLevel === "section" ? null : boardHref(MOM_BASE, { period, scope: encodeScope(childLevel, id) });

  let aside: { title: string; children: ReactNode } | undefined;
  if (level === "local_field" || isCoordinator) {
    const top = sheet.rows.slice(0, 5);
    aside = {
      title: tReports("field.asideTitle"),
      children: top.length ? (
        <SummaryFieldList>
          {top.map((row) => (
            <SummaryFieldListItem
              key={row.club_section_id}
              label={
                <Link href={hrefWith({ view: "attention", open: row.club_section_id })} className="hover:underline">
                  {[row.club?.name, row.club_type?.name].filter(Boolean).join(" · ")}
                </Link>
              }
              value={t(row.kind === "none" ? "aside.none" : row.kind === "not_evaluated" ? "aside.notEvaluated" : "aside.unnotified")}
            />
          ))}
        </SummaryFieldList>
      ) : (
        <p className="text-muted-foreground text-sm">{tReports("field.asideEmpty", { name: scopeName })}</p>
      ),
    };
  } else if (level !== "club") {
    const top = children.filter((c) => exceptionTotal(c.breakdown) > 0).slice(0, 5);
    aside = {
      title: tReports("field.asideTitle"),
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
        <p className="text-muted-foreground text-sm">{tReports("field.asideEmpty", { name: scopeName })}</p>
      ),
    };
  }

  const foot = (
    <>
      <span>{t("field.foot")}</span>
      {attention.total > 0 && view !== "attention" ? (
        <Link
          href={`${hrefWith({ view: "attention", page: undefined, open: undefined })}#board-work`}
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {tReports("field.seeAttention", { count: attention.total })}
          <ChevronDown className="size-3.5" aria-hidden />
        </Link>
      ) : null}
    </>
  );

  // ─── Work area ──────────────────────────────────────────────────────────────
  const switcher =
    level === "club" ? null : (
      <ViewSwitch
        view={view}
        count={attention.total}
        territoryHref={hrefWith({ view: "territory", page: undefined, open: undefined })}
        attentionHref={hrefWith({ view: "attention", page: undefined, open: undefined })}
        allLabel={isCoordinator ? tReports("work.viewAll") : undefined}
      />
    );
  const pager = (data: MomSectionsPage) => (
    <BoardPager page={page} total={data.total} limit={data.limit} hrefOf={(p) => hrefWith({ page: p, open: undefined })} />
  );

  let work: ReactNode;
  if (view === "attention" && level !== "club") {
    const title = tReports("work.attentionTitle", { name: scopeName });
    work = (
      <WorkCard title={title} meta={t("work.attentionMeta")} switcher={switcher}>
        {sheet.rows.length ? (
          <>
            <MomRowsTable
              entries={flatEntries(sheet.rows)}
              caption={title}
              target={{ kind: "sheet", onOpen: sheet.openRow, activeId: sheet.open }}
              onHistory={sheet.openRow}
            />
            {pager(attention)}
          </>
        ) : (
          <EmptyState icon={CheckCircle2} title={t("empty.attentionTitle")} description={t("empty.attentionText")} />
        )}
      </WorkCard>
    );
  } else if (level === "club" || level === "local_field" || isCoordinator) {
    const title = isCoordinator ? tReports("work.coordinatorTitle") : tReports("work.sectionsTitle", { name: scopeName });
    const entries =
      level === "club" ? flatEntries(allRows, "type") : isCoordinator ? flatEntries(allRows) : clubEntries(allRows, momNeedsAttention);
    work = (
      <WorkCard title={title} meta={periodLabel} switcher={switcher}>
        {allRows.length ? (
          <>
            <MomRowsTable entries={entries} caption={title} target={null} onHistory={setHistoryId} />
            {sections ? pager(sections) : null}
          </>
        ) : (
          <EmptyState icon={CalendarDays} title={tReports("empty.sectionsTitle")} description={tReports("empty.sectionsText")} />
        )}
      </WorkCard>
    );
  } else {
    const childLevel = NEXT_LEVEL[level] ?? "club";
    const title = tReports("work.childrenTitle", { level: tReports(`levels.plural.${childLevel}`), name: scopeName });
    const rows: ChildRow[] = children.map(({ child, breakdown }) => ({
      key: `${child.level}-${child.id}`,
      name: child.name,
      sub:
        child.section_count === 0
          ? tReports("table.noSections")
          : child.level === "club"
            ? undefined
            : tReports("table.childSub", { clubs: child.club_count, sections: child.section_count }),
      breakdown,
      href: childHref(child.level, child.id),
      barLabel: `${child.name}: ${breakdown.parts.map((p) => `${t(`parts.${p.key}`)} ${p.value}`).join(", ")}`,
    }));
    work = (
      <WorkCard title={title} meta={tReports("work.childrenMeta")} switcher={switcher}>
        {rows.length ? (
          <ChildrenTable
            rows={rows}
            levelLabel={tReports(`levels.singular.${childLevel}`)}
            goodLabel={t("table.good")}
            caption={`${title}: ${periodLabel}`}
          />
        ) : (
          <EmptyState icon={CalendarDays} title={tReports("empty.sectionsTitle")} description={tReports("empty.sectionsText")} />
        )}
      </WorkCard>
    );
  }

  const ids = sheet.rows.map((row) => row.club_section_id);
  const sheetNode =
    sheetOpen && sheet.current ? (
      <MomSheet
        key={sheet.current.club_section_id}
        row={sheet.current}
        year={periodRef.year}
        month={periodRef.month}
        walk={walkOf(ids, sheet.open, sheet.step)}
        onClose={sheet.close}
      />
    ) : historyRow && !sheetOpen ? (
      <MomSheet
        key={`history-${historyRow.club_section_id}`}
        row={historyRow}
        year={periodRef.year}
        month={periodRef.month}
        walk={null}
        onClose={() => setHistoryId(null)}
      />
    ) : null;

  const header = (
    <>
      <BoardHeader crumbs={crumbs} title={t("title")} context={context} />
      <PeriodBar
        label={periodLabel}
        sub={periodSub}
        prev={{ href: stepHref(-1), label: tReports("period.prev.monthly") }}
        next={{ href: stepHref(1), label: tReports("period.next.monthly") }}
      />
    </>
  );

  // Before its evaluation a month has no member of the month yet: only when it comes.
  if (!evaluated) {
    return (
      <div className="space-y-5">
        {header}
        <SummaryField
          title={t("field.titlePending", { month: monthWord })}
          meta={capitalize(scopeName)}
          lead={{
            value: formatInstantDayLong(coverage.period.evaluates_at, locale),
            text: t(coverage.period.at_year_close ? "field.leadPendingYearEnd" : "field.leadPending"),
          }}
          variant="single"
        >
          <p className="flex items-start gap-2 text-muted-foreground text-sm">
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{t("field.linePending", { month: monthWord })}</span>
          </p>
        </SummaryField>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      <SummaryField
        title={fieldTitle}
        meta={capitalize(scopeName)}
        lead={
          totals.total
            ? { value: tReports("table.ofTotal", { good: totals.good, total: totals.total }), text: t("field.lead") }
            : { value: "0", text: t("field.leadNone") }
        }
        bar={
          totals.total ? (
            <StackedBar segments={segments} ariaLabel={`${fieldTitle}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          ) : undefined
        }
        legend={totals.total ? <BarLegend items={segments} /> : undefined}
        aside={aside}
        variant={aside ? "default" : "single"}
        foot={foot}
      >
        <p className="flex items-start gap-2 text-muted-foreground text-sm">
          <Crown className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {evaluatedAt
              ? t.rich("field.lineEvaluated", { b, date: day(evaluatedAt) })
              : t.rich("field.lineNotEvaluated", { b, month: monthWord })}
          </span>
        </p>
        {unnotified > 0 ? (
          <p className="flex items-start gap-2 text-muted-foreground text-sm">
            <BellOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{t.rich("field.lineUnnotified", { b, count: unnotified })}</span>
          </p>
        ) : null}
      </SummaryField>
      <div className={cn((sheetOpen || historyRow) && SHEET_PANE_PADDING)}>{work}</div>
      {sheetNode}
    </div>
  );
}
