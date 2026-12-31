"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { CoverageMarkLabel, useCoverageMarkText } from "@/components/insurance/coverage-mark";
import { useProcessBreakdown } from "@/components/insurance/insurance-figures";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { SortableHeader } from "@/components/shared/sortable-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  clubCoverageHref,
  type ClubRow,
  type CoverageFigures,
  type CoverageSort,
  type CoverageSortKey,
  type FieldRow,
} from "@/lib/insurance/coverage";
import { cn } from "@/lib/utils";

const HEAD = "h-auto min-h-9 px-2 py-1.5 text-xs font-medium leading-tight text-muted-foreground";
const NUM_HEAD = `${HEAD} text-right`;
const CELL = "px-2 py-2.5 align-middle text-sm";
const NUM_CELL = `${CELL} text-right tabular-nums`;

type SortProps = {
  sort: CoverageSort;
  onSort: (key: CoverageSortKey) => void;
};

function Zero() {
  return <span className="text-muted-foreground">0</span>;
}

function SortHead({
  sortKey,
  label,
  numeric = false,
  sort,
  onSort,
  className,
}: SortProps & {
  sortKey: CoverageSortKey;
  label: string;
  numeric?: boolean;
  className?: string;
}) {
  const active = sort.key === sortKey;
  return (
    <TableHead
      className={cn(numeric ? NUM_HEAD : HEAD, className)}
      aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
    >
      <SortableHeader
        field={sortKey}
        activeField={sort.key}
        direction={sort.dir === 1 ? "asc" : "desc"}
        onSort={(field) => onSort(field)}
        align={numeric ? "right" : "left"}
        label={label}
      >
        {label}
      </SortableHeader>
    </TableHead>
  );
}

function FigureHeads(props: SortProps & { showMark: boolean }) {
  const t = useTranslations("insurance_coverage.table");
  return (
    <>
      <SortHead {...props} sortKey="covered" label={t("covered")} numeric />
      <SortHead {...props} sortKey="uninsured" label={t("uninsured")} numeric />
      <SortHead {...props} sortKey="process" label={t("process")} numeric />
      <SortHead {...props} sortKey="free" label={t("free")} numeric />
      {props.showMark ? <TableHead className={HEAD}>{t("mark")}</TableHead> : null}
      <TableHead className="w-9 px-2">
        <span className="sr-only">{t("open")}</span>
      </TableHead>
    </>
  );
}

function FigureCells({
  figures,
  markCell,
}: {
  figures: CoverageFigures;
  markCell: ReactNode | null;
}) {
  const t = useTranslations("insurance_coverage.table");
  const tf = useTranslations("insurance_coverage.figures");
  const breakdown = useProcessBreakdown();
  return (
    <>
      <TableCell className={NUM_CELL}>
        <span className="inline-flex items-baseline justify-end gap-2.5">
          <span>
            <b className="font-semibold text-foreground">{figures.covered}</b>{" "}
            {tf("coveredOf", { total: figures.total })}
          </span>
          <span className="inline-block min-w-10 text-right text-muted-foreground text-xs">
            {figures.total ? t("pct", { pct: figures.pct }) : "—"}
          </span>
        </span>
      </TableCell>
      <TableCell className={NUM_CELL}>
        {figures.uninsured ? (
          <b className="font-semibold text-foreground">{figures.uninsured}</b>
        ) : (
          <Zero />
        )}
      </TableCell>
      <TableCell className={NUM_CELL}>
        {figures.process ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                className="relative z-10 cursor-default rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={(event) => event.stopPropagation()}
              >
                {figures.process}
              </span>
            </TooltipTrigger>
            <TooltipContent>{`${breakdown(figures, true).join(" · ")}.`}</TooltipContent>
          </Tooltip>
        ) : (
          <Zero />
        )}
      </TableCell>
      <TableCell className={NUM_CELL}>{figures.free ? figures.free : <Zero />}</TableCell>
      {markCell}
      <TableCell className="w-9 px-2 text-right">
        <ChevronRight aria-hidden className="ml-auto size-4 text-muted-foreground" />
      </TableCell>
    </>
  );
}

function MobileRow({
  title,
  logos,
  value,
  sub,
  vsub,
  mark,
}: {
  title: string;
  logos?: ReactNode;
  value: string;
  sub: string;
  vsub: string;
  mark: ReactNode;
}) {
  return (
    <span className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 px-4 py-3">
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate font-medium text-foreground">{title}</span>
        {logos}
      </span>
      <span className="text-right font-medium tabular-nums">{value}</span>
      <span className="truncate text-[13px] text-muted-foreground">{sub}</span>
      <span className="text-right text-[13px] text-muted-foreground tabular-nums">{vsub}</span>
      {mark ? <span className="col-span-2 mt-0.5">{mark}</span> : null}
    </span>
  );
}

function useMobileValues() {
  const t = useTranslations("insurance_coverage.table");
  return (f: CoverageFigures) => ({
    value: t("coveredOf", { covered: f.covered, total: f.total }),
    vsub: f.uninsured
      ? t("mobileUninsured", { count: f.uninsured })
      : f.process
        ? t("mobileProcess", { count: f.process })
        : t("mobileNone"),
  });
}

// ─── By club ──────────────────────────────────────────────────────────────────

export function CoverageClubTable({
  rows,
  showField,
  sort,
  onSort,
}: SortProps & {
  rows: readonly ClubRow[];
  /** «Campo local» column: only when the table mixes several fields. */
  showField: boolean;
}) {
  const t = useTranslations("insurance_coverage.table");
  const markText = useCoverageMarkText();
  const mobile = useMobileValues();
  const router = useRouter();
  const showMark = rows.some((row) => row.mark !== null);

  const label = (row: ClubRow) =>
    t("openClub", {
      club: row.name,
      covered: row.figures.covered,
      total: row.figures.total,
      uninsured: row.figures.uninsured,
      mark: row.mark ? `. ${markText(row.mark)}` : "",
    });

  return (
    <TooltipProvider delayDuration={150}>
      <DataTableShell className="hidden md:block">
        <Table aria-label={t("labelClubs")}>
          <TableHeader>
            <TableRow>
              <SortHead sort={sort} onSort={onSort} sortKey="name" label={t("club")} />
              {showField ? (
                <SortHead sort={sort} onSort={onSort} sortKey="field" label={t("field")} />
              ) : null}
              <TableHead className={HEAD}>{t("sections")}</TableHead>
              <FigureHeads sort={sort} onSort={onSort} showMark={showMark} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const href = clubCoverageHref(row.id);
              return (
                <TableRow
                  key={row.id}
                  data-testid={`coverage-club-${row.id}`}
                  className="cursor-pointer"
                  onClick={() => router.push(href)}
                >
                  <TableCell className={cn(CELL, "min-w-40 whitespace-normal")}>
                    <Link
                      href={href}
                      aria-label={label(row)}
                      onClick={(event) => event.stopPropagation()}
                      className="block rounded-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {row.name}
                    </Link>
                    {row.church ? (
                      <span className="block text-muted-foreground text-xs">{row.church}</span>
                    ) : null}
                  </TableCell>
                  {showField ? (
                    <TableCell className={cn(CELL, "whitespace-normal text-muted-foreground")}>
                      {row.fieldName}
                    </TableCell>
                  ) : null}
                  <TableCell className={cn(CELL, "w-px")}>
                    <ClubSectionsLogos sections={row.club.sections} size={20} />
                  </TableCell>
                  <FigureCells
                    figures={row.figures}
                    markCell={
                      showMark ? (
                        <TableCell className={cn(CELL, "w-px")}>
                          <CoverageMarkLabel mark={row.mark} />
                        </TableCell>
                      ) : null
                    }
                  />
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </DataTableShell>

      <ul aria-label={t("labelClubs")} className="divide-y rounded-xl bg-card shadow-card md:hidden">
        {rows.map((row) => {
          const values = mobile(row.figures);
          return (
            <li key={row.id}>
              <Link
                href={clubCoverageHref(row.id)}
                aria-label={label(row)}
                className="block outline-none transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <MobileRow
                  title={row.name}
                  logos={<ClubSectionsLogos sections={row.club.sections} size={14} fixedSlots={false} />}
                  value={values.value}
                  vsub={values.vsub}
                  sub={showField ? row.fieldName : (row.church ?? "")}
                  mark={row.mark ? <CoverageMarkLabel mark={row.mark} /> : null}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </TooltipProvider>
  );
}

// ─── By field ─────────────────────────────────────────────────────────────────

export function CoverageFieldTable({
  rows,
  sort,
  onSort,
  onPick,
}: SortProps & {
  rows: readonly FieldRow[];
  /** Narrows the screen to that field. */
  onPick: (fieldId: number) => void;
}) {
  const t = useTranslations("insurance_coverage.table");
  const mobile = useMobileValues();
  const showMark = rows.some((row) => row.mark !== null);

  const label = (row: FieldRow) =>
    t("openField", {
      field: row.name,
      covered: row.figures.covered,
      total: row.figures.total,
      uninsured: row.figures.uninsured,
    });

  return (
    <TooltipProvider delayDuration={150}>
      <DataTableShell className="hidden md:block">
        <Table aria-label={t("labelFields")}>
          <TableHeader>
            <TableRow>
              <SortHead sort={sort} onSort={onSort} sortKey="name" label={t("field")} />
              <FigureHeads sort={sort} onSort={onSort} showMark={showMark} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                data-testid={`coverage-field-${row.id}`}
                className="cursor-pointer"
                onClick={() => onPick(row.id)}
              >
                <TableCell className={cn(CELL, "min-w-40 whitespace-normal")}>
                  <button
                    type="button"
                    aria-label={label(row)}
                    onClick={(event) => {
                      event.stopPropagation();
                      onPick(row.id);
                    }}
                    className="block rounded-sm text-left font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    {row.name}
                  </button>
                  <span className="block text-muted-foreground text-xs">
                    {t("clubsCount", { count: row.clubsCount })}
                  </span>
                </TableCell>
                <FigureCells
                  figures={row.figures}
                  markCell={
                    showMark ? (
                      <TableCell className={cn(CELL, "w-px")}>
                        <CoverageMarkLabel mark={row.mark} scope="field" />
                      </TableCell>
                    ) : null
                  }
                />
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataTableShell>

      <ul aria-label={t("labelFields")} className="divide-y rounded-xl bg-card shadow-card md:hidden">
        {rows.map((row) => {
          const values = mobile(row.figures);
          return (
            <li key={row.id}>
              <button
                type="button"
                aria-label={label(row)}
                onClick={() => onPick(row.id)}
                className="block w-full text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <MobileRow
                  title={row.name}
                  value={values.value}
                  vsub={values.vsub}
                  sub={t("clubsCount", { count: row.clubsCount })}
                  mark={row.mark ? <CoverageMarkLabel mark={row.mark} scope="field" /> : null}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </TooltipProvider>
  );
}
