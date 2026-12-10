"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Clock } from "lucide-react";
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
import { SortableHeader } from "@/components/shared/sortable-header";
import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import type { FinanceOverviewRow } from "@/lib/api/finances";
import { rememberClubContext } from "@/lib/club-context/use-club-context";
import {
  type ClubsSort,
  type ClubsSortDirection,
  type ClubsSortKey,
} from "@/lib/finances/clubs-table";
import { useFinanceDates } from "@/lib/finances/dates";
import { formatSignedAmount } from "@/lib/finances/period";
import { cn } from "@/lib/utils";

// Headers may wrap and cells stay tight so the table fits at 1440 px without a horizontal scroll.
const HEAD_CLASS = "h-auto min-h-9 px-2 py-1.5 text-xs font-medium leading-tight whitespace-normal text-muted-foreground";
const NUMBER_HEAD_CLASS = `${HEAD_CLASS} text-right`;
// Only on md..xl: below md the rows stack as cards, from xl the table has room.
const HIDE_NARROW = "md:max-xl:hidden";
const CELL = "px-2 py-2.5 align-middle text-sm";
const NUMBER_CELL = `${CELL} text-right tabular-nums max-md:hidden`;

interface FinancesClubsTableProps {
  rows: ReadonlyArray<FinanceOverviewRow>;
  /** Selected month (1-12); enables the «nothing in <month>» mark. */
  month?: number;
  sort: ClubsSort;
  onSort: (key: ClubsSortKey, direction: ClubsSortDirection) => void;
  formatAmount: (value: number) => string;
  formatDay: (iso: string) => string;
  monthName: (month: number) => string;
  onOpen: (clubId: number) => void;
}

/**
 * Dense table of clubs with the «Secciones» logos column. Below `md` every row
 * becomes a card (name, logos and balance on the first line, details below).
 * One `TooltipProvider` serves all the section logos of the table.
 */
export function FinancesClubsTable({
  rows,
  month,
  sort,
  onSort,
  formatAmount,
  formatDay,
  monthName,
  onOpen,
}: FinancesClubsTableProps) {
  const t = useTranslations("finances.overview");
  const showLocalField =
    new Set(rows.map((row) => row.local_field?.local_field_id ?? 0)).size > 1;

  function header(
    key: ClubsSortKey,
    label: string,
    options: { numeric?: boolean; className?: string } = {},
  ) {
    return (
      <TableHead
        className={cn(
          options.numeric ? NUMBER_HEAD_CLASS : HEAD_CLASS,
          options.className,
        )}
        aria-sort={
          sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
        }
      >
        <SortableHeader
          field={key}
          activeField={sort.key}
          direction={sort.dir}
          onSort={(field, direction) => onSort(field, direction)}
          align={options.numeric ? "right" : "left"}
          label={label}
        >
          {label}
        </SortableHeader>
      </TableHead>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <Table className="max-md:block">
        <TableHeader className="max-md:sr-only">
          <TableRow>
            {header("club", t("table.club"))}
            <TableHead className={HEAD_CLASS}>{t("list.columnSections")}</TableHead>
            {showLocalField
              ? header("field", t("table.localField"), { className: HIDE_NARROW })
              : null}
            {header("income", t("table.income"), { numeric: true })}
            {header("expenses", t("table.expenses"), { numeric: true })}
            {header("net", t("table.net"), { numeric: true })}
            {header("balance", t("table.balance"), { numeric: true })}
            {header("movements", t("table.movements"), { numeric: true })}
            {header("missed", t("table.missedMonths"), { numeric: true })}
            {header("last", t("table.lastMovement"), { numeric: true })}
          </TableRow>
        </TableHeader>
        <TableBody className="max-md:block">
          {rows.map((row) => (
            <ClubRow
              key={row.club_id}
              row={row}
              month={month}
              showLocalField={showLocalField}
              formatAmount={formatAmount}
              formatDay={formatDay}
              monthName={monthName}
              onOpen={() => onOpen(row.club_id)}
            />
          ))}
        </TableBody>
      </Table>
    </TooltipProvider>
  );
}

function ClubRow({
  row,
  month,
  showLocalField,
  formatAmount,
  formatDay,
  monthName,
  onOpen,
}: {
  row: FinanceOverviewRow;
  month?: number;
  showLocalField: boolean;
  formatAmount: (value: number) => string;
  formatDay: (iso: string) => string;
  monthName: (month: number) => string;
  onOpen: () => void;
}) {
  const t = useTranslations("finances.overview");
  // Month names as they read inside a sentence (lowercase in es/fr/pt).
  const dates = useFinanceDates();
  const net = (value: number) => formatSignedAmount(value, formatAmount);
  // `missed_months` only lists CLOSED months, so the open month never shows up
  // there: an open month with no movements is "nothing captured yet".
  const nothingMonth =
    month !== undefined &&
    row.movements === 0 &&
    (row.period_closed === false || row.missed_months.includes(month))
      ? month
      : null;
  // Balance: only a negative value gets a sign (the minus), a positive one is plain.
  const balance = (value: number) =>
    value < 0 ? `−${formatAmount(Math.abs(value))}` : formatAmount(value);
  const missedNames = row.missed_months.map(monthName).join(", ");
  const lastLabel = row.last_movement_at ? formatDay(row.last_movement_at) : "—";

  return (
    <TableRow
      className="cursor-pointer hover:bg-muted/30 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-2 max-md:gap-y-1 max-md:px-4 max-md:py-3"
      onClick={onOpen}
      data-testid={`finances-overview-row-${row.club_id}`}
    >
      <TableCell className={`${CELL} min-w-32 max-md:order-1 max-md:min-w-0 max-md:p-0`}>
        <Link
          href={`/dashboard/finances?club=${row.club_id}`}
          aria-label={t("table.openClub", { club: row.club_name })}
          onClick={(event) => {
            event.stopPropagation();
            rememberClubContext(row.club_id, null);
          }}
          className="block max-w-full truncate rounded-sm font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {row.club_name}
        </Link>
      </TableCell>
      <TableCell className={`${CELL} w-px max-md:order-2 max-md:p-0`}>
        <ClubSectionsLogos sections={row.sections} />
      </TableCell>
      {showLocalField ? (
        <TableCell className={cn(CELL, "text-muted-foreground max-md:hidden", HIDE_NARROW)}>
          {row.local_field?.name ?? "—"}
        </TableCell>
      ) : null}
      <TableCell className={NUMBER_CELL}>{formatAmount(row.income)}</TableCell>
      <TableCell className={NUMBER_CELL}>{formatAmount(row.expenses)}</TableCell>
      <TableCell className={cn(NUMBER_CELL, row.net < 0 && "text-destructive")}>
        {net(row.net)}
      </TableCell>
      <TableCell
        className={cn(
          CELL,
          "text-right font-medium tabular-nums max-md:order-3 max-md:ml-auto max-md:p-0",
          row.balance < 0 && "text-destructive",
        )}
      >
        {balance(row.balance)}
      </TableCell>
      <TableCell className={NUMBER_CELL}>{row.movements}</TableCell>
      <TableCell className={`${NUMBER_CELL}`}>
        {row.months_without_movements > 0 ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                className="cursor-default rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {row.months_without_movements}
              </span>
            </TooltipTrigger>
            <TooltipContent>{t("missed.tooltip", { months: missedNames })}</TooltipContent>
          </Tooltip>
        ) : (
          <span className="text-muted-foreground">0</span>
        )}
      </TableCell>
      <TableCell className={`${CELL} text-right tabular-nums max-md:hidden`}>
        <span className="flex flex-col items-end">
          <span className={row.last_movement_at ? undefined : "text-muted-foreground"}>
            {lastLabel}
          </span>
          {nothingMonth !== null ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
              <Clock className="size-3" aria-hidden="true" />
              {t("list.nothingIn", { month: dates.monthName(nothingMonth) })}
            </span>
          ) : null}
        </span>
      </TableCell>
      {/* Card details (below md only; the desktop cells above are hidden there). */}
      <TableCell className="hidden min-w-0 basis-full justify-between gap-3 p-0 text-[13px] text-muted-foreground tabular-nums max-md:order-4 max-md:flex">
        <span className="min-w-0 truncate">
          {showLocalField && row.local_field ? `${row.local_field.name} · ` : ""}
          {t("list.mobileNet", { amount: net(row.net) })} ·{" "}
          {t("list.mobileMovements", { count: row.movements })}
        </span>
        <span className="shrink-0">
          {row.months_without_movements > 0
            ? t("list.mobileMissed", { count: row.months_without_movements })
            : nothingMonth !== null
              ? t("list.nothingIn", { month: dates.monthName(nothingMonth) })
              : t("list.mobileLast", { date: lastLabel })}
        </span>
      </TableCell>
    </TableRow>
  );
}
