"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, DollarSign, Info, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Segmented, type SegmentedOption } from "@/components/shared/segmented";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import {
  ChurchYearLine,
  FinancesSummaryCards,
  FinancesSummaryCardsSkeleton,
} from "@/components/finances/finances-summary-cards";
import { FinancesByCategory } from "@/components/finances/finances-by-category";
import { FinancesExportButton } from "@/components/finances/finances-export-button";
import { MovementSheet } from "@/components/finances/movement-sheet";
import {
  MovementsToolbar,
  type MovementsView,
} from "@/components/finances/movements-toolbar";
import { PeriodSelect } from "@/components/finances/period-select";
import { PeriodState } from "@/components/finances/period-state";
import {
  TransactionsTable,
  TransactionsTableSkeleton,
} from "@/components/finances/transactions-table";
import type { DeleteTransactionDialogProps } from "@/components/finances/delete-transaction-dialog";
import {
  getFinanceByCategory,
  getFinanceCategories,
  isFinanceIncome,
  getFinanceSummary,
  listFinances,
  type Finance,
  type FinanceByCategory,
  type FinanceCategory,
  type FinanceSummary,
  type PaginatedFinances,
} from "@/lib/api/finances";
import { getFinanceSectionLabel, type FinanceClubSection } from "@/lib/finances/club-sections";
import { FINANCES_CHANGED_EVENT } from "@/lib/finances/events";
import { useFinanceDates } from "@/lib/finances/dates";
import { countByType, mergeAfterClosing, pageSlice, sumLive } from "@/lib/finances/ledger";
import { useFinanceMoney } from "@/lib/finances/money";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { rememberClubContext } from "@/lib/club-context/use-club-context";
import { resolveMovementAccess } from "@/lib/finances/access";
import type { FinancePeriod } from "@/lib/finances/period";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import { cn } from "@/lib/utils";

const DeleteTransactionDialog = dynamic<DeleteTransactionDialogProps>(
  () =>
    import("@/components/finances/delete-transaction-dialog").then((m) => ({
      default: m.DeleteTransactionDialog,
    })),
  { ssr: false, loading: () => null },
);

const DEFAULT_PAGE_SIZE = 20;
/** The backend caps a list at 100: the «Tras el cierre» view merges two such lists. */
const AFTER_CLOSING_LIMIT = 100;

interface FinancesDashboardProps {
  clubId: number;
  clubName: string;
  sections: FinanceClubSection[];
  sectionId: number | "all";
  /** Local field of the club, shown under the club name. */
  localFieldName?: string;
  /** «Finanzas › Club» breadcrumb back to the club table (territory roles only). */
  showBreadcrumb?: boolean;
}

export function FinancesDashboard({
  clubId,
  clubName,
  sections,
  sectionId,
  localFieldName,
  showBreadcrumb = false,
}: FinancesDashboardProps) {
  const t = useTranslations("finances");
  const tl = useTranslations("finances.ledger");
  const tb = useTranslations("shared.pageHeader");
  const tf = useTranslations("finances.libro");
  const money = useFinanceMoney();
  const dates = useFinanceDates();
  const router = useRouter();
  const lineId = useId();
  const { canCapability } = useScreenAccess();
  const canCreate = canCapability("finances", "create");
  const canUpdate = canCapability("finances", "update");
  const canDelete = canCapability("finances", "delete");

  const [period, setPeriod] = useState<FinancePeriod>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
  const { year, month } = period;

  const [view, setView] = useState<MovementsView>("all");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);

  const listRequest = useRef(0);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [byCategory, setByCategory] = useState<FinanceByCategory | null>(null);
  const [result, setResult] = useState<PaginatedFinances | null>(null);
  const [afterRows, setAfterRows] = useState<Finance[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingTable, setLoadingTable] = useState(false);
  const [summaryError, setSummaryError] = useState(false);
  const [categoriesError, setCategoriesError] = useState(false);
  const [tableError, setTableError] = useState(false);

  const [selected, setSelected] = useState<Finance | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Finance | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const selectedSectionId = sectionId === "all" ? undefined : sectionId;
  const key = `${clubId}|${year}|${month ?? "all"}|${selectedSectionId ?? "all"}|${view}|${categoryId ?? "all"}|${debouncedSearch}|${page}|${limit}`;

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError(false);
    try {
      setSummary(await getFinanceSummary(clubId, year, month, selectedSectionId));
    } catch {
      setSummary(null);
      setSummaryError(true);
    } finally {
      setLoadingSummary(false);
    }
  }, [clubId, year, month, selectedSectionId]);

  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    setCategoriesError(false);
    try {
      setByCategory(await getFinanceByCategory(clubId, year, month, selectedSectionId));
    } catch {
      setByCategory(null);
      setCategoriesError(true);
    } finally {
      setLoadingCategories(false);
    }
  }, [clubId, year, month, selectedSectionId]);

  const fetchTransactions = useCallback(async () => {
    const requestId = ++listRequest.current;
    setLoadingTable(true);
    setTableError(false);
    const base = { year, month, clubSectionId: selectedSectionId };
    try {
      // The «after closing» rows (changed + deleted) always load: their count is the chip.
      const [changed, deleted, main] = await Promise.all([
        listFinances(clubId, { ...base, postClosing: "changed", limit: AFTER_CLOSING_LIMIT }),
        listFinances(clubId, { ...base, postClosing: "deleted", limit: AFTER_CLOSING_LIMIT }),
        view === "after"
          ? Promise.resolve<PaginatedFinances | null>(null)
          : listFinances(clubId, {
              ...base,
              page,
              limit,
              type: view === "all" ? undefined : view,
              categoryId: categoryId ?? undefined,
              search: debouncedSearch || undefined,
            }),
      ]);
      if (requestId !== listRequest.current) return;
      setAfterRows(mergeAfterClosing(changed.data, deleted.data));
      setResult(main);
      setLoadedKey(key);
      setLoadedAt(new Date());
    } catch {
      if (requestId !== listRequest.current) return;
      setTableError(true);
    } finally {
      if (requestId === listRequest.current) setLoadingTable(false);
    }
  }, [clubId, year, month, selectedSectionId, view, categoryId, page, limit, debouncedSearch, key]);

  const refresh = useCallback(() => {
    void fetchSummary();
    void fetchCategories();
    void fetchTransactions();
  }, [fetchSummary, fetchCategories, fetchTransactions]);

  useEffect(() => {
    void fetchSummary();
    void fetchCategories();
  }, [fetchSummary, fetchCategories]);

  useEffect(() => {
    void fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    setPage(1);
  }, [clubId, year, month, selectedSectionId, view, categoryId, debouncedSearch]);

  useEffect(() => {
    let cancelled = false;
    getFinanceCategories()
      .then((rows) => !cancelled && setCategories(rows))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // The route modal announces saved movements; the list loads client-side.
  useEffect(() => {
    window.addEventListener(FINANCES_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(FINANCES_CHANGED_EVENT, refresh);
  }, [refresh]);

  const sectionLabels = useMemo(
    () =>
      Object.fromEntries(
        sections.map((section) => [section.club_section_id, getFinanceSectionLabel(section)]),
      ),
    [sections],
  );

  const periodLabel = month ? dates.monthYear(year, month) : String(year);
  const closed = month ? (summary ? summary.period_closed === true : null) : null;
  const canWriteClosed = summary?.viewer?.can_write_closed_period === true;
  const writeAccess = resolveMovementAccess({
    canCreate,
    canUpdate,
    canDelete,
    canWriteClosed,
    closed: closed === true,
  });
  const createBlocked = canCreate && !writeAccess.create.allowed;

  // «Tras el cierre» rows filter by type and text on the client (two merged lists).
  const afterVisible = useMemo(() => {
    const needle = debouncedSearch.toLowerCase();
    return afterRows.filter(
      (row) =>
        (categoryId === null || row.finance_category_id === categoryId) &&
        (!needle ||
        (row.description ?? "").toLowerCase().includes(needle) ||
        (row.finances_categories?.name ?? "").toLowerCase().includes(needle)),
    );
  }, [afterRows, debouncedSearch, categoryId]);

  const rows =
    view === "after" ? pageSlice(afterVisible, page, limit) : (result?.data ?? []);
  const total = view === "after" ? afterVisible.length : (result?.total ?? 0);

  const newHref = `/dashboard/finances/new?${new URLSearchParams({
    club: String(clubId),
    ...(selectedSectionId ? { section: String(selectedSectionId) } : {}),
  }).toString()}`;
  const editHref = (finance: Finance) =>
    `/dashboard/finances/${finance.finance_id}/edit?${new URLSearchParams({
      club: String(clubId),
      section: String(finance.club_section_id),
    }).toString()}`;

  const staleTable = tableError && loadedKey !== null && loadedKey === key;
  const failedTable = tableError && !staleTable;
  const hasFilter = view !== "all" || debouncedSearch !== "" || categoryId !== null;

  const sectionLogos = sections.map((section) => ({
    club_type_name: getFinanceSectionLabel(section),
  }));
  const sectionOptions: SegmentedOption<number | "all">[] = [
    { value: "all", label: tf("allSections") },
    ...sections.map((section) => {
      const name = getFinanceSectionLabel(section);
      const logo = resolveClubTypeLogoSrc({ name });
      return {
        value: section.club_section_id,
        label: name,
        icon: logo ? (
          <Image
            src={logo}
            alt=""
            width={18}
            height={18}
            className="object-contain"
            style={{ height: 18, width: "auto" }}
          />
        ) : undefined,
      };
    }),
  ];

  function chooseSection(next: number | "all") {
    rememberClubContext(clubId, next === "all" ? null : next);
    const params = new URLSearchParams({ club: String(clubId) });
    if (next !== "all") params.set("section", String(next));
    router.push(`/dashboard/finances?${params.toString()}`);
  }

  // The selected period's label follows the backend's real state, not the calendar.
  const periodState = month && closed !== null ? (closed ? "closed" : "open") : null;

  function restoreFocus(event: Event) {
    // The row may have re-rendered while the sheet was open: find it again.
    event.preventDefault();
    const id = selected?.finance_id;
    const row =
      id !== undefined
        ? document.querySelector<HTMLElement>(`[data-movement-row="${id}"]`)
        : null;
    (row ?? triggerRef.current)?.focus();
  }

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        {showBreadcrumb ? (
          <nav
            aria-label={tb("breadcrumbNav")}
            className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground"
          >
            <Link href="/dashboard/finances" className="transition-colors hover:text-foreground">
              {tf("crumbRoot")}
            </Link>
            <ChevronRight className="size-3 opacity-50" aria-hidden />
            <span className="text-foreground/80">{clubName}</span>
          </nav>
        ) : null}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-semibold tracking-tight">
              <TooltipProvider>
                <ClubSectionsLogos sections={sectionLogos} size={22} fixedSlots={false} />
              </TooltipProvider>
              <span className="min-w-0 [overflow-wrap:anywhere]">{clubName}</span>
            </h1>
            {localFieldName ? (
              <p className="text-sm text-muted-foreground">{localFieldName}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <FinancesExportButton
              clubId={clubId}
              year={year}
              month={month}
              clubSectionId={selectedSectionId}
            />
            {canCreate ? (
              <Button
                asChild={!createBlocked}
                size="sm"
                className="h-9"
                disabled={createBlocked}
                aria-describedby={createBlocked ? lineId : undefined}
              >
                {createBlocked ? (
                  // A fragment, not a wrapper: the Button lays out its direct
                  // children in a row (icon + label).
                  <>
                    <Plus className="size-4" aria-hidden />
                    {t("dashboard.newTransactionButton")}
                  </>
                ) : (
                  <a
                    href={newHref}
                    onClick={(event) => {
                      event.preventDefault();
                      router.push(newHref);
                    }}
                  >
                    <Plus className="size-4" aria-hidden />
                    {t("dashboard.newTransactionButton")}
                  </a>
                )}
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      {sections.length > 1 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Segmented
            label={tf("sectionsLabel")}
            options={sectionOptions}
            value={sectionId}
            onChange={chooseSection}
            className="overflow-x-auto"
          />
          <PeriodSelect value={period} onChange={setPeriod} selectedState={periodState} />
        </div>
      ) : (
        <PeriodSelect value={period} onChange={setPeriod} selectedState={periodState} />
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <PeriodState
          period={period}
          closed={closed}
          closedAt={summary?.period_closed_at ?? null}
          canWriteClosed={canWriteClosed}
          canWrite={canCreate || canUpdate || canDelete}
          canAddEvidence={canUpdate}
          lineId={lineId}
          loading={loadingSummary && !summary}
        />
      </div>

      {loadingSummary && !summary ? (
        <FinancesSummaryCardsSkeleton />
      ) : summaryError ? (
        <ErrorState
          variant="inline"
          description={t("dashboard.summaryLoadError")}
          onRetry={() => void fetchSummary()}
        />
      ) : summary ? (
        <>
          <FinancesSummaryCards summary={summary} period={period} counts={countByType(byCategory)} />
          <ChurchYearLine summary={summary} />
        </>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 rounded-xl bg-card shadow-card" aria-label={tl("movements")}>
          <MovementsToolbar
            count={loadingTable && !result && view !== "after" ? null : total}
            view={view}
            onViewChange={setView}
            afterCount={afterRows.length}
            search={search}
            onSearchChange={setSearch}
            categories={categories}
            categoryId={categoryId}
            onCategoryChange={setCategoryId}
          />
          <div className="space-y-3 px-4 pb-4">
            {staleTable && loadedAt ? (
              <StaleDataNotice at={loadedAt} onRetry={() => void fetchTransactions()} />
            ) : null}
            {failedTable ? (
              <DataTableShell>
                <ErrorState
                  variant="inline"
                  description={t("dashboard.transactionsLoadError")}
                  onRetry={() => void fetchTransactions()}
                />
              </DataTableShell>
            ) : loadingTable && rows.length === 0 && !result && view !== "after" ? (
              <TransactionsTableSkeleton />
            ) : rows.length === 0 ? (
              <EmptyState
                icon={hasFilter ? Search : DollarSign}
                title={hasFilter ? tl("emptyFilteredTitle") : tl("emptyTitle")}
                description={
                  hasFilter
                    ? tl("emptyFilteredDescription")
                    : tl("emptyDescription", { period: periodLabel })
                }
              />
            ) : (
              <div aria-busy={loadingTable} className={cn(loadingTable && "opacity-70")}>
                <TransactionsTable
                  items={rows}
                  sectionLabels={sectionLabels}
                  showSection={sections.length > 1 && sectionId === "all"}
                  markClosed={closed !== true}
                  afterClosing={view === "after"}
                  selectedId={selected?.finance_id ?? null}
                  onOpen={(finance, trigger) => {
                    triggerRef.current = trigger;
                    setSelected(finance);
                  }}
                />
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t px-1 pt-3 text-sm text-muted-foreground tabular-nums">
                  <span>{tf("tableFooter", { count: total })}</span>
                  {total <= limit ? (
                    <span data-testid="ledger-sum">
                      {tf("sum", {
                        amount: money.signed(sumLive(rows, isFinanceIncome)),
                      })}
                    </span>
                  ) : null}
                </div>
                {total > limit ? (
                  <div className="mt-3">
                    <DataTablePagination
                      page={page}
                      totalPages={Math.max(1, Math.ceil(total / limit))}
                      total={total}
                      limit={limit}
                      onPageChange={setPage}
                      onPageSizeChange={(next) => {
                        setLimit(next);
                        setPage(1);
                      }}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-3">
          <FinancesByCategory
            data={byCategory}
            loading={loadingCategories}
            error={categoriesError}
            onRetry={() => void fetchCategories()}
            periodLabel={periodLabel}
          />
          <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{tf("categoryNote")}</span>
          </p>
        </aside>
      </div>

      <MovementSheet
        finance={selected}
        clubName={clubName}
        sectionName={selected ? (sectionLabels[selected.club_section_id] ?? "") : ""}
        canWriteClosed={canWriteClosed}
        canUpdate={canUpdate}
        canDelete={canDelete}
        onClose={() => setSelected(null)}
        onCloseAutoFocus={restoreFocus}
        onEdit={(finance) => {
          setSelected(null);
          router.push(editHref(finance));
        }}
        onDelete={(finance) => {
          setDeleteTarget(finance);
          setDeleteOpen(true);
        }}
      />

      <DeleteTransactionDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        finance={deleteTarget}
        onSuccess={() => {
          setSelected(null);
          refresh();
        }}
      />
    </div>
  );
}
