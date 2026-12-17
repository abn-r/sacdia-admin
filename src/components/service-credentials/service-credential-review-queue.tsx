"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Clock, FileSearch, FileText, Image as ImageIcon, Info, Search } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import { PageHeader } from "@/components/shared/page-header";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { UrlTabs, useUrlTab } from "@/components/shared/url-tabs";
import { errorStateFromError } from "@/lib/api/error-state";
import { ServiceCredentialReviewSheet } from "@/components/service-credentials/service-credential-review-sheet";
import {
  SectionMark,
  SERVICE_CREDENTIALS_LIST_KEY,
  todayIsoDate,
  useRoleLabel,
  useShortDate,
} from "@/components/service-credentials/service-credential-shared";
import {
  listServiceCredentialReviews,
  SERVICE_CREDENTIAL_EXPIRING_DAYS,
  SERVICE_CREDENTIAL_LATE_DAYS,
  type ServiceCredentialLocalField,
  type ServiceCredentialNeighbour,
  type ServiceCredentialReviewCounts,
  type ServiceCredentialReviewItem,
  type ServiceCredentialReviewPage,
  type ServiceCredentialReviewStatus,
  type ServiceCredentialValidityFilter,
} from "@/lib/api/service-credentials";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { isLateWait, validityOf, waitingDays } from "@/lib/service-credentials/view";
import { cn } from "@/lib/utils";

const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_LIMIT = 20;

type TabKey = "pending" | "approved" | "rejected";

const TABS: ReadonlyArray<{ status: ServiceCredentialReviewStatus; label: TabKey }> = [
  { status: "PENDING_REVIEW", label: "pending" },
  { status: "APPROVED", label: "approved" },
  { status: "REJECTED", label: "rejected" },
];

const HEAD_CLASS = "h-9 px-3 text-xs font-medium text-muted-foreground";
const CELL = "px-3 py-2.5 align-middle text-sm max-md:hidden";
/** The one cell that stays on a phone, at the right of the two-line row. */
const CELL_VALUE =
  "px-3 py-2.5 align-middle text-sm max-md:col-start-2 max-md:row-start-1 max-md:p-0 max-md:text-right";
/** Clicks on these inside a row act on themselves, not on the row. */
const ROW_IGNORE = "button, a, input, label, [role='checkbox']";
const VALIDITY_PARAM: ReadonlyArray<ServiceCredentialValidityFilter> = ["all", "expiring", "expired"];

function initials(name: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

type QueueMeta = ServiceCredentialReviewPage["meta"];

interface ServiceCredentialReviewQueueProps {
  /** With a title the queue renders its own header, so the finding can follow the loaded counts. */
  title?: string;
  /** Static description: what the header says until the counts load. */
  description?: string;
}

export function ServiceCredentialReviewQueue({ title, description }: ServiceCredentialReviewQueueProps = {}) {
  const t = useTranslations("service_credentials");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // The state lives in the URL (?tab=, ?validity=, ?field=, ?q=), so a reload or a shared link keeps it.
  const rawTab = useUrlTab("tab", "pending");
  const tabKey: TabKey = TABS.find((tab) => tab.label === rawTab)?.label ?? "pending";
  const status: ServiceCredentialReviewStatus = TABS.find((tab) => tab.label === tabKey)?.status ?? "PENDING_REVIEW";
  const search = (searchParams?.get("q") ?? "").trim();
  const rawValidity = searchParams?.get("validity") ?? "all";
  const validityParam: ServiceCredentialValidityFilter = VALIDITY_PARAM.includes(rawValidity as ServiceCredentialValidityFilter)
    ? (rawValidity as ServiceCredentialValidityFilter)
    : "all";
  // Validity only means something for approvals.
  const validity: ServiceCredentialValidityFilter = status === "APPROVED" ? validityParam : "all";
  const rawField = Number(searchParams?.get("field"));
  const fieldId = Number.isInteger(rawField) && rawField > 0 ? rawField : null;

  const setParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams?.toString() ?? "");
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Validity only exists on Aprobadas: leaving it drops the param, coming back starts at «Todas».
  const hasValidityParam = searchParams?.has("validity") ?? false;
  useEffect(() => {
    if (status !== "APPROVED" && hasValidityParam) setParams({ validity: null });
  }, [status, hasValidityParam, setParams]);

  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => {
    const handle = window.setTimeout(() => {
      const next = searchInput.trim();
      if (next !== search) setParams({ q: next || null });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [searchInput, search, setParams]);

  // Any change of tab, search, validity or field starts again on page 1.
  const filterKey = `${status}|${search}|${validity}|${fieldId ?? ""}`;
  const [page, setPage] = useState(1);
  const [pageKey, setPageKey] = useState(filterKey);
  if (pageKey !== filterKey) {
    setPageKey(filterKey);
    setPage(1);
  }
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: [...SERVICE_CREDENTIALS_LIST_KEY, status, search, validity, fieldId, page, limit],
    queryFn: () =>
      listServiceCredentialReviews({
        status,
        search,
        page,
        limit,
        ...(validity !== "all" ? { validity } : {}),
        ...(fieldId ? { local_field_id: fieldId } : {}),
      }),
    staleTime: 30_000,
  });

  const data = query.data;
  // Counts cover the whole scope: keep the last known ones while another tab loads.
  const [meta, setMeta] = useState<QueueMeta | null>(null);
  // The headline counts everything waiting, so it ignores search and field: keep the last unfiltered one.
  const [waiting, setWaiting] = useState<number | null>(null);
  const [metaSource, setMetaSource] = useState(data);
  if (data !== metaSource) {
    setMetaSource(data);
    if (data) {
      setMeta(data.meta);
      if (waiting === null || (!search && !fieldId)) setWaiting(data.meta.counts.pending);
    }
  }
  const counts: ServiceCredentialReviewCounts | null = meta?.counts ?? null;
  const localFields: ServiceCredentialLocalField[] = meta?.local_fields ?? [];
  const showField = localFields.length >= 2;
  const total = data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  // An action can empty the last page: step back to the last one that exists.
  if (data && data.items.length === 0 && total > 0 && page > totalPages) {
    setPage(totalPages);
  }

  const isFiltered = search.length > 0 || fieldId !== null || validity !== "all";
  const orderedIds = useMemo(() => (data?.items ?? []).map((row) => row.credential_id), [data]);
  const navigation = useQueueNavigation(orderedIds, selectedId, setSelectedId);

  function clearFilters() {
    setSearchInput("");
    setParams({ q: null, field: null, validity: null });
  }

  return (
    <div className="space-y-4">
      {title ? (
        <PageHeader
          className="mb-2"
          title={title}
          description={meta && counts ? <Finding meta={meta} pending={waiting ?? counts.pending} tab={tabKey} /> : description}
        />
      ) : null}

      <UrlTabs
        ariaLabel={t("tabs.label")}
        defaultValue="pending"
        tabs={TABS.map((tab) => ({
          value: tab.label,
          label: t(`tabs.${tab.label}`),
          ...(counts ? { count: counts[tab.label] } : {}),
        }))}
      />

      <TooltipProvider delayDuration={150}>
        <DataTableShell aria-busy={query.isFetching} role="tabpanel" aria-label={t(`tabs.${tabKey}`)}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2.5">
            <h2 className="font-semibold text-sm tracking-tight">
              {t(`tabs.${tabKey}`)}
              {data ? <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{total}</span> : null}
            </h2>
            {tabKey === "approved" && counts ? (
              <div role="group" aria-label={t("validityFilter.label")} className="mr-auto flex flex-wrap items-center gap-1.5 max-sm:w-full">
                {(
                  [
                    ["all", counts.approved],
                    ["expiring", counts.approved_expiring ?? 0],
                    ["expired", counts.approved_expired ?? 0],
                  ] as const
                ).map(([key, count]) => (
                  <ValidityChip
                    key={key}
                    pressed={validity === key}
                    label={t(`validityFilter.${key}`, { days: SERVICE_CREDENTIAL_EXPIRING_DAYS })}
                    count={count}
                    onClick={() => setParams({ validity: key === "all" ? null : key })}
                  />
                ))}
              </div>
            ) : (
              <span className="mr-auto" />
            )}
            {showField ? (
              <div className="max-sm:w-full">
                <Label htmlFor="service-credentials-field" className="sr-only">
                  {t("field.label")}
                </Label>
                <NativeSelect
                  id="service-credentials-field"
                  size="sm"
                  className="max-sm:w-full"
                  value={fieldId ? String(fieldId) : "all"}
                  onChange={(event) => setParams({ field: event.target.value === "all" ? null : event.target.value })}
                >
                  <option value="all">{t("field.all")}</option>
                  {localFields.map((field) => (
                    <option key={field.id} value={String(field.id)}>
                      {field.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
            <div className="relative w-64 max-sm:w-full">
              <Label htmlFor="service-credentials-search" className="sr-only">
                {t("search.label")}
              </Label>
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="service-credentials-search"
                type="search"
                value={searchInput}
                maxLength={100}
                placeholder={t("search.placeholder")}
                onChange={(event) => setSearchInput(event.target.value)}
                className="h-8 pl-8"
              />
            </div>
          </div>

          {query.isPending ? (
            <div className="divide-y" aria-busy="true" data-testid="service-credentials-loading">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center gap-4 px-3 py-3">
                  <Skeleton className="size-7 shrink-0 rounded-full" />
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="size-5 max-md:hidden" />
                  <Skeleton className="h-4 w-32 max-md:hidden" />
                  <Skeleton className="h-4 w-20 max-md:hidden" />
                  <Skeleton className="ml-auto h-4 w-16" />
                </div>
              ))}
            </div>
          ) : query.isError && !data ? (
            <div className="p-4">
              <ErrorState
                {...errorStateFromError(query.error)}
                title={t("error.title")}
                onRetry={() => void query.refetch()}
              />
            </div>
          ) : data && data.items.length === 0 ? (
            <div className="p-4">
              {isFiltered ? (
                <EmptyState
                  icon={Search}
                  variant="no-results"
                  title={t("empty.noResultsTitle")}
                  description={search ? t("empty.noResultsSearch", { search }) : t("empty.noResultsFilters")}
                >
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    {t("empty.clearFilters")}
                  </Button>
                </EmptyState>
              ) : (
                <EmptyState
                  icon={FileSearch}
                  title={t(`empty.${tabKey}.title`)}
                  description={t(`empty.${tabKey}.description`)}
                />
              )}
            </div>
          ) : data ? (
            <>
              {query.isError ? (
                <div className="px-3 pt-3">
                  <StaleDataNotice at={query.dataUpdatedAt} onRetry={() => void query.refetch()} />
                </div>
              ) : null}
              <CredentialTable
                tab={tabKey}
                items={data.items}
                showField={showField}
                selectedId={selectedId}
                onOpen={setSelectedId}
              />
            </>
          ) : null}
        </DataTableShell>
      </TooltipProvider>

      {data && data.items.length > 0 ? (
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
      ) : null}

      <p className="flex items-start gap-2 text-muted-foreground text-xs">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{t("scope")}</span>
      </p>

      <ServiceCredentialReviewSheet
        credentialId={selectedId}
        open={selectedId !== null}
        navigation={navigation}
        showField={showField}
        onSelect={setSelectedId}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      />
    </div>
  );
}

function ValidityChip({
  pressed,
  label,
  count,
  onClick,
}: {
  pressed: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        pressed
          ? "border-primary/30 bg-primary-soft text-primary-soft-foreground"
          : "bg-background text-foreground hover:bg-muted",
      )}
    >
      {label}
      <span className="tabular-nums text-muted-foreground">{count}</span>
    </button>
  );
}

/** The sentence under the title: what waits, the oldest, what is late; in Aprobadas, what expires. */
function Finding({ meta, pending, tab }: { meta: QueueMeta; pending: number; tab: TabKey }) {
  const t = useTranslations("service_credentials.finding");
  const bold = (chunks: ReactNode) => <b className="font-medium text-foreground">{chunks}</b>;
  const oldest = meta.oldest_pending ?? null;
  const late = meta.pending_late ?? 0;
  const expired = meta.counts.approved_expired ?? 0;
  const expiring = meta.counts.approved_expiring ?? 0;

  return (
    <span data-testid="queue-finding">
      {pending === 0 ? (
        t("none")
      ) : (
        <>
          {oldest
            ? t.rich("pending", {
                count: pending,
                name: oldest.name,
                days: waitingDays(oldest.submitted_at),
                b: bold,
              })
            : t.rich("pendingOnly", { count: pending, b: bold })}
          {late > 0 ? (
            <>
              {" "}
              <span className="inline-flex items-center gap-1 font-medium text-warning">
                <Clock aria-hidden className="size-3" />
                {t("late", { count: late, days: SERVICE_CREDENTIAL_LATE_DAYS })}
              </span>
            </>
          ) : null}
        </>
      )}
      {tab === "approved" && (expired > 0 || expiring > 0) ? (
        <span className="block">
          {t.rich("approved", { expired, expiring, days: SERVICE_CREDENTIAL_EXPIRING_DAYS, b: bold })}
        </span>
      ) : null}
    </span>
  );
}

function CredentialTable({
  tab,
  items,
  showField,
  selectedId,
  onOpen,
}: {
  tab: TabKey;
  items: ServiceCredentialReviewItem[];
  showField: boolean;
  selectedId: string | null;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("service_credentials.table");
  const headings: Record<TabKey, string[]> = {
    pending: ["person", "section", "club", "completed", "file", "before", "wait"],
    approved: ["person", "section", "club", "approvedOn", "approvedBy", "validity"],
    rejected: ["person", "section", "club", "rejectedOn", "reason", "after"],
  };
  const rightAligned = new Set(["wait", "validity"]);
  return (
    <Table className="max-md:block">
      <TableHeader className="max-md:sr-only">
        <TableRow>
          {headings[tab].map((key) => (
            <TableHead
              key={key}
              className={cn(HEAD_CLASS, key === "section" && "w-16", rightAligned.has(key) && "text-right")}
            >
              {t(key as "person")}
            </TableHead>
          ))}
          {tab === "pending" ? <RowActionsHead className="w-28" /> : null}
        </TableRow>
      </TableHeader>
      <TableBody className="max-md:block">
        {items.map((item) => (
          <CredentialRow
            key={item.credential_id}
            tab={tab}
            item={item}
            showField={showField}
            selected={selectedId === item.credential_id}
            onOpen={() => onOpen(item.credential_id)}
          />
        ))}
      </TableBody>
    </Table>
  );
}

function Two({ main, sub, className }: { main: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <span className={cn("flex flex-col", className)}>
      <span>{main}</span>
      {sub ? <span className="text-muted-foreground text-xs">{sub}</span> : null}
    </span>
  );
}

function CredentialRow({
  tab,
  item,
  showField,
  selected,
  onOpen,
}: {
  tab: TabKey;
  item: ServiceCredentialReviewItem;
  showField: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("service_credentials");
  const formatShort = useShortDate();
  const roleLabel = useRoleLabel();
  const today = todayIsoDate();
  const name = item.user.name?.trim() || item.user.user_id;
  const roles = (item.owner_roles ?? []).map((slug) => roleLabel(slug)).join(", ");
  const club = item.club_name ?? "—";
  const reviewer = item.reviewer_name ?? null;

  const person = (
    <TableCell className="px-3 py-2.5 align-middle max-md:col-start-1 max-md:row-start-1 max-md:min-w-0 max-md:p-0 md:min-w-[220px]">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar size="sm" className="max-md:hidden">
          {item.user.photo_url ? <AvatarImage src={item.user.photo_url} alt="" /> : null}
          <AvatarFallback>{initials(item.user.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="block max-w-full truncate rounded-sm text-left text-sm font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {name}
          </button>
          <span className="block truncate text-muted-foreground text-xs">
            {roles}
            <span className="md:hidden">
              {roles ? " · " : ""}
              {club}
            </span>
          </span>
        </div>
      </div>
    </TableCell>
  );
  const section = (
    <TableCell className={cn(CELL, "w-16")}>
      <SectionMark type={item.club_type} />
    </TableCell>
  );
  const clubCell = (
    <TableCell className={CELL}>
      <Two main={club} sub={showField ? item.local_field_name : null} />
    </TableCell>
  );

  const neighbourLabel = (kind: "before" | "after", n: ServiceCredentialNeighbour | null | undefined) => {
    if (!n) {
      return <span className="text-muted-foreground">{kind === "before" ? t("before.first") : t("after.none")}</span>;
    }
    const date = kind === "before" ? (n.reviewed_at ?? n.submitted_at) : n.submitted_at;
    return <Two main={t(`${kind}.${n.status}`)} sub={t(`${kind}.on`, { date: formatShort(date) })} />;
  };

  let cells: ReactNode;
  if (tab === "pending") {
    const days = waitingDays(item.created_at);
    const late = isLateWait(days);
    cells = (
      <>
        {person}
        {section}
        {clubCell}
        <TableCell className={cn(CELL, "text-muted-foreground tabular-nums")}>{formatShort(item.completed_at)}</TableCell>
        <TableCell className={CELL}>
          {item.file_kind ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              {item.file_kind === "pdf" ? <FileText aria-hidden className="size-3.5" /> : <ImageIcon aria-hidden className="size-3.5" />}
              {t(`file.${item.file_kind}`)}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
        <TableCell className={CELL}>{neighbourLabel("before", item.previous)}</TableCell>
        <TableCell className={cn(CELL_VALUE, "tabular-nums")}>
          <span className="flex flex-col items-end" data-late={late ? "true" : undefined}>
            <span className={cn("inline-flex items-center gap-1", late ? "font-medium text-warning" : "text-muted-foreground")}>
              {late ? <Clock aria-hidden className="size-3.5" /> : null}
              {t("wait.days", { count: days })}
              {late ? <span className="sr-only">. {t("wait.lateHint", { count: days })}</span> : null}
            </span>
            <span className="text-muted-foreground text-xs">{t("wait.since", { date: formatShort(item.created_at) })}</span>
          </span>
        </TableCell>
      </>
    );
  } else if (tab === "approved") {
    const v = validityOf(item, today);
    cells = (
      <>
        {person}
        {section}
        {clubCell}
        <TableCell className={cn(CELL, "text-muted-foreground tabular-nums")}>{formatShort(item.reviewed_at)}</TableCell>
        <TableCell className={CELL}>
          <Two main={reviewer ?? roleLabel(item.reviewer_role)} sub={reviewer && item.reviewer_role ? roleLabel(item.reviewer_role) : null} />
        </TableCell>
        <TableCell className={cn(CELL_VALUE, "text-right tabular-nums")}>
          {!v || v.kind === "none" || !v.expiresAt ? (
            <span className="text-muted-foreground">{t("validity.none")}</span>
          ) : v.kind === "expired" ? (
            <Two
              className="items-end"
              main={<span className="font-medium text-destructive">{t("validity.expiredOn", { date: formatShort(v.expiresAt) })}</span>}
              sub={t("validity.ago", { days: v.days })}
            />
          ) : (
            <Two
              className="items-end"
              main={
                <span className={cn(v.kind === "expiring" && "font-medium text-warning")}>
                  {t("validity.until", { date: formatShort(v.expiresAt) })}
                </span>
              }
              sub={v.kind === "expiring" ? t("validity.expiresIn", { days: v.days }) : null}
            />
          )}
        </TableCell>
      </>
    );
  } else {
    cells = (
      <>
        {person}
        {section}
        {clubCell}
        <TableCell className={cn(CELL_VALUE, "tabular-nums md:text-left")}>
          <Two className="max-md:items-end" main={formatShort(item.reviewed_at)} sub={reviewer} />
        </TableCell>
        <TableCell className={cn(CELL, "max-w-[360px] whitespace-normal")}>
          <span className="line-clamp-2 text-muted-foreground">{item.decision_reason ?? "—"}</span>
        </TableCell>
        <TableCell className={CELL}>{neighbourLabel("after", item.next)}</TableCell>
      </>
    );
  }

  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest(ROW_IGNORE)) return;
        onOpen();
      }}
      className="cursor-pointer hover:bg-muted/30 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-start max-md:gap-x-3 max-md:px-4 max-md:py-3"
    >
      {cells}
      {tab === "pending" ? (
        <TableCell className="px-3 py-2.5 align-middle max-md:hidden">
          <RowActions
            label={name}
            actions={[]}
            primary={
              <Button type="button" size="sm" variant="outline" aria-label={`${t("table.review")}: ${name}`} onClick={onOpen}>
                {t("table.review")}
              </Button>
            }
          />
        </TableCell>
      ) : null}
    </TableRow>
  );
}
