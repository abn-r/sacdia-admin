"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { MoreHorizontal } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { StateChip } from "@/components/reports/board/chips";
import { RecalculateDialog, ReportPdfButton } from "@/components/reports/board/report-actions";
import { sectionTitle } from "@/components/reports/board/section-sheets";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/api/client";
import { generateAnnualReport, generateQuarterlyReport } from "@/lib/api/reports";
import type {
  ClubTypeRef,
  MonthlyDeliveryRow,
  NamedRef,
  PeriodicDeliveryRow,
  PeriodicKind,
} from "@/lib/api/reports-delivery";
import { formatCalendarDate, useFormatCurrency } from "@/lib/format-locale";
import { monthlyChip, periodicChip, type ListEntry, type RowIdentity } from "@/lib/reports/delivery-model";
import { formatInstantDay } from "@/lib/reports/format";
import { monthInSentence } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

type IdentityRow = {
  club_section_id: number;
  club: { club_id: number; name: string } | null;
  club_type: ClubTypeRef | null;
  local_field: NamedRef | null;
};

/** How a row opens: the sheet (in «Por atender») or the full report. */
export type RowTarget = { kind: "sheet"; onOpen: (sectionId: number) => void; activeId?: number } | { kind: "page"; hrefOf: (sectionId: number) => string };

export function SectionCell({
  row,
  identity,
  target,
}: {
  row: IdentityRow;
  identity: RowIdentity;
  target: RowTarget;
}) {
  const name = identity === "type" ? (row.club_type?.name ?? "—") : (row.club?.name ?? "—");
  const sub =
    identity === "club"
      ? [row.club_type?.name, row.local_field?.name].filter(Boolean).join(" · ")
      : identity === "clubWithType"
        ? (row.club_type?.name ?? "")
        : "";
  const active = target.kind === "sheet" && target.activeId === row.club_section_id;
  const linkClass =
    "rounded-sm text-left font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50";
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", identity === "type" && "pl-3")}>
      <ClubTypeLogo name={row.club_type?.name} slug={row.club_type?.slug} height={24} />
      <span className="min-w-0">
        {target.kind === "sheet" ? (
          <button
            type="button"
            className={linkClass}
            aria-current={active ? "true" : undefined}
            data-row-key={row.club_section_id}
            onClick={(event) => {
              event.stopPropagation();
              target.onOpen(row.club_section_id);
            }}
          >
            {name}
          </button>
        ) : (
          <Link href={target.hrefOf(row.club_section_id)} className={linkClass} onClick={(event) => event.stopPropagation()}>
            {name}
          </Link>
        )}
        {sub ? <span className="block truncate text-muted-foreground text-xs">{sub}</span> : null}
      </span>
    </span>
  );
}

function useRowProps(target: RowTarget, sectionId: number) {
  const router = useRouter();
  const active = target.kind === "sheet" && target.activeId === sectionId;
  return {
    className: cn("cursor-pointer", active && "bg-primary-soft hover:bg-primary-soft"),
    "data-state": active ? "selected" : undefined,
    onClick: () => (target.kind === "sheet" ? target.onOpen(sectionId) : router.push(target.hrefOf(sectionId))),
  };
}

function GroupRow({ name, count, colSpan }: { name: string; count: number; colSpan: number }) {
  const t = useTranslations("reportsBoard.table");
  return (
    <TableRow className="bg-muted/50 hover:bg-muted/50">
      <TableCell colSpan={colSpan} className="py-2">
        <span className="font-semibold text-foreground text-sm">{name}</span>
        <span className="ml-2 text-muted-foreground text-xs">{t("groupSections", { count })}</span>
      </TableCell>
    </TableRow>
  );
}

function Faint() {
  return <span className="text-muted-foreground/70">—</span>;
}

function When({ main, sub, tone }: { main: ReactNode; sub?: ReactNode; tone?: "late" }) {
  return (
    <span className="flex flex-col">
      <span className={cn("tabular-nums", tone === "late" ? "font-medium text-destructive" : "text-foreground")}>{main}</span>
      {sub ? <span className="text-muted-foreground text-xs">{sub}</span> : null}
    </span>
  );
}

// ─── Monthly ──────────────────────────────────────────────────────────────────

function DeliveryCell({ row, yearEnd }: { row: MonthlyDeliveryRow; yearEnd: string | null }) {
  const t = useTranslations("reportsBoard.delivery");
  const locale = useLocale();
  const day = (iso: string | null) => formatInstantDay(iso, locale);
  if (row.state === "delivered" || row.state === "empty") {
    return <When main={day(row.delivered_at)} sub={t(`by.${row.delivered_via ?? "cut"}`)} />;
  }
  if (row.state === "late") {
    if (row.late_reason === "year_closed") return <When main={t("notDelivered")} sub={t("yearClosedBefore")} tone="late" />;
    return <When main={t("lateDays", { count: row.days_late ?? 0 })} sub={t("cut", { date: day(row.cut_at) })} tone="late" />;
  }
  const sub = t(`capture.${row.capture_kind ?? "not_opened"}`);
  if (row.at_year_close && yearEnd) {
    return <When main={t("yearEnd", { date: formatCalendarDate(yearEnd, locale, "short") })} sub={sub} />;
  }
  return <When main={t("cut", { date: day(row.cut_at) })} sub={sub} />;
}

export function MonthlyRowsTable({
  entries,
  caption,
  target,
  month,
  yearEnd,
}: {
  entries: readonly ListEntry<MonthlyDeliveryRow>[];
  caption: string;
  target: RowTarget;
  month: number;
  yearEnd: string | null;
}) {
  const t = useTranslations("reportsBoard.table");
  const tSheet = useTranslations("reportsBoard.sheet");
  const locale = useLocale();
  const monthName = monthInSentence(month, locale);
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t("section")}</TableHead>
          <TableHead>{t("state")}</TableHead>
          <TableHead className="max-md:hidden">{t("delivery")}</TableHead>
          <TableHead className="text-right max-lg:hidden">{t("members")}</TableHead>
          <TableHead className="text-right max-lg:hidden">{t("activities")}</TableHead>
          <TableHead className="max-md:hidden">
            <span className="sr-only">{t("actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) =>
          entry.type === "group" ? (
            <GroupRow key={entry.key} name={entry.clubName} count={entry.count} colSpan={6} />
          ) : (
            <MonthlyRow
              key={entry.key}
              row={entry.row}
              identity={entry.identity}
              target={target}
              yearEnd={yearEnd}
              what={tSheet("monthlyWhat", { month: monthName, section: sectionTitle(entry.row) })}
              reportHref={target.kind === "page" ? target.hrefOf(entry.row.club_section_id) : null}
            />
          ),
        )}
      </TableBody>
    </Table>
  );
}

function MonthlyRow({
  row,
  identity,
  target,
  yearEnd,
  what,
  reportHref,
}: {
  row: MonthlyDeliveryRow;
  identity: RowIdentity;
  target: RowTarget;
  yearEnd: string | null;
  what: string;
  reportHref: string | null;
}) {
  const t = useTranslations("reportsBoard.table");
  const props = useRowProps(target, row.club_section_id);
  const late = row.state === "late";
  return (
    <TableRow {...props}>
      <TableCell className="max-w-72">
        <SectionCell row={row} identity={identity} target={target} />
      </TableCell>
      <TableCell>
        <StateChip chip={monthlyChip(row.state)} />
        {row.counts_in_totals === false ? (
          <span className="mt-1 block text-muted-foreground text-xs">{t("notCounted")}</span>
        ) : null}
      </TableCell>
      <TableCell className="max-md:hidden">
        <DeliveryCell row={row} yearEnd={yearEnd} />
      </TableCell>
      <TableCell className="text-right tabular-nums max-lg:hidden">
        {late || row.member_count === null ? <Faint /> : row.member_count}
      </TableCell>
      <TableCell className="text-right tabular-nums max-lg:hidden">
        {late || row.activities_count === null ? <Faint /> : row.activities_count}
      </TableCell>
      <TableCell className="max-md:hidden" onClick={(event) => event.stopPropagation()}>
        <span className="flex items-center justify-end gap-1">
          {reportHref ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={reportHref}>{t("viewReport")}</Link>
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={props.onClick}>
              {t("viewReport")}
            </Button>
          )}
          {row.monthly_report_id && (row.state === "delivered" || row.state === "empty") ? (
            <ReportPdfButton kind="monthly" reportId={row.monthly_report_id} what={what} iconOnly />
          ) : null}
        </span>
      </TableCell>
    </TableRow>
  );
}

// ─── Quarterly and annual ─────────────────────────────────────────────────────

export type PeriodicTableContext = {
  kind: PeriodicKind;
  yearId: number;
  quarter: number | null;
  periodLabel: string;
  canGenerate: boolean;
  canRegenerate: boolean;
  onChanged: () => void;
};

export function PeriodicRowsTable({
  entries,
  caption,
  target,
  context,
}: {
  entries: readonly ListEntry<PeriodicDeliveryRow>[];
  caption: string;
  target: RowTarget;
  context: PeriodicTableContext;
}) {
  const t = useTranslations("reportsBoard.table");
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t("section")}</TableHead>
          <TableHead>{t("state")}</TableHead>
          <TableHead>{t("monthsDelivered")}</TableHead>
          <TableHead className="text-right max-lg:hidden">{t("closingBalance")}</TableHead>
          <TableHead className="max-lg:hidden">{t("calculation")}</TableHead>
          <TableHead className="max-md:hidden">
            <span className="sr-only">{t("actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) =>
          entry.type === "group" ? (
            <GroupRow key={entry.key} name={entry.clubName} count={entry.count} colSpan={6} />
          ) : (
            <PeriodicRow key={entry.key} row={entry.row} identity={entry.identity} target={target} context={context} />
          ),
        )}
      </TableBody>
    </Table>
  );
}

function MonthsCell({ row }: { row: PeriodicDeliveryRow }) {
  const t = useTranslations("reportsBoard.months");
  const locale = useLocale();
  const short = (list: { month: number }[]) => list.map((m) => monthInSentence(m.month, locale).slice(0, 3)).join(", ");
  const sub = row.months_late.length
    ? t("missingLate", { count: row.months_late.length, months: short(row.months_late) })
    : row.months_in_capture.length
      ? t("inCapture", { month: monthInSentence(row.months_in_capture[0].month, locale) })
      : row.months_elapsed < row.months_total
        ? t("toCome", { count: row.months_total - row.months_elapsed })
        : t("allDelivered");
  return <When main={t("ofTotal", { done: row.months_submitted, total: row.months_total })} sub={sub} />;
}

function PeriodicRow({
  row,
  identity,
  target,
  context,
}: {
  row: PeriodicDeliveryRow;
  identity: RowIdentity;
  target: RowTarget;
  context: PeriodicTableContext;
}) {
  const t = useTranslations("reportsBoard.table");
  const tSheet = useTranslations("reportsBoard.sheet");
  const tCalc = useTranslations("reportsBoard.calc");
  const tGen = useTranslations("reportsBoard.dialogs.generateOne");
  const locale = useLocale();
  const formatCurrency = useFormatCurrency();
  const props = useRowProps(target, row.club_section_id);
  const [recalcOpen, setRecalcOpen] = useState(false);
  const what = tSheet("periodicWhat", { period: context.periodLabel, section: sectionTitle(row) });
  const exists = Boolean(row.report_id && row.status);
  const canGenerate = !exists && context.canGenerate;
  const canRecalc = row.status === "closed" && context.canRegenerate;

  const generate = async () => {
    try {
      if (context.kind === "quarterly") {
        await generateQuarterlyReport({
          clubSectionId: row.club_section_id,
          ecclesiasticalYearId: context.yearId,
          quarter: context.quarter ?? 1,
        });
      } else {
        await generateAnnualReport({ clubSectionId: row.club_section_id, ecclesiasticalYearId: context.yearId });
      }
      toast.success(tGen("done", { what }));
      context.onChanged();
    } catch (caught) {
      toast.error(caught instanceof ApiError && caught.status < 500 && caught.message ? caught.message : tGen("generic"));
    }
  };

  const calc = row.recalculated_at
    ? { date: row.recalculated_at, label: tCalc("recalculated") }
    : row.status === "closed"
      ? { date: row.finalized_at, label: tCalc("closed") }
      : { date: row.calculated_at, label: tCalc("last") };

  return (
    <TableRow {...props}>
      <TableCell className="max-w-72">
        <SectionCell row={row} identity={identity} target={target} />
      </TableCell>
      <TableCell>
        <StateChip chip={periodicChip(row)} />
      </TableCell>
      <TableCell>
        <MonthsCell row={row} />
      </TableCell>
      <TableCell className="text-right tabular-nums max-lg:hidden">
        {exists && row.closing_balance !== null ? formatCurrency(row.closing_balance) : <Faint />}
      </TableCell>
      <TableCell className="max-lg:hidden">
        {exists && calc.date ? <When main={formatInstantDay(calc.date, locale)} sub={calc.label} /> : <Faint />}
      </TableCell>
      <TableCell className="max-md:hidden" onClick={(event) => event.stopPropagation()}>
        <span className="flex items-center justify-end gap-1">
          {target.kind === "page" ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={target.hrefOf(row.club_section_id)}>{t("viewReport")}</Link>
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={props.onClick}>
              {t("viewReport")}
            </Button>
          )}
          {exists && row.report_id ? <ReportPdfButton kind={context.kind} reportId={row.report_id} what={what} iconOnly /> : null}
          {canGenerate || canRecalc ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={t("moreActions", { what })}>
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canGenerate ? <DropdownMenuItem onSelect={() => void generate()}>{t("generateNow")}</DropdownMenuItem> : null}
                {canRecalc ? (
                  <DropdownMenuItem onSelect={() => setRecalcOpen(true)}>{t("recalculate")}</DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </span>
        {canRecalc && row.report_id ? (
          <RecalculateDialog
            open={recalcOpen}
            onOpenChange={setRecalcOpen}
            reportId={row.report_id}
            kind={context.kind}
            what={what}
            onDone={context.onChanged}
          />
        ) : null}
      </TableCell>
    </TableRow>
  );
}
