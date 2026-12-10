"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Building2, Calendar, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { KpiStrip, KpiStripItem } from "@/components/shared/kpi-strip";
import { PageHeader } from "@/components/shared/page-header";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { FinancesClubsTable } from "@/components/finances/finances-clubs-table";
import { PeriodSelect } from "@/components/finances/period-select";
import { rememberClubContext } from "@/lib/club-context/use-club-context";
import { errorStateFromError } from "@/lib/api/error-state";
import { getFinanceOverview } from "@/lib/api/finances";
import type { LocalField } from "@/lib/api/geography";
import {
  type YearRow,
} from "@/lib/ecclesiastical-year-options";
import { useFinanceMoney } from "@/lib/finances/money";
import {
  DEFAULT_CLUBS_SORT,
  defaultDirectionFor,
  filterClubRows,
  sortClubRows,
  summarizePeriodClosure,
  type ClubsSort,
} from "@/lib/finances/clubs-table";
import { formatSignedAmount, type FinancePeriod } from "@/lib/finances/period";
import { useFormatDate } from "@/lib/format-locale";

export const FINANCES_OVERVIEW_LIMIT = 100;

const ALL = "";

const MONTH_KEYS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

/** Calendar year of an ecclesiastical-year row: the 4-digit year of its name, else of its start date. */
export function calendarYearOf(row: YearRow): number | null {
  const fromName = /\b(20\d{2})\b/.exec(row.name);
  if (fromName) return Number(fromName[1]);
  const fromDate = row.start_date ? Number(row.start_date.slice(0, 4)) : NaN;
  return Number.isInteger(fromDate) ? fromDate : null;
}

interface FinancesOverviewProps {
  /** Local fields inside the actor's territory (already scoped by the server page). */
  localFields: LocalField[];
  /** False when the actor is bound to a single local field. */
  showLocalFieldFilter: boolean;
  years: YearRow[];
  activeYearId: number | null;
  /**
   * `clubs`: what territory roles see in Finanzas before choosing a club (one
   * year filter, no KPIs). `consolidated`: the full /finances/overview view.
   */
  mode?: "consolidated" | "clubs";
  /** Open month (1-12): preselected while the chosen year is the current one; omit for the whole year. */
  defaultMonth?: number;
}

export function FinancesOverview({
  localFields,
  showLocalFieldFilter,
  years,
  activeYearId,
  mode = "consolidated",
  defaultMonth,
}: FinancesOverviewProps) {
  const t = useTranslations("finances");
  const tc = useTranslations("ops.club.finances");
  const tl = useTranslations("finances.overview.list");
  const tf = useTranslations("finances.libro");
  const isClubList = mode === "clubs";
  const router = useRouter();
  const money = useFinanceMoney();
  const formatDate = useFormatDate();
  const formatAmount = money.plain;

  const [periodChoice, setPeriodChoice] = useState<FinancePeriod | undefined>(undefined);
  const [localFieldId, setLocalFieldId] = useState(ALL);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ClubsSort>(DEFAULT_CLUBS_SORT);

  const currentYear = new Date().getFullYear();
  const activeYearRow = years.find((row) => row.ecclesiastical_year_id === activeYearId);
  const defaultYear = (activeYearRow ? calendarYearOf(activeYearRow) : null) ?? currentYear;
  // Untouched, the period follows the open month while the year is the current one.
  const period: FinancePeriod =
    periodChoice ??
    (defaultMonth ? { year: currentYear, month: defaultMonth } : { year: defaultYear });
  const year = period.year;
  const monthNumber = period.month;
  const localFieldFilter = localFieldId === ALL ? undefined : Number(localFieldId);

  const query = useQuery({
    queryKey: ["finances-overview", localFieldFilter, year, monthNumber, page],
    queryFn: () =>
      getFinanceOverview({
        localFieldId: localFieldFilter,
        year,
        month: monthNumber,
        page,
        limit: FINANCES_OVERVIEW_LIMIT,
      }),
  });

  const data = query.data;
  const totalPages = Math.max(1, data?.meta.totalPages ?? 1);

  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function monthName(value: number): string {
    const key = MONTH_KEYS[value - 1];
    return key ? t(`months.${key}`) : String(value);
  }

  function openClub(clubId: number) {
    rememberClubContext(clubId, null);
    router.push(`/dashboard/finances?club=${clubId}`);
  }

  const rows = useMemo(() => data?.data ?? [], [data]);
  const missingClubs = rows.filter((row) => row.months_without_movements > 0).length;
  const visibleRows = useMemo(
    () => sortClubRows(filterClubRows(rows, search), sort),
    [rows, search, sort],
  );
  const closure = summarizePeriodClosure(rows, monthNumber);
  const scopeLabel =
    localFieldFilter !== undefined
      ? (localFields.find((field) => field.local_field_id === localFieldFilter)?.name ?? "")
      : tf("allClubs");
  const formatDay = (iso: string) =>
    formatDate(iso, { day: "numeric", month: "short" });

  let description: ReactNode;
  if (!data) {
    description = isClubList ? tc("clubList.loading") : t("overview.description");
  } else if (isClubList) {
    description = (
      <ClubsFinding
        total={data.meta.total}
        balance={formatAmount(data.totals.balance)}
        unreported={
          // Clubs with nothing captured in the OPEN month (the backend's
          // `missed_months` only lists closed months).
          monthNumber
            ? rows.filter((row) => row.period_closed === false && row.movements === 0).length
            : 0
        }
        monthLabel={monthNumber ? monthName(monthNumber).toLowerCase() : ""}
        negative={rows.filter((row) => row.balance < 0).map((row) => row.club_name)}
      />
    );
  } else {
    description = tc("consolidated.description", {
      year,
      clean: Math.max(0, rows.length - missingClubs),
      missing: missingClubs,
    });
  }

  const closureChip =
    closure.kind === "open" ? (
      <StatusBadge intent="info" icon={Calendar} label={tl("periodOpen")} />
    ) : closure.kind === "closed" ? (
      <StatusBadge intent="neutral" icon={Lock} label={tl("periodClosed")} />
    ) : closure.kind === "mixed" ? (
      <StatusBadge
        intent="neutral"
        icon={Lock}
        label={tl("periodMixed", { closed: closure.closed, total: closure.total })}
      />
    ) : null;

  // Year view: how many months are already closed, taken from the clubs' closed months.
  const closedMonthsCount = rows.reduce((max, row) => Math.max(max, row.closed_months.length), 0);
  const yearChip =
    !monthNumber && year === currentYear && closedMonthsCount > 0 ? (
      <StatusBadge
        intent="neutral"
        icon={Lock}
        label={t("overview.yearChip", {
          count: closedMonthsCount,
          month: monthName(new Date().getMonth() + 1),
        })}
      />
    ) : null;

  const error = query.isError ? errorStateFromError(query.error) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isClubList ? t("page.title") : t("overview.title")}
        description={description}
      />
      <div className="flex flex-wrap items-center gap-3">
        {showLocalFieldFilter ? (
          <FilterSelect
            id="finances-overview-local-field"
            label={t("overview.filters.localField")}
            value={localFieldId}
            onChange={(value) => changeFilter(setLocalFieldId, value)}
            allLabel={t("overview.filters.allLocalFields")}
            options={localFields.map((field) => ({
              value: String(field.local_field_id),
              label: field.name,
            }))}
          />
        ) : null}
        <PeriodSelect
          value={period}
          selectedState={
            monthNumber && closure.kind === "closed"
              ? "closed"
              : monthNumber && closure.kind === "open"
                ? "open"
                : null
          }
          onChange={(next) => {
            setPeriodChoice(next);
            setPage(1);
          }}
        />
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="finances-overview-search"
            type="search"
            value={search}
            maxLength={100}
            aria-label={tl("searchLabel")}
            placeholder={tl("searchLabel")}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-8"
          />
        </div>
        {closureChip ?? yearChip ?? null}
      </div>
      {data && data.meta.totalPages > 1 ? (
        <p className="text-xs text-muted-foreground">{tl("pageOnly")}</p>
      ) : null}

      {query.isPending ? (
        <div className="space-y-3" aria-busy="true" data-testid="finances-overview-loading">
          {isClubList ? null : <Skeleton className="h-20 w-full rounded-xl" />}
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : error && !data ? (
        <ErrorState
          kind={error.kind}
          detail={error.detail}
          description={t("overview.loadError")}
          onRetry={() => void query.refetch()}
        />
      ) : data ? (
        <>
          {isClubList ? null : (
            <KpiStrip rowFrom="xl" aria-label={t("overview.totals.label")}>
              <KpiStripItem
                label={t("overview.totals.income")}
                value={`+${formatAmount(data.totals.income)}`}
                valueClassName={data.totals.income > 0 ? "text-success" : undefined}
              />
              <KpiStripItem
                label={t("overview.totals.expenses")}
                value={`−${formatAmount(data.totals.expenses)}`}
              />
              <KpiStripItem
                label={t("overview.totals.net")}
                value={formatAmount(data.totals.net)}
                valueClassName={data.totals.net < 0 ? "text-destructive" : undefined}
              />
              <KpiStripItem
                label={t("overview.totals.balance")}
                value={formatAmount(data.totals.balance)}
                valueClassName={data.totals.balance < 0 ? "text-destructive" : undefined}
                emphasis
              />
              <KpiStripItem label={t("overview.totals.movements")} value={data.totals.movements} />
            </KpiStrip>
          )}

          {rows.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={t("overview.empty.title")}
              description={t("overview.empty.description")}
            />
          ) : visibleRows.length === 0 ? (
            <EmptyState
              icon={Search}
              variant="no-results"
              title={tl("noMatchTitle")}
              description={tl("noMatchDescription")}
            >
              <Button type="button" variant="outline" size="sm" onClick={() => setSearch("")}>
                {tl("searchClear")}
              </Button>
            </EmptyState>
          ) : (
            <>
              {query.isError ? (
                <StaleDataNotice at={query.dataUpdatedAt} onRetry={() => void query.refetch()} />
              ) : null}
              <DataTableShell aria-busy={query.isFetching}>
                <FinancesClubsTable
                  rows={visibleRows}
                  month={monthNumber}
                  sort={sort}
                  onSort={(key) =>
                    setSort((current) => ({
                      key,
                      dir:
                        current.key === key
                          ? current.dir === "asc"
                            ? "desc"
                            : "asc"
                          : defaultDirectionFor(key),
                    }))
                  }
                  formatAmount={formatAmount}
                  formatDay={formatDay}
                  monthName={monthName}
                  onOpen={openClub}
                />
                {isClubList ? (
                  <div className="flex flex-col gap-1 border-t px-3 py-2.5 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
                    <span>
                      {tf("clubsFooter", { total: data.meta.total, scope: scopeLabel })}
                    </span>
                    <span className="tabular-nums">
                      {tl("footerTotals", {
                        income: formatAmount(data.totals.income),
                        expenses: formatAmount(data.totals.expenses),
                        net: formatSignedAmount(data.totals.net, formatAmount),
                        balance: formatAmount(data.totals.balance),
                      })}
                    </span>
                  </div>
                ) : null}
              </DataTableShell>
              <p className="text-xs text-muted-foreground">{t("overview.autoCloseNote")}</p>
              {totalPages > 1 ? (
                <DataTablePagination
                  page={data.meta.page}
                  totalPages={totalPages}
                  total={data.meta.total}
                  limit={FINANCES_OVERVIEW_LIMIT}
                  limitOptions={[FINANCES_OVERVIEW_LIMIT]}
                  onPageChange={setPage}
                  onPageSizeChange={() => setPage(1)}
                />
              ) : null}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

/** «12 clubes · saldo del territorio $X · N sin movimientos en <mes> · Club Y con saldo negativo». */
function ClubsFinding({
  total,
  balance,
  unreported,
  monthLabel,
  negative,
}: {
  total: number;
  balance: string;
  unreported: number;
  monthLabel: string;
  negative: string[];
}) {
  const tl = useTranslations("finances.overview.list");
  const tf = useTranslations("finances.libro");
  return (
    <>
      <span className="font-medium text-foreground">{tl("findingClubs", { total })}</span>
      {" · "}
      {tl("findingBalance", { amount: balance })}
      {unreported > 0 ? (
        <>
          {" · "}
          <span className="font-medium text-warning">
            {tf("findingUnreported", { count: unreported, month: monthLabel })}
          </span>
        </>
      ) : null}
      {negative.length > 0 ? (
        <>
          {" · "}
          <span className="font-medium text-destructive">
            {negative.length === 1
              ? tl("findingNegativeOne", { club: negative[0] })
              : tl("findingNegativeMany", { count: negative.length })}
          </span>
        </>
      ) : null}
    </>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  allLabel,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  allLabel: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}) {
  return (
    <NativeSelect
      id={id}
      aria-label={label}
      className="w-full min-w-44"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value={ALL}>{allLabel}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}
