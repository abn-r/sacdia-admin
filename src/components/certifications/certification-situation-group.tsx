"use client";

import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Clock } from "lucide-react";

import { EnrollmentStatusChip } from "@/components/certifications/certification-chips";
import {
  NextStepLine,
  useCertDates,
  useNextStepText,
} from "@/components/certifications/certification-format";
import { SectionLogo } from "@/components/materials/section-logo";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  STALE_DAYS,
  closedOn,
  enrollmentFullName,
  isLate,
  waitDays,
  waitingSince,
  type CertificationEnrollmentRow,
  type SituationGroup,
} from "@/lib/certifications/enrollments";
import { cn } from "@/lib/utils";

const HEAD = "h-auto min-h-9 px-3 py-2 text-xs font-medium text-muted-foreground";

/** «Club Orión · Guías Mayores», plus the local field when the viewer sees several. */
export function useWhere() {
  const t = useTranslations("evaluation.certYear.certifications");
  return (row: CertificationEnrollmentRow, withField = false) => {
    const parts = [row.club_name ?? t("row.noClub"), row.section_name].filter(Boolean);
    if (withField && row.local_field) parts.push(row.local_field.name);
    return parts.join(" · ");
  };
}

function PersonCell({ row, withField }: { row: CertificationEnrollmentRow; withField: boolean }) {
  const where = useWhere();
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className="flex w-[18px] shrink-0 justify-center">
        <SectionLogo clubTypeName={row.club_type ?? row.section_name} size={18} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-foreground">{enrollmentFullName(row)}</span>
        <span className="truncate text-muted-foreground text-xs">{where(row, withField)}</span>
      </span>
    </span>
  );
}

/** «12 de 19» with «3 enviados» under it. */
function ProgressCell({ row }: { row: CertificationEnrollmentRow }) {
  const t = useTranslations("evaluation.certYear.certifications.row");
  return (
    <span className="flex flex-col items-end">
      <span className="font-semibold text-foreground tabular-nums">
        {t("progress", { approved: row.summary.approved, total: row.summary.total })}
      </span>
      {row.summary.submitted > 0 ? (
        <span className="text-muted-foreground text-xs">{t("sent", { count: row.summary.submitted })}</span>
      ) : null}
    </span>
  );
}

/** Days since `waiting_since` (marked when a review is late), or the closing date. */
function WaitCell({ row }: { row: CertificationEnrollmentRow }) {
  const t = useTranslations("evaluation.certYear.certifications.row");
  const dates = useCertDates();
  if (row.situation === "cerrado") {
    return <span className="text-foreground tabular-nums">{dates.short(closedOn(row))}</span>;
  }
  const days = waitDays(row, dates.today);
  const late = isLate(row, dates.today);
  return (
    <span className="flex flex-col items-end">
      <span
        className={cn("inline-flex items-center gap-1 tabular-nums", late ? "font-semibold text-warning" : "text-foreground")}
        {...(late ? { title: t("late", { days }) } : {})}
      >
        {late ? <Clock aria-hidden className="size-3" /> : null}
        {t("days", { days })}
      </span>
      <span className="text-muted-foreground text-xs">{t("since", { date: dates.short(waitingSince(row)) })}</span>
    </span>
  );
}

/**
 * One situation of the follow-up list: heading with its count and hint, then
 * the people (table from `md`, two-line rows below). «Cerrados» folds.
 */
export function CertificationSituationGroup({
  group,
  expanded,
  foldable,
  onToggle,
  withField,
  selectedId,
  onOpen,
}: {
  group: SituationGroup;
  expanded: boolean;
  /** Only «Cerrados» folds (and not while the Certificados figure filters it). */
  foldable: boolean;
  onToggle: () => void;
  /** The viewer sees several local fields and none is picked: say each person's field. */
  withField: boolean;
  selectedId: number | null;
  onOpen: (row: CertificationEnrollmentRow) => void;
}) {
  const t = useTranslations("evaluation.certYear.certifications");
  const tRow = useTranslations("evaluation.certYear.certifications.row");
  const dates = useCertDates();
  const next = useNextStepText();
  const where = useWhere();
  const { situation, rows } = group;
  const closed = situation === "cerrado";
  const label = t(`situations.${situation}.label`);
  const panelId = `cert-group-${situation}`;
  const waitHead = closed
    ? t("columns.closedOn")
    : situation === "parado" || situation === "avanzando"
      ? t("columns.lastMove")
      : t("columns.wait");

  const heading = (
    <>
      {label} <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span>
    </>
  );

  return (
    <section aria-label={label} data-situation={situation} className="flex flex-col gap-1.5">
      <h2 className="flex items-center gap-2 font-semibold text-[15px] text-foreground leading-[22px] tracking-tight">
        {foldable ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={onToggle}
            className="-ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-md px-1 outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:min-h-8"
          >
            {expanded ? (
              <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
            ) : (
              <ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />
            )}
            {heading}
          </button>
        ) : (
          heading
        )}
      </h2>
      <p className="-mt-1 text-[13px] text-muted-foreground leading-[18px]">
        {t(`situations.${situation}.hint`, { days: STALE_DAYS })}
      </p>

      {expanded ? (
        <DataTableShell id={panelId}>
          <div className="hidden md:block">
            <Table className="table-fixed" aria-label={label}>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(HEAD, "w-[28%]")}>{t("columns.person")}</TableHead>
                  <TableHead className={HEAD}>{closed ? t("columns.ended") : t("columns.now")}</TableHead>
                  <TableHead className={cn(HEAD, "w-24 text-right")}>{t("columns.progress")}</TableHead>
                  <TableHead className={cn(HEAD, "w-32 text-right")}>{waitHead}</TableHead>
                  <TableHead className={cn(HEAD, "hidden w-48 xl:table-cell")}>{t("columns.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.enrollment_id}
                    data-testid={`cert-row-${row.enrollment_id}`}
                    data-state={selectedId === row.enrollment_id ? "selected" : undefined}
                    tabIndex={0}
                    aria-label={tRow("open", {
                      name: enrollmentFullName(row),
                      where: where(row),
                      next: next.plain(row),
                    })}
                    className="cursor-pointer outline-none focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                    onClick={() => onOpen(row)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onOpen(row);
                      }
                    }}
                  >
                    <TableCell className="whitespace-normal px-3 py-2">
                      <PersonCell row={row} withField={withField} />
                    </TableCell>
                    <TableCell className="whitespace-normal px-3 py-2 text-sm leading-[18px]">
                      <NextStepLine row={row} short />
                      {/* Below xl the status column would squeeze this one to a word per line. */}
                      <span className="mt-1 block xl:hidden">
                        <EnrollmentStatusChip status={row.status} />
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-2 text-right text-sm">
                      <ProgressCell row={row} />
                    </TableCell>
                    <TableCell className="px-3 py-2 text-right text-sm">
                      <WaitCell row={row} />
                    </TableCell>
                    <TableCell className="hidden px-3 py-2 xl:table-cell">
                      <EnrollmentStatusChip status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul aria-label={label} className="divide-y md:hidden">
            {rows.map((row) => (
              <li key={row.enrollment_id}>
                <button
                  type="button"
                  data-testid={`cert-mrow-${row.enrollment_id}`}
                  onClick={() => onOpen(row)}
                  className={cn(
                    "grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-3 py-2.5 text-left text-sm outline-none transition-colors",
                    "hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset",
                    selectedId === row.enrollment_id && "bg-muted",
                  )}
                >
                  <span className="truncate font-medium text-foreground">{enrollmentFullName(row)}</span>
                  <span className="text-right font-semibold text-foreground tabular-nums">
                    {tRow("progress", { approved: row.summary.approved, total: row.summary.total })}
                  </span>
                  <span className="truncate text-[13px] text-muted-foreground">{where(row, withField)}</span>
                  <span className="text-right text-[13px] text-muted-foreground tabular-nums">
                    {closed ? dates.short(closedOn(row)) : tRow("days", { days: waitDays(row, dates.today) })}
                  </span>
                  <span className="col-span-2 mt-0.5 text-[13px] text-muted-foreground">{next.plain(row, true)}</span>
                </button>
              </li>
            ))}
          </ul>
        </DataTableShell>
      ) : null}
    </section>
  );
}
