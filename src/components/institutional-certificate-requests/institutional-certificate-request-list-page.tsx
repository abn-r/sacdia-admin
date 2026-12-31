"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, GraduationCap, Info, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { UrlTabs } from "@/components/shared/url-tabs";
import { QueueAge } from "@/components/review-queues/queue-age";
import { QueueSortSelect } from "@/components/review-queues/queue-sort";
import { InstitutionalRequestStatusBadge } from "@/components/institutional-certificate-requests/institutional-certificate-request-badges";
import { InstitutionalRequestInsignia } from "@/components/institutional-certificate-requests/institutional-request-insignia";
import {
  INSTITUTIONAL_LIST_TABS,
  applicantNameOf,
  isOldRequest,
  placeOf,
  timingOf,
  yearOf,
  type InstitutionalListTab,
} from "@/components/institutional-certificate-requests/institutional-request-model";
import { isQueueSort, type QueueSort } from "@/lib/review-queues/timing";
import { useFormatDate } from "@/lib/format-locale";
import { cn } from "@/lib/utils";
import type {
  InstitutionalCertificateRequest,
  InstitutionalCertificateRequestCounts,
} from "@/lib/api/institutional-certificate-requests";

const TAB_COUNT_KEY: Record<InstitutionalListTab, (counts: InstitutionalCertificateRequestCounts) => number> = {
  pending: (counts) => counts.PENDING_REVIEW,
  approved: (counts) => counts.APPROVED,
  rejected: (counts) => counts.REJECTED,
  all: (counts) => counts.PENDING_REVIEW + counts.APPROVED + counts.REJECTED,
};

const SEARCH_DEBOUNCE_MS = 300;

export interface InstitutionalListFilters {
  q: string;
  classId: number | null;
  fieldId: number | null;
}

export interface InstitutionalCertificateRequestListPageProps {
  requests: InstitutionalCertificateRequest[];
  /** Matches of the current tab and filters. */
  total: number;
  page: number;
  limit: number;
  counts: InstitutionalCertificateRequestCounts;
  /** Active tab, decided by the server from `?tab=`. */
  tab: InstitutionalListTab;
  filters: InstitutionalListFilters;
  classOptions: { id: number; name: string }[];
  fieldOptions: { id: number; name: string }[];
  detailBasePath?: string;
}

/**
 * Queue "Validación GM": one tab per state with its count, a toolbar (search,
 * class, Field, order, total) and one row per request. Opening a row goes to
 * the page of the request. Filters live in the URL; the server filters.
 */
export function InstitutionalCertificateRequestListPage({
  requests,
  total,
  page,
  limit,
  counts,
  tab,
  filters,
  classOptions,
  fieldOptions,
  detailBasePath = "/dashboard/institutional-certificate-requests",
}: InstitutionalCertificateRequestListPageProps) {
  const t = useTranslations("institutional_certificate_requests.page");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const formatDate = useFormatDate();
  const searchId = useId();
  const classId = useId();
  const fieldId = useId();

  const rawSort = searchParams?.get("sort");
  const sort: QueueSort = isQueueSort(rawSort) && rawSort !== "due" ? rawSort : "old";
  const [query, setQuery] = useState(filters.q);
  const lastApplied = useRef(filters.q);

  function hrefWith(changes: Record<string, string | null>, resetPage = true): string {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    if (resetPage) params.delete("page");
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  function update(changes: Record<string, string | null>) {
    router.replace(hrefWith(changes), { scroll: false });
  }

  // The search box writes to the URL after a pause; the server then filters.
  useEffect(() => {
    const next = query.trim();
    if (next === lastApplied.current) return;
    const timer = setTimeout(() => {
      lastApplied.current = next;
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      if (next) params.set("q", next);
      else params.delete("q");
      params.delete("page");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, pathname, router, searchParams]);

  const isFiltered = filters.q.trim() !== "" || filters.classId !== null || filters.fieldId !== null;
  const nothingAtAll = !isFiltered && TAB_COUNT_KEY.all(counts) === 0;
  const showState = tab === "all";
  const resolvedTab = tab === "approved" || tab === "rejected";
  const totalPages = Math.max(1, Math.ceil(total / limit));

  function clearFilters() {
    setQuery("");
    lastApplied.current = "";
    update({ q: null, class: null, field: null });
  }

  function open(requestId: string) {
    router.push(`${detailBasePath}/${requestId}`);
  }

  function onRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, requestId: string) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open(requestId);
    }
  }

  const ageText = (request: InstitutionalCertificateRequest) => {
    if (request.age_at_year_start === null || request.age_at_year_start === undefined) return "—";
    return request.minimum_age === null || request.minimum_age === undefined
      ? String(request.age_at_year_start)
      : t("ageWithMin", { age: request.age_at_year_start, min: request.minimum_age });
  };

  const attemptText = (request: InstitutionalCertificateRequest) =>
    request.attempt > 1 ? t("attemptN", { count: request.attempt }) : t("attemptFirst");

  const whenCell = (request: InstitutionalCertificateRequest) =>
    request.status === "PENDING_REVIEW" || !request.reviewed_at ? (
      <QueueAge timing={timingOf(request)} className={cn(isOldRequest(request) && "text-warning")} />
    ) : (
      <span className="text-muted-foreground">{formatDate(request.reviewed_at)}</span>
    );

  const emptyKey = tab === "pending" ? "pending" : "other";

  return (
    <div className="flex flex-col gap-4">
      <UrlTabs
        ariaLabel={t("tabsLabel")}
        defaultValue="pending"
        value={tab}
        tabs={INSTITUTIONAL_LIST_TABS.map((value) => ({
          value,
          label: t(`tabs.${value}`),
          count: TAB_COUNT_KEY[value](counts),
          href: hrefWith({ tab: value === "pending" ? null : value }),
        }))}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full flex-col gap-1.5 sm:w-72">
          <Label htmlFor={searchId} className="text-muted-foreground text-xs">
            {t("searchLabel")}
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              className="pl-8"
            />
          </div>
        </div>
        <div className="flex w-full flex-col gap-1.5 sm:w-48">
          <Label htmlFor={classId} className="text-muted-foreground text-xs">
            {t("classLabel")}
          </Label>
          <NativeSelect
            id={classId}
            className="w-full"
            value={filters.classId === null ? "" : String(filters.classId)}
            onChange={(event) => update({ class: event.target.value || null })}
          >
            <option value="">{t("classAll")}</option>
            {classOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex w-full flex-col gap-1.5 sm:w-52">
          <Label htmlFor={fieldId} className="text-muted-foreground text-xs">
            {t("fieldLabel")}
          </Label>
          <NativeSelect
            id={fieldId}
            className="w-full"
            value={filters.fieldId === null ? "" : String(filters.fieldId)}
            onChange={(event) => update({ field: event.target.value || null })}
          >
            <option value="">{t("fieldAll")}</option>
            {fieldOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <QueueSortSelect
          value={sort}
          onChange={(next) => update({ sort: next === "old" ? null : next })}
          withDeadline={false}
        />
        {requests.length > 0 ? (
          <p className="pb-2 text-muted-foreground text-sm tabular-nums">{t("total", { count: total })}</p>
        ) : null}
      </div>

      {requests.length === 0 ? (
        isFiltered ? (
          <EmptyState
            icon={Search}
            variant="no-results"
            title={t("noResults.title")}
            description={t("noResults.description")}
          >
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              {t("noResults.clear")}
            </Button>
          </EmptyState>
        ) : nothingAtAll ? (
          <EmptyState icon={GraduationCap} title={t("empty.all.title")} description={t("empty.all.description")} />
        ) : (
          <EmptyState
            icon={tab === "pending" ? CheckCircle2 : GraduationCap}
            title={t(`empty.${emptyKey}.title`)}
            description={t(`empty.${emptyKey}.description`)}
          />
        )
      ) : (
        <>
          <DataTableShell className="max-md:hidden">
            <Table aria-label={t("tableLabel")}>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <span className="sr-only">{t("columns.badge")}</span>
                  </TableHead>
                  <TableHead>{t("columns.person")}</TableHead>
                  <TableHead>{t("columns.class")}</TableHead>
                  <TableHead>{t("columns.certificateDate")}</TableHead>
                  <TableHead>{t("columns.age")}</TableHead>
                  <TableHead>{t("columns.attempt")}</TableHead>
                  {showState ? <TableHead>{t("columns.state")}</TableHead> : null}
                  <TableHead className="text-right">
                    {resolvedTab ? t("columns.decided") : t("columns.sent")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => {
                  const name = applicantNameOf(request);
                  return (
                    <TableRow
                      key={request.request_id}
                      tabIndex={0}
                      aria-label={t("rowAria", { name, class: request.class_name })}
                      className="cursor-pointer focus-visible:bg-muted/50 focus-visible:outline-none"
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest("a, button")) return;
                        open(request.request_id);
                      }}
                      onKeyDown={(event) => onRowKeyDown(event, request.request_id)}
                    >
                      <TableCell>
                        <InstitutionalRequestInsignia
                          assetCode={request.asset_code}
                          label={request.class_name}
                          size={28}
                        />
                      </TableCell>
                      <TableCell className="min-w-44 whitespace-normal">
                        <Link
                          href={`${detailBasePath}/${request.request_id}`}
                          prefetch={false}
                          className="font-medium hover:underline"
                        >
                          {name}
                        </Link>
                        <div className="text-muted-foreground text-xs">{placeOf(request) || "—"}</div>
                      </TableCell>
                      <TableCell>{request.class_name}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {request.completed_at ? formatDate(request.completed_at) : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{ageText(request)}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{attemptText(request)}</TableCell>
                      {showState ? (
                        <TableCell>
                          <InstitutionalRequestStatusBadge status={request.status} />
                        </TableCell>
                      ) : null}
                      <TableCell className="whitespace-nowrap text-right text-sm">{whenCell(request)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTableShell>

          <ul aria-label={t("tableLabel")} className="overflow-hidden rounded-xl bg-card shadow-card md:hidden">
            {requests.map((request) => {
              const name = applicantNameOf(request);
              const year = yearOf(request.year?.start_date);
              return (
                <li key={request.request_id} className="border-b last:border-b-0">
                  <Link
                    href={`${detailBasePath}/${request.request_id}`}
                    prefetch={false}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3 pr-3 pl-4"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-sm">
                      <InstitutionalRequestInsignia
                        assetCode={request.asset_code}
                        label={request.class_name}
                        size={20}
                      />
                      <span className="truncate">{name}</span>
                    </span>
                    <span className="text-right text-sm">{request.class_name}</span>
                    <span className="min-w-0 text-[13px] text-muted-foreground tabular-nums">
                      {[
                        request.club?.name,
                        request.age_at_year_start !== null && year !== null
                          ? t("mobileAge", { age: request.age_at_year_start, year })
                          : null,
                        request.attempt > 1 ? attemptText(request) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="text-right text-[13px]">{whenCell(request)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {total > limit ? (
            <DataTablePagination page={page} totalPages={totalPages} total={total} limit={limit} limitOptions={[limit]} />
          ) : null}
        </>
      )}

      <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{t("note")}</span>
      </p>
    </div>
  );
}
