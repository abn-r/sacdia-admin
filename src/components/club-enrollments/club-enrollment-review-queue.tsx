"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ClipboardList, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorStateTableRow } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { UrlTabs, useUrlTab, type UrlTabItem } from "@/components/shared/url-tabs";
import { errorStateFromError } from "@/lib/api/error-state";
import { ClubEnrollmentReviewSheet } from "@/components/club-enrollments/club-enrollment-review-sheet";
import {
  CLUB_ENROLLMENTS_LIST_KEY,
  useEnrollmentRoleLabel,
} from "@/components/club-enrollments/club-enrollment-shared";
import {
  listClubEnrollmentQueue,
  type ClubEnrollmentCounts,
  type ClubEnrollmentItem,
  type ClubEnrollmentReviewStatus,
} from "@/lib/api/club-enrollment-review";
import {
  getActiveEcclesiasticalYearId,
  listClubTypes,
  listEcclesiasticalYears,
} from "@/lib/api/catalogs";
import { listLocalFields, type LocalField } from "@/lib/api/geography";
import { unwrapApiData } from "@/lib/api/unwrap";
import { pickYearOptions } from "@/lib/ecclesiastical-year-options";
import { useFormatDate } from "@/lib/format-locale";
import { QueueAge } from "@/components/review-queues/queue-age";
import { QueueFinding } from "@/components/review-queues/queue-finding";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { queueTiming } from "@/lib/review-queues/timing";

const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_LIMIT = 20;
const ALL = "";

const TABS: ReadonlyArray<{
  status: ClubEnrollmentReviewStatus;
  label: "pending" | "approved" | "rejected";
}> = [
  { status: "pending_validation", label: "pending" },
  { status: "active", label: "approved" },
  { status: "rejected", label: "rejected" },
];

// Only on md..lg: below md the rows stack as cards and must keep every field.
const HIDE_NARROW = "md:max-xl:hidden";
const ACTIONS_CLASS = "w-px whitespace-nowrap";
const HEAD_CLASS = "h-9 px-3 text-xs font-medium text-muted-foreground";
const CATALOG_STALE_MS = 5 * 60_000;
/** Clicks on these inside a row act on themselves, not on the row. */
const ROW_IGNORE = "button, a, input, label, [role='checkbox']";

/** No deadline: the age is only how long the registration has waited. */
const timingOf = (item: ClubEnrollmentItem) =>
  queueTiming({ sentAt: item.submitted_at ?? item.created_at });

function toId(value: string): number | null {
  const parsed = Number(value);
  return value !== ALL && Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function personName(person: { user_id: string; name: string | null } | null): string {
  if (!person) return "—";
  return person.name?.trim() || person.user_id;
}

interface ClubEnrollmentReviewQueueProps {
  /** Local fields of the viewer's territory; without it the whole catalog is offered. */
  localFields?: LocalField[];
  /** With a title the queue renders its own header, so the finding can follow the loaded counts. */
  title?: string;
  /** Static description: what the header says until the counts load. */
  description?: string;
}

export function ClubEnrollmentReviewQueue({
  title,
  description,
  localFields: territoryFields,
}: ClubEnrollmentReviewQueueProps = {}) {
  const t = useTranslations("club_enrollments");
  const tq = useTranslations("queues.requests.enrollments");
  const tk = useTranslations("queues.kit");
  const formatDate = useFormatDate();
  const roleLabel = useEnrollmentRoleLabel();

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = useUrlTab("tab", "pending");
  const status: ClubEnrollmentReviewStatus =
    TABS.find((tab) => tab.label === tabParam)?.status ?? "pending_validation";
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  // undefined = user did not choose: the current year applies.
  const [yearChoice, setYearChoice] = useState<string | undefined>(undefined);
  const [localFieldId, setLocalFieldId] = useState(ALL);
  const [clubTypeId, setClubTypeId] = useState(ALL);
  const [openId, setOpenId] = useState<string | null>(null);
  // Last version of the open registration, so the sheet keeps it while the page refetches.
  const [openRow, setOpenRow] = useState<ClubEnrollmentItem | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setSearch((current) => {
        const next = searchInput.trim();
        if (next !== current) setPage(1);
        return next;
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  // Catalog calls never block the queue: if one fails the filter just offers «Todos».
  const currentYear = useQuery({
    queryKey: ["club-enrollments", "current-year"],
    queryFn: getActiveEcclesiasticalYearId,
    staleTime: CATALOG_STALE_MS,
  });
  const years = useQuery({
    queryKey: ["club-enrollments", "years"],
    queryFn: async () => unwrapApiData<Awaited<ReturnType<typeof listEcclesiasticalYears>>>(await listEcclesiasticalYears()),
    staleTime: CATALOG_STALE_MS,
  });
  const catalogFields = useQuery({
    queryKey: ["club-enrollments", "local-fields"],
    queryFn: async () => unwrapApiData<Awaited<ReturnType<typeof listLocalFields>>>(await listLocalFields()),
    staleTime: CATALOG_STALE_MS,
    enabled: !territoryFields,
  });
  const localFields = { data: territoryFields ?? catalogFields.data };
  const clubTypes = useQuery({
    queryKey: ["club-enrollments", "club-types"],
    queryFn: async () => unwrapApiData<Awaited<ReturnType<typeof listClubTypes>>>(await listClubTypes()),
    staleTime: CATALOG_STALE_MS,
  });

  const yearOptions = pickYearOptions(years.data ?? [], currentYear.data ?? null);
  const yearId =
    yearChoice !== undefined ? toId(yearChoice) : (currentYear.data ?? null);
  const yearReady = yearChoice !== undefined || !currentYear.isPending;
  const localFieldFilter = toId(localFieldId);
  const clubTypeFilter = toId(clubTypeId);

  const query = useQuery({
    queryKey: [
      ...CLUB_ENROLLMENTS_LIST_KEY,
      status,
      search,
      yearId,
      localFieldFilter,
      clubTypeFilter,
      page,
      limit,
    ],
    queryFn: () =>
      listClubEnrollmentQueue({
        status,
        search,
        ecclesiasticalYearId: yearId,
        localFieldId: localFieldFilter,
        clubTypeId: clubTypeFilter,
        page,
        limit,
      }),
    enabled: yearReady,
    staleTime: 30_000,
  });

  const data = query.data;
  // Counts cover the whole scope: keep the last known ones while another tab loads.
  const [counts, setCounts] = useState<ClubEnrollmentCounts | null>(null);
  const [countsSource, setCountsSource] = useState(data);
  if (data !== countsSource) {
    setCountsSource(data);
    if (data) setCounts(data.meta.counts);
  }
  const total = data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  // An action can empty the last page: step back to the last one that exists.
  if (data && data.items.length === 0 && total > 0 && page > totalPages) {
    setPage(totalPages);
  }

  // Changing tab resets paging: the page lives in local state, the tab in the URL.
  const [pageTab, setPageTab] = useState(status);
  if (pageTab !== status) {
    setPageTab(status);
    setPage(1);
  }

  function goToTab(label: "pending" | "approved" | "rejected") {
    const next = new URLSearchParams(searchParams?.toString() ?? "");
    if (label === "pending") next.delete("tab");
    else next.set("tab", label);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  // A viewer whose scope is one local field gets a constant column and filter: hide them.
  const singleLocalField = (localFields.data?.length ?? 0) === 1;
  const tabItems: UrlTabItem[] = TABS.map((tab) => ({
    value: tab.label,
    label: t(`tabs.${tab.label}`),
    ...(counts ? { count: counts[tab.label] } : {}),
  }));
  const failure = query.isError && !data ? errorStateFromError(query.error) : null;
  const isFiltered =
    search.length > 0 || localFieldFilter !== null || clubTypeFilter !== null;
  const emptyKey =
    status === "pending_validation" ? "pending" : status === "active" ? "approved" : "rejected";
  const reviewed = status !== "pending_validation";
  const loading = !yearReady || query.isPending;

  const items = useMemo(() => data?.items ?? [], [data]);
  const orderedIds = useMemo(() => items.map((row) => row.enrollment_id), [items]);
  const selected = openId === null ? null : (items.find((row) => row.enrollment_id === openId) ?? openRow);

  function openSheet(id: string | null) {
    setOpenId(id);
    setOpenRow(id === null ? null : (items.find((row) => row.enrollment_id === id) ?? null));
  }
  const navigation = useQueueNavigation(orderedIds, openId, openSheet);

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setLocalFieldId(ALL);
    setClubTypeId(ALL);
    setPage(1);
  }

  const header = title ? (
    <PageHeader
      className="mb-2"
      title={title}
      description={
        counts ? <QueueFinding pending={counts.pending} /> : description
      }
    />
  ) : null;

  return (
    <div className="space-y-4">
      {header}
      {query.isError && data ? <StaleDataNotice at={query.dataUpdatedAt} onRetry={() => void query.refetch()} /> : null}

      <UrlTabs tabs={tabItems} defaultValue="pending" ariaLabel={t("tabs.label")} />

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor="club-enrollments-search" className="text-xs text-muted-foreground">
            {t("search.label")}
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="club-enrollments-search"
              type="search"
              value={searchInput}
              maxLength={100}
              placeholder={t("search.placeholder")}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <FilterSelect
          id="club-enrollments-year"
          label={t("filters.year")}
          value={yearChoice ?? (yearId ? String(yearId) : ALL)}
          onChange={(value) => changeFilter(setYearChoice, value)}
          allLabel={t("filters.currentYear")}
          options={yearOptions}
        />
        {singleLocalField ? null : (
          <FilterSelect
            id="club-enrollments-local-field"
            label={t("filters.localField")}
            value={localFieldId}
            onChange={(value) => changeFilter(setLocalFieldId, value)}
            allLabel={t("filters.allLocalFields")}
            options={(localFields.data ?? []).map((f) => ({
              value: String(f.local_field_id),
              label: f.name,
            }))}
          />
        )}
        <FilterSelect
          id="club-enrollments-club-type"
          label={t("filters.clubType")}
          value={clubTypeId}
          onChange={(value) => changeFilter(setClubTypeId, value)}
          allLabel={t("filters.allClubTypes")}
          options={(clubTypes.data ?? []).map((c) => ({
            value: String(c.club_type_id),
            label: c.name,
          }))}
        />
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" data-testid="club-enrollments-loading">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 rounded-xl bg-card p-4 shadow-card">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="ml-auto h-8 w-20" />
            </div>
          ))}
        </div>
      ) : failure ? (
        <DataTableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={HEAD_CLASS}>{t("table.club")}</TableHead>
                <TableHead className={HEAD_CLASS}>{t("table.director")}</TableHead>
                <TableHead className={HEAD_CLASS}>{t("table.submitted")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <ErrorStateTableRow
                colSpan={3}
                kind={failure.kind}
                icon={ClipboardList}
                title={tq("error.title")}
                description={tq("error.description")}
                {...(failure.detail ? { detail: failure.detail } : {})}
                onRetry={() => void query.refetch()}
              />
            </TableBody>
          </Table>
        </DataTableShell>
      ) : data && data.items.length === 0 ? (
        isFiltered ? (
          <EmptyState
            icon={Search}
            variant="no-results"
            title={t("empty.noResultsTitle")}
            description={t("empty.noResultsDescription")}
          >
            <Button variant="outline" size="sm" onClick={clearFilters}>
              {t("empty.clearFilters")}
            </Button>
          </EmptyState>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title={t(`empty.${emptyKey}.title`)}
            description={t(`empty.${emptyKey}.description`)}
          >
            {status === "pending_validation" ? (
              <Button variant="outline" size="sm" onClick={() => goToTab("approved")}>
                {tq("viewApproved")}
              </Button>
            ) : null}
          </EmptyState>
        )
      ) : data ? (
        <>
          <DataTableShell aria-busy={query.isFetching}>
            <Table className="max-md:block">
              <TableHeader className="max-md:sr-only">
                <TableRow>
                  <TableHead className={HEAD_CLASS}>{t("table.club")}</TableHead>
                  {singleLocalField ? null : (
                    <TableHead className={`${HEAD_CLASS} ${HIDE_NARROW}`}>{t("table.localField")}</TableHead>
                  )}
                  <TableHead className={HEAD_CLASS}>{t("table.director")}</TableHead>
                  {reviewed ? (
                    <TableHead className={HEAD_CLASS}>{t("table.submitted")}</TableHead>
                  ) : (
                    <TableHead className={`${HEAD_CLASS} text-right`}>{tk("columns.sent")}</TableHead>
                  )}
                  {reviewed ? (
                    <>
                      <TableHead className={HEAD_CLASS}>{t("table.reviewer")}</TableHead>
                      <TableHead className={HEAD_CLASS}>{t("table.reviewedAt")}</TableHead>
                    </>
                  ) : null}
                  <TableHead className={`${HEAD_CLASS} ${ACTIONS_CLASS} text-right`}>{t("table.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="max-md:block">
                {data.items.map((item) => (
                  <EnrollmentRow
                    key={item.enrollment_id}
                    item={item}
                    reviewed={reviewed}
                    showLocalField={!singleLocalField}
                    submitted={formatDate(item.submitted_at ?? item.created_at)}
                    selected={openId === item.enrollment_id}
                    reviewer={
                      item.reviewed_by
                        ? `${personName(item.reviewed_by)}${
                            item.reviewer_role ? ` · ${roleLabel(item.reviewer_role)}` : ""
                          }`
                        : "—"
                    }
                    reviewedAt={item.reviewed_at ? formatDate(item.reviewed_at) : "—"}
                    actionLabel={reviewed ? t("table.view") : t("table.review")}
                    onOpen={() => openSheet(item.enrollment_id)}
                  />
                ))}
              </TableBody>
            </Table>
          </DataTableShell>
          <DataTablePagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
          />
        </>
      ) : null}

      {selected ? (
        <ClubEnrollmentReviewSheet
          item={selected}
          open
          navigation={navigation}
          onOpenChange={(open) => {
            if (!open) openSheet(null);
          }}
        />
      ) : null}
    </div>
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
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <NativeSelect id={id} className="w-full" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value={ALL}>{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

function EnrollmentRow({
  item,
  reviewed,
  showLocalField,
  submitted,
  selected,
  reviewer,
  reviewedAt,
  actionLabel,
  onOpen,
}: {
  item: ClubEnrollmentItem;
  reviewed: boolean;
  showLocalField: boolean;
  submitted: string;
  selected: boolean;
  reviewer: string;
  reviewedAt: string;
  actionLabel: string;
  onOpen: () => void;
}) {
  const muted = "px-3 py-2.5 align-middle text-sm text-muted-foreground tabular-nums max-md:p-0 max-md:text-[13px]";
  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest(ROW_IGNORE)) return;
        onOpen();
      }}
      className="cursor-pointer hover:bg-muted/30 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-1 max-md:px-4 max-md:py-3"
    >
      <TableCell className="min-w-40 px-3 py-2.5 align-middle max-md:order-1 max-md:min-w-0 max-md:max-w-none max-md:flex-1 max-md:p-0">
        <button
          type="button"
          onClick={onOpen}
          className="block max-w-full truncate rounded-sm text-left text-sm font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {item.club.name}
        </button>
        <span className="block truncate text-xs text-muted-foreground">{item.section.club_type_name}</span>
      </TableCell>
      {showLocalField ? (
        <TableCell className={`${muted} ${HIDE_NARROW} max-md:order-3`}>{item.local_field.name}</TableCell>
      ) : null}
      <TableCell className={`${muted} max-md:order-4`}>{personName(item.board.director)}</TableCell>
      {reviewed ? (
        <TableCell className={`${muted} max-md:order-5`}>{submitted}</TableCell>
      ) : (
        <TableCell className="px-3 py-2.5 text-right align-middle text-sm max-md:order-5 max-md:p-0 max-md:text-[13px]">
          <QueueAge timing={timingOf(item)} />
        </TableCell>
      )}
      {reviewed ? (
        <>
          <TableCell className={`${muted} max-md:order-6`}>{reviewer}</TableCell>
          <TableCell className={`${muted} max-md:order-7`}>{reviewedAt}</TableCell>
        </>
      ) : null}
      <TableCell className={`px-3 py-2.5 text-right align-middle ${ACTIONS_CLASS} max-md:order-2 max-md:p-0`}>
        <Button
          type="button"
          size="sm"
          variant={reviewed ? "outline" : "soft"}
          aria-label={`${actionLabel}: ${item.club.name}`}
          onClick={onOpen}
        >
          {actionLabel}
        </Button>
      </TableCell>
    </TableRow>
  );
}
