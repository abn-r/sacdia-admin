"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { UrlTabs } from "@/components/shared/url-tabs";
import { QueueAge } from "@/components/review-queues/queue-age";
import { CertificateItemArt } from "@/components/certificate-bulk-imports/certificate-item-art";
import { CertificateSectionLogo } from "@/components/certificate-bulk-imports/certificate-section-logo";
import { contentCounts, LATE_AFTER_DAYS } from "@/components/certificate-bulk-imports/certificate-batch-model";
import { useCertificateDates } from "@/components/certificate-bulk-imports/certificate-dates";
import { formatUserName } from "@/components/certificate-bulk-imports/helpers";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import {
  CERTIFICATE_BULK_IMPORT_TABS,
  type CertificateBulkImportListMeta,
  type CertificateBulkImportSummary,
  type CertificateBulkImportTab,
} from "@/lib/api/certificate-bulk-imports";
import { queueTiming } from "@/lib/review-queues/timing";

const MAX_ARTS = 5;
const PANEL_ID = "certificate-imports-panel";

export type CertificateClubTypeOption = { value: number; label: string };

interface CertificateBatchQueueProps {
  items: CertificateBulkImportSummary[];
  /** `null` when the list failed to load. */
  meta: CertificateBulkImportListMeta | null;
  tab: CertificateBulkImportTab;
  /** Club types of the catalog; when empty the options come from the rows. */
  clubTypes?: CertificateClubTypeOption[];
  loadError?: ErrorStateFromError;
  detailBasePath?: string;
}

/**
 * The queue of certificate uploads: finding, tabs with counts, search and
 * filters in the URL, a dense table (a two-line list under 640 px) and
 * pagination. Each upload is in one tab only.
 */
export function CertificateBatchQueue({
  items,
  meta,
  tab,
  clubTypes = [],
  loadError,
  detailBasePath = "/dashboard/certificate-bulk-imports",
}: CertificateBatchQueueProps) {
  const t = useTranslations("certificate_bulk_imports");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const [pending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestParamsRef = useRef(searchParamsString);

  const currentSearch = searchParams.get("q") ?? "";
  const currentField = searchParams.get("local_field_id") ?? "all";
  const currentType = searchParams.get("club_type_id") ?? "all";
  const [searchInput, setSearchInput] = useState(currentSearch);
  const hasFilters = Boolean(currentSearch || currentField !== "all" || currentType !== "all");

  useEffect(() => {
    latestParamsRef.current = searchParamsString;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, [searchParamsString]);
  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );
  useEffect(() => {
    setSearchInput(currentSearch);
  }, [currentSearch]);

  /** Writes filters to the URL; any change puts the viewer back on page 1. */
  const buildHref = useCallback(
    (base: string, changes: Record<string, string | null>) => {
      const params = new URLSearchParams(base);
      for (const [key, value] of Object.entries(changes)) {
        const normalized = value?.trim();
        if (!normalized || normalized === "all") params.delete(key);
        else params.set(key, normalized);
      }
      params.delete("page");
      const qs = params.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname],
  );
  const navigate = useCallback(
    (changes: Record<string, string | null>, mode: "push" | "replace" = "push") => {
      const url = buildHref(latestParamsRef.current, changes);
      startTransition(() => {
        if (mode === "replace") router.replace(url, { scroll: false });
        else router.push(url, { scroll: false });
      });
    },
    [buildHref, router],
  );
  const onSearchChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => navigate({ q: value }, "replace"), 400);
  };

  const typeOptions = useMemo<CertificateClubTypeOption[]>(() => {
    if (clubTypes.length > 0) return clubTypes;
    const seen = new Map<number, string>();
    for (const row of items) {
      const type = row.member_club?.club_type;
      if (type) seen.set(type.club_type_id, type.name);
    }
    return [...seen].map(([value, label]) => ({ value, label }));
  }, [clubTypes, items]);

  const counts = meta?.counts;
  const showTabs = Boolean(meta);
  const tabsLabel = t(`tabs.${tab}`);
  const finding = useFinding(meta, loadError);

  const body = (() => {
    if (loadError) {
      return (
        <ErrorState
          kind={loadError.kind}
          {...(loadError.detail ? { detail: loadError.detail } : {})}
          icon={FileText}
          {...(loadError.kind === "error"
            ? { title: t("loadError.title"), description: t("loadError.description") }
            : {})}
          retry
        />
      );
    }
    if (items.length === 0) {
      const total = counts ? counts.decide + counts.member + counts.done : 0;
      if (hasFilters) {
        return (
          <EmptyState
            variant="no-results"
            icon={Search}
            title={t("emptyFiltered.title", { tab: tabsLabel })}
            description={t("emptyFiltered.text")}
          >
            <Button type="button" variant="outline" onClick={() => navigate({ q: null, local_field_id: null, club_type_id: null }, "replace")}>
              {t("emptyFiltered.clear")}
            </Button>
          </EmptyState>
        );
      }
      if (total === 0) {
        return <EmptyState icon={FileText} title={t("emptyAll.title")} description={t("emptyAll.text")} />;
      }
      return <EmptyState icon={FileText} title={t(`empty.${tab}.title`)} description={t(`empty.${tab}.text`)} />;
    }
    return <QueueTable items={items} tab={tab} showField={Boolean(meta?.scope.global)} detailBasePath={detailBasePath} />;
  })();

  const limit = Math.max(1, meta?.limit ?? 20);
  const total = meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title={t("page.title")} description={finding} />

      <div className="space-y-4">
        {showTabs && counts ? (
          <UrlTabs
            ariaLabel={t("tabsLabel")}
            defaultValue="decide"
            value={tab}
            tabs={CERTIFICATE_BULK_IMPORT_TABS.map((value) => ({
              value,
              label: t(`tabs.${value}`),
              count: counts[value],
              href: buildHref(searchParamsString, { tab: value === "decide" ? null : value }),
            }))}
          />
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-[300px] max-sm:w-full">
            <Label htmlFor="certificate-imports-search" className="sr-only">
              {t("filters.searchLabel")}
            </Label>
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="certificate-imports-search"
              type="search"
              autoComplete="off"
              placeholder={t("filters.search")}
              value={searchInput}
              onChange={(event) => onSearchChange(event.target.value)}
              className="bg-background pl-9"
            />
          </div>
          {meta?.scope.global && (meta.fields?.length ?? 0) > 0 ? (
            <FilterSelect
              id="certificate-imports-field"
              label={t("filters.field")}
              allLabel={t("filters.fieldAll")}
              value={currentField}
              options={(meta.fields ?? []).map((field) => ({ value: field.local_field_id, label: field.name }))}
              onChange={(value) => navigate({ local_field_id: value })}
            />
          ) : null}
          {typeOptions.length > 0 ? (
            <FilterSelect
              id="certificate-imports-type"
              label={t("filters.clubType")}
              allLabel={t("filters.clubTypeAll")}
              value={currentType}
              options={typeOptions}
              onChange={(value) => navigate({ club_type_id: value })}
            />
          ) : null}
        </div>

        <section
          id={PANEL_ID}
          role="tabpanel"
          aria-busy={pending}
          aria-label={tabsLabel}
          className="space-y-3"
        >
          {!loadError && items.length > 0 ? (
            <p className="text-muted-foreground text-sm">{t(`hints.${tab}`)}</p>
          ) : null}
          <DataTableShell className={pending ? "opacity-70 transition-opacity" : "transition-opacity"}>
            {items.length === 0 || loadError ? <div className="p-4">{body}</div> : body}
          </DataTableShell>
          {!loadError && items.length > 0 ? (
            <DataTablePagination
              page={Math.max(1, meta?.page ?? 1)}
              totalPages={Math.max(1, Math.ceil(total / limit))}
              total={total}
              limit={limit}
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}

function FilterSelect({
  id,
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: string;
  options: CertificateClubTypeOption[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-[220px] max-sm:w-full [&_[data-slot=select-trigger]]:w-full">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="bg-background">
          <SelectValue placeholder={allLabel} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allLabel}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** One sentence under the title: what the members uploaded and what waits for a decision. */
function useFinding(meta: CertificateBulkImportListMeta | null, loadError?: ErrorStateFromError): ReactNode {
  const t = useTranslations("certificate_bulk_imports");
  if (!meta || loadError) return t("page.description");
  const counts = meta.counts;
  if (counts.decide + counts.member + counts.done === 0) return t("page.description");
  const scope = meta.scope.global
    ? t("finding.scopeAll")
    : meta.scope.local_field?.name
      ? t("finding.scopeField", { field: meta.scope.local_field.name })
      : t("page.description");
  const oldest = queueTiming({ sentAt: meta.oldest_submitted_at });
  const oldestDays = oldest.kind === "age" ? oldest.days : null;
  const bold = (chunks: ReactNode) => <b className="font-medium text-foreground">{chunks}</b>;
  return (
    <>
      {scope}{" "}
      {meta.open_items > 0
        ? t.rich("finding.open", {
            count: meta.open_items,
            hasOldest: oldestDays === null ? "no" : "yes",
            age: oldestDays === null ? "" : t("finding.age", { days: oldestDays }),
            b: bold,
          })
        : t("finding.none")}
    </>
  );
}

function QueueTable({
  items,
  tab,
  showField,
  detailBasePath,
}: {
  items: CertificateBulkImportSummary[];
  tab: CertificateBulkImportTab;
  showField: boolean;
  detailBasePath: string;
}) {
  const t = useTranslations("certificate_bulk_imports");
  const router = useRouter();
  const locale = useLocale();
  const dates = useCertificateDates();
  const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;
  const list = (parts: string[]) => new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(parts);

  const content = (row: CertificateBulkImportSummary) => {
    const { honors, classes } = contentCounts(row.items);
    return list([honors ? t("row.honors", { count: honors }) : "", classes ? t("row.classes", { count: classes }) : ""].filter(Boolean));
  };

  const progress = (row: CertificateBulkImportSummary) => {
    const c = row.item_counts;
    if (tab === "decide") {
      return (
        <span className="flex flex-col">
          <span className="tabular-nums max-sm:hidden">{t.rich("row.openOf", { open: c.open, total: c.total, b: bold })}</span>
          <span className="sm:hidden">{t("row.mobileDecide", { open: c.open, total: c.total })}</span>
          {c.resubmitted > 0 && <small className="text-muted-foreground text-xs max-sm:hidden">{t("row.resubmitted", { count: c.resubmitted })}</small>}
        </span>
      );
    }
    if (tab === "member") {
      return (
        <span className="flex flex-col">
          <span className="tabular-nums max-sm:hidden">{t.rich("row.rejectedOf", { rejected: c.rejected, total: c.total, b: bold })}</span>
          <span className="sm:hidden">{t("row.mobileMember", { count: c.rejected })}</span>
          <small className="text-muted-foreground text-xs max-sm:hidden">
            {c.approved > 0 ? t("row.approved", { count: c.approved }) : t("row.noneApproved")}
          </small>
        </span>
      );
    }
    return <span className="tabular-nums">{t("row.approved", { count: c.approved })}</span>;
  };

  const when = (row: CertificateBulkImportSummary) =>
    tab === "decide" ? (
      <QueueAge timing={queueTiming({ sentAt: row.submitted_at }, { slaDays: LATE_AFTER_DAYS })} />
    ) : (
      <span className="text-muted-foreground tabular-nums">{dates.moment(row.reviewed_at ?? row.submitted_at)}</span>
    );

  return (
    <Table>
      <caption className="sr-only">{t(`tabs.${tab}`)}</caption>
      <TableHeader className="max-sm:hidden">
        <TableRow>
          <TableHead className="w-12 pl-5">
            <span className="sr-only">{t("cols.type")}</span>
          </TableHead>
          <TableHead>{t("cols.memberName")}</TableHead>
          <TableHead>{t("cols.certificates")}</TableHead>
          <TableHead>{t(`cols.${tab}.progress`)}</TableHead>
          <TableHead>{t(`cols.${tab}.when`)}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((row) => {
          const name = formatUserName(row.user, t("detail.unnamed"));
          const club = row.member_club?.club_name ?? t("row.noClub");
          const href = `${detailBasePath}/${row.batch_id}`;
          const shown = row.items.slice(0, MAX_ARTS);
          const extra = row.items.length - shown.length;
          return (
            <TableRow
              key={row.batch_id}
              data-testid={`batch-row-${row.batch_id}`}
              className="cursor-pointer hover:bg-muted/30 max-sm:flex max-sm:flex-wrap max-sm:items-start max-sm:gap-x-3 max-sm:gap-y-2 max-sm:px-4 max-sm:py-3"
              onClick={() => router.push(href)}
            >
              <TableCell className="w-12 pl-5 max-sm:order-1 max-sm:w-auto max-sm:p-0">
                <CertificateSectionLogo clubTypeName={row.member_club?.club_type?.name} size={28} />
              </TableCell>
              <TableCell className="max-sm:order-2 max-sm:min-w-0 max-sm:flex-1 max-sm:p-0 max-sm:whitespace-normal">
                <Link
                  href={href}
                  aria-label={t("row.label", { name, club, content: content(row) })}
                  onClick={(event) => event.stopPropagation()}
                  className="block min-h-9 max-w-full rounded-sm font-medium break-words outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:min-h-0"
                >
                  {name}
                </Link>
                <span className="block text-[13px] text-muted-foreground break-words">
                  {club}
                  {showField && row.local_field?.name ? ` · ${row.local_field.name}` : ""}
                </span>
              </TableCell>
              <TableCell className="max-sm:order-4 max-sm:min-w-0 max-sm:basis-[calc(100%-5.5rem)] max-sm:p-0">
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {shown.map((item) => (
                      <CertificateItemArt key={item.item_id} item={item} size={22} />
                    ))}
                    {extra > 0 && <span className="text-muted-foreground text-xs tabular-nums">+{extra}</span>}
                  </span>
                  <small className="text-muted-foreground text-xs">{content(row)}</small>
                </span>
              </TableCell>
              <TableCell className="max-sm:order-3 max-sm:shrink-0 max-sm:p-0 max-sm:text-right">{progress(row)}</TableCell>
              <TableCell className="whitespace-nowrap max-sm:order-5 max-sm:basis-[4.5rem] max-sm:p-0 max-sm:text-right max-sm:text-xs">{when(row)}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
