"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Clock, FolderSearch, Info, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AnnualFolderSetupNotice } from "@/components/annual-folders/annual-folder-setup-notice";
import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorStateTableRow } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { UrlTabs, useUrlTab } from "@/components/shared/url-tabs";
import { getEvaluationQueue } from "@/lib/api/annual-folders";
import type {
  AnnualFolderEvaluationQueueItem,
  FolderTemplate,
} from "@/lib/api/annual-folders";
import type { AnnualRankingConfig } from "@/lib/api/annual-rankings";
import type { ClubType, EcclesiasticalYear } from "@/lib/api/catalogs";
import type { LocalField, Union } from "@/lib/api/geography";
import { errorStateFromError } from "@/lib/api/error-state";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import {
  CLUBS_EVIDENCE_FOLDERS_TEMPLATES,
  clubsEvidenceFolderPath,
} from "@/lib/clubs/evidence-folders-paths";
import {
  ALL_FILTER,
  EMPTY_QUEUE_FILTERS,
  QUEUE_PAGE_SIZES,
  QUEUE_TABS,
  buildQueueParams,
  daysSince,
  daysUntil,
  defaultQueueTab,
  folderPathWithFocus,
  hasActiveQueueFilters,
  isLateInQueue,
  parseQueueTab,
  pointsGap,
  queueHeaderFacts,
  queueTotalPages,
  waitingSince,
  type QueueFilters,
  type QueueTab,
} from "@/lib/evidence-folders/queue";
import { useFormatDate, useFormatNumber } from "@/lib/format-locale";
import { findAnnualFolderSetupGap } from "@/lib/prerequisites/annual-folder-gaps";

const HEAD = "h-9 px-3 text-xs font-medium text-muted-foreground";
const SEARCH_DEBOUNCE_MS = 300;
/** Clicks on these inside a row act on themselves, not on the row. */
const ROW_IGNORE = "button, a, input, label, [role='checkbox']";

interface EvidenceFolderQueueProps {
  clubTypes: ClubType[];
  ecclesiasticalYears: EcclesiasticalYear[];
  unions: Union[];
  localFields: LocalField[];
  templates: FolderTemplate[];
  rankingConfigs: AnnualRankingConfig[];
  /** `folders.confirm_union` of the viewer: the union opens on «En unión». */
  canConfirmUnion?: boolean;
  /** The viewer only consults (division): the page says so, there is nothing to act on. */
  readOnly?: boolean;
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
    <div className="flex w-full flex-col gap-1.5 sm:w-[200px]">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value={ALL_FILTER}>{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

export function EvidenceFolderQueue({
  clubTypes,
  ecclesiasticalYears,
  unions,
  localFields,
  templates,
  rankingConfigs,
  canConfirmUnion = false,
  readOnly = false,
}: EvidenceFolderQueueProps) {
  const t = useTranslations("evaluation.evidence.queue");
  const tTitle = useTranslations("annual_folders.pageFolders");
  const tFolders = useTranslations("annual_folders");
  const router = useRouter();
  const formatDate = useFormatDate();
  const formatNumber = useFormatNumber();
  const { canViewScreen } = useScreenAccess();
  const defaultTab = defaultQueueTab(canConfirmUnion);
  const active = parseQueueTab(useUrlTab("tab", defaultTab), defaultTab);

  const [filters, setFilters] = useState<QueueFilters>(EMPTY_QUEUE_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [paging, setPaging] = useState({ page: 1, limit: 20, key: "" });

  useEffect(() => {
    const handle = setTimeout(
      () => setFilters((current) => ({ ...current, search: searchInput })),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(handle);
  }, [searchInput]);

  const resetKey = `${active}|${JSON.stringify(filters)}`;
  const page = paging.key === resetKey ? paging.page : 1;
  const limit = paging.limit;

  // ONE request per tab: the answer carries the rows of the tab and the
  // counts of every tab (with the same filters), so the tabs never wait on
  // four extra calls.
  const query = useQuery({
    queryKey: ["evidence-folders", "queue", active, filters, page, limit],
    queryFn: () => getEvaluationQueue(buildQueueParams(active, filters, page, limit)),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const rows: AnnualFolderEvaluationQueueItem[] = query.data?.data ?? [];
  const total = query.data?.total ?? 0;
  const counts = query.data?.counts;
  const failure =
    query.isError && query.data === undefined ? errorStateFromError(query.error) : null;
  const stale = query.isError && query.data !== undefined;
  const loading = query.isPending;
  const filtered = hasActiveQueueFilters(filters);
  const everything = counts ? QUEUE_TABS.reduce((sum, tab) => sum + (counts[tab] ?? 0), 0) : 0;

  const folderSetupGap = findAnnualFolderSetupGap({
    ecclesiasticalYears,
    clubTypes,
    templates,
    rankingConfigs,
  });

  const tabs = QUEUE_TABS.map((tab) => ({
    value: tab,
    label: t(`tabs.${tab}`),
    ...(counts ? { count: counts[tab] } : {}),
  }));

  const localFieldOptions = useMemo(
    () =>
      localFields
        .filter(
          (field) =>
            filters.unionId === ALL_FILTER ||
            String(field.union_id) === filters.unionId,
        )
        .map((field) => ({
          value: String(field.local_field_id),
          label: field.name,
        })),
    [localFields, filters.unionId],
  );

  function updateFilter(patch: Partial<QueueFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
  }

  function clearFilters() {
    setSearchInput("");
    setFilters(EMPTY_QUEUE_FILTERS);
  }

  const shortDate = (iso: string) => formatDate(iso, { day: "numeric", month: "short" });
  const hintKey = active === "en_union" && canConfirmUnion ? "en_union_union" : active;
  const pathOf = (item: AnnualFolderEvaluationQueueItem) =>
    folderPathWithFocus(clubsEvidenceFolderPath(item.annual_folder_id), active);
  const where = (item: AnnualFolderEvaluationQueueItem) =>
    `${item.club_name} · ${item.club_section_name}`;

  function agoLabel(days: number): string {
    return days <= 0 ? t("cell.today") : days === 1 ? t("cell.yesterday") : t("cell.daysAgo", { count: days });
  }

  function sectionsCell(item: AnnualFolderEvaluationQueueItem) {
    let sub: string | null = null;
    if (item.situation === "por_evaluar") {
      sub = t("cell.toEvaluate", { count: item.submitted_sections_count });
    } else if (item.situation === "en_union") {
      sub = t("cell.inUnion", { count: item.preapproved_sections_count });
    } else if (item.situation === "con_el_club") {
      const missing = item.missing_required_sections_count;
      const nothingSent =
        item.decided_sections_count === 0 &&
        item.submitted_sections_count === 0 &&
        item.preapproved_sections_count === 0;
      sub = nothingSent
        ? t("cell.nothingSent")
        : [
            missing > 0 ? t("cell.missing", { count: missing }) : null,
            item.rejected_sections_count > 0
              ? t("cell.rejected", { count: item.rejected_sections_count })
              : null,
          ]
            .filter(Boolean)
            .join(" · ");
    }
    return (
      <span className="flex min-w-0 flex-col leading-snug tabular-nums">
        <span>
          {t.rich("cell.evaluated", {
            done: item.validated_sections_count,
            total: item.total_sections,
            b: (chunks) => <b className="font-semibold">{chunks}</b>,
          })}
        </span>
        {sub ? <small className="text-xs text-muted-foreground">{sub}</small> : null}
      </span>
    );
  }

  function pointsCell(item: AnnualFolderEvaluationQueueItem) {
    const gap = pointsGap(item);
    return (
      <span className="flex flex-col items-end leading-snug tabular-nums">
        <span>
          {t.rich("cell.points", {
            earned: formatNumber(item.total_earned_points, { maximumFractionDigits: 2 }),
            max: formatNumber(item.total_max_points, { maximumFractionDigits: 2 }),
            b: (chunks) => <b className="font-semibold">{chunks}</b>,
          })}
        </span>
        {gap > 0 ? (
          <small className="text-xs text-warning">
            {item.situation === "cerrada"
              ? t("cell.missedMinimum")
              : t("cell.pointsGap", { gap: formatNumber(gap, { maximumFractionDigits: 2 }) })}
          </small>
        ) : null}
      </span>
    );
  }

  function sentCell(item: AnnualFolderEvaluationQueueItem) {
    const days = daysSince(waitingSince(item));
    if (days === null) return <span className="text-muted-foreground">{t("cell.noSends")}</span>;
    if (isLateInQueue(item)) {
      return (
        <span
          data-late="true"
          className="inline-flex items-center gap-1 whitespace-nowrap font-medium tabular-nums text-warning"
        >
          <Clock className="size-3.5 shrink-0" aria-hidden="true" />
          {agoLabel(days)}
        </span>
      );
    }
    return <span className="whitespace-nowrap tabular-nums">{agoLabel(days)}</span>;
  }

  function deadlineCell(item: AnnualFolderEvaluationQueueItem) {
    if (item.situation === "cerrada") {
      return (
        <span className="flex flex-col leading-snug tabular-nums">
          <span>{t("cell.closed")}</span>
          <small className="text-xs text-muted-foreground">
            {item.closed_at ? shortDate(item.closed_at) : t("cell.noDate")}
          </small>
        </span>
      );
    }
    if (!item.closing_date) return <span className="text-muted-foreground">{t("cell.noDate")}</span>;
    const left = daysUntil(item.closing_date);
    const sub =
      left === null
        ? null
        : left > 0
          ? t("cell.deadlineLeft", { count: left })
          : left === 0
            ? t("cell.deadlineToday")
            : t("cell.deadlinePast");
    return (
      <span className="flex flex-col leading-snug tabular-nums">
        <span>{shortDate(item.closing_date)}</span>
        {sub ? <small className="text-xs text-muted-foreground">{sub}</small> : null}
      </span>
    );
  }

  function logo(item: AnnualFolderEvaluationQueueItem, size: number) {
    return (
      <ClubSectionsLogos
        sections={[{ club_type_name: item.club_type_name ?? item.club_section_name }]}
        size={size}
        fixedSlots={false}
      />
    );
  }

  const facts = queueHeaderFacts(rows);
  const finding = [
    facts.year ? t("findingYear", { year: facts.year }) : null,
    t("finding", { count: everything }),
    facts.closingDate ? t("findingDeadline", { date: shortDate(facts.closingDate) }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const header = (
    <TableRow>
      <TableHead className={`${HEAD} w-14 pr-0`}>
        <span className="sr-only">{t("columns.section")}</span>
      </TableHead>
      <TableHead className={HEAD}>{t("columns.folder")}</TableHead>
      <TableHead className={`${HEAD} w-44`}>{t("columns.sections")}</TableHead>
      <TableHead className={`${HEAD} w-44 text-right`}>{t("columns.points")}</TableHead>
      <TableHead className={`${HEAD} w-28`}>{t("columns.sent")}</TableHead>
      <TableHead className={`${HEAD} w-28`}>{t("columns.deadline")}</TableHead>
    </TableRow>
  );
  const colSpan = 6;

  return (
    <div className="space-y-4">
      <PageHeader
        title={tTitle("titleList")}
        {...(counts ? { description: finding } : {})}
        actions={
          canViewScreen("clubs-evidence-folders-templates") ? (
            <Button asChild variant="outline" size="sm">
              <Link href={CLUBS_EVIDENCE_FOLDERS_TEMPLATES}>{t("templates")}</Link>
            </Button>
          ) : undefined
        }
      />

      <AnnualFolderSetupNotice gap={folderSetupGap} />

      {stale ? (
        <StaleDataNotice at={query.dataUpdatedAt} onRetry={() => void query.refetch()} />
      ) : null}

      {failure && !counts ? null : (
        <UrlTabs
          tabs={tabs}
          defaultValue={defaultTab}
          ariaLabel={t("tabsLabel")}
          value={active}
        />
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor="evidence-queue-search" className="text-xs text-muted-foreground">
            {t("filters.search")}
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="evidence-queue-search"
              type="search"
              value={searchInput}
              maxLength={100}
              placeholder={t("filters.searchPlaceholder")}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <FilterSelect
          id="evidence-queue-club-type"
          label={t("filters.clubType")}
          value={filters.clubTypeId}
          onChange={(value) => updateFilter({ clubTypeId: value })}
          allLabel={t("filters.allClubTypes")}
          options={clubTypes.map((type) => ({
            value: String(type.club_type_id),
            label: type.name,
          }))}
        />
        {unions.length > 1 ? (
          <FilterSelect
            id="evidence-queue-union"
            label={t("filters.union")}
            value={filters.unionId}
            onChange={(value) => updateFilter({ unionId: value, localFieldId: ALL_FILTER })}
            allLabel={t("filters.allUnions")}
            options={unions.map((union) => ({
              value: String(union.union_id),
              label: union.name,
            }))}
          />
        ) : null}
        {localFields.length > 1 ? (
          <FilterSelect
            id="evidence-queue-local-field"
            label={t("filters.localField")}
            value={filters.localFieldId}
            onChange={(value) => updateFilter({ localFieldId: value })}
            allLabel={t("filters.allLocalFields")}
            options={localFieldOptions}
          />
        ) : null}
      </div>

      {!failure ? <p className="text-[13px] text-muted-foreground">{t(`hint.${hintKey}`)}</p> : null}

      {failure ? (
        <DataTableShell>
          <Table>
            <TableHeader>{header}</TableHeader>
            <TableBody>
              <ErrorStateTableRow
                colSpan={colSpan}
                kind={failure.kind}
                icon={FolderSearch}
                title={t("error.title")}
                description={t("error.description")}
                {...(failure.detail ? { detail: failure.detail } : {})}
                onRetry={() => void query.refetch()}
              />
            </TableBody>
          </Table>
        </DataTableShell>
      ) : !loading && total === 0 ? (
        filtered ? (
          <EmptyState
            icon={Search}
            variant="no-results"
            title={t("empty.noResultsTitle", { tab: t(`tabs.${active}`) })}
            description={t("empty.noResultsDescription")}
          >
            <Button variant="outline" size="sm" onClick={clearFilters}>
              {t("empty.clearFilters")}
            </Button>
          </EmptyState>
        ) : everything === 0 ? (
          <EmptyState
            icon={FolderSearch}
            title={t("empty.none.title")}
            description={folderSetupGap ? tFolders("setup.emptyHint") : t("empty.none.description")}
          />
        ) : (
          <EmptyState
            icon={FolderSearch}
            title={t(`empty.${active}.title`)}
            description={t(`empty.${active}.description`)}
          />
        )
      ) : (
        <TooltipProvider delayDuration={150}>
          <DataTableShell aria-busy={query.isFetching} className="hidden sm:block">
            <Table>
              <TableHeader>{header}</TableHeader>
              <TableBody>
                {loading
                  ? Array.from({ length: 6 }).map((_, index) => (
                      <TableRow key={`sk-${index}`} className="hover:bg-transparent">
                        <TableCell colSpan={colSpan} className="px-3">
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : null}
                {rows.map((item) => (
                  <TableRow
                    key={item.annual_folder_id}
                    className="cursor-pointer"
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest(ROW_IGNORE)) return;
                      router.push(pathOf(item));
                    }}
                  >
                    <TableCell className="py-2 pr-0 pl-3">{logo(item, 24)}</TableCell>
                    <TableCell className="px-3 py-2">
                      <Link
                        href={pathOf(item)}
                        aria-label={t("rowLabel", {
                          name: where(item),
                          field: item.local_field_name ?? "",
                          done: item.validated_sections_count,
                          total: item.total_sections,
                          earned: formatNumber(item.total_earned_points, { maximumFractionDigits: 2 }),
                          max: formatNumber(item.total_max_points, { maximumFractionDigits: 2 }),
                        })}
                        className="font-medium hover:underline"
                      >
                        {where(item)}
                      </Link>
                      {item.local_field_name ? (
                        <p className="text-xs text-muted-foreground">{item.local_field_name}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="px-3 py-2">{sectionsCell(item)}</TableCell>
                    <TableCell className="px-3 py-2 text-right">{pointsCell(item)}</TableCell>
                    <TableCell className="px-3 py-2 text-sm">{sentCell(item)}</TableCell>
                    <TableCell className="px-3 py-2 text-sm">{deadlineCell(item)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTableShell>

          <ul
            className="divide-y rounded-xl bg-card shadow-card sm:hidden"
            aria-label={t("columns.folder")}
            aria-busy={query.isFetching}
          >
            {loading
              ? Array.from({ length: 5 }).map((_, index) => (
                  <li key={`msk-${index}`} className="px-4 py-3">
                    <Skeleton className="h-10 w-full" />
                  </li>
                ))
              : null}
            {rows.map((item) => {
              const since = daysSince(waitingSince(item));
              const gap = pointsGap(item);
              return (
                <li key={item.annual_folder_id} className="px-4 py-3">
                  <Link href={pathOf(item)} className="flex items-start gap-3">
                    <span className="pt-0.5">{logo(item, 20)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium break-words">{where(item)}</span>
                      <span className="flex flex-wrap gap-x-2 text-[13px] text-muted-foreground tabular-nums">
                        {localFields.length > 1 && item.local_field_name ? (
                          <span>{item.local_field_name}</span>
                        ) : null}
                        <span>
                          {t("cell.evaluatedShort", {
                            done: item.validated_sections_count,
                            total: item.total_sections,
                          })}
                        </span>
                        {item.situation === "cerrada" ? (
                          <span>
                            {t("cell.closed")}
                            {item.closed_at ? ` ${shortDate(item.closed_at)}` : ""}
                          </span>
                        ) : since !== null ? (
                          <span data-late={isLateInQueue(item) ? "true" : undefined}>{agoLabel(since)}</span>
                        ) : null}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-sm tabular-nums">
                      {t.rich("cell.points", {
                        earned: formatNumber(item.total_earned_points, { maximumFractionDigits: 2 }),
                        max: formatNumber(item.total_max_points, { maximumFractionDigits: 2 }),
                        b: (chunks) => <b className="font-semibold">{chunks}</b>,
                      })}
                      {gap > 0 ? (
                        <small className="block text-xs text-warning">
                          {item.situation === "cerrada"
                            ? t("cell.missedMinimum")
                            : t("cell.pointsGap", { gap: formatNumber(gap, { maximumFractionDigits: 2 }) })}
                        </small>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <DataTablePagination
            page={page}
            totalPages={queueTotalPages(total, limit)}
            total={total}
            limit={limit}
            limitOptions={[...QUEUE_PAGE_SIZES]}
            onPageChange={(next) => setPaging({ page: next, limit, key: resetKey })}
            onPageSizeChange={(next) => setPaging({ page: 1, limit: next, key: resetKey })}
          />
        </TooltipProvider>
      )}

      {rows.length > 0 ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{readOnly ? `${t("note")} ${t("noteReadOnly")}` : t("note")}</span>
        </p>
      ) : null}
    </div>
  );
}

export type { QueueTab };
