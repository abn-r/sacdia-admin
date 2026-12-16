"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Building2, ListChecks, Search } from "lucide-react";

import { ClubSheet } from "@/components/clubs/list/club-sheet";
import { ClubsTable } from "@/components/clubs/list/clubs-table";
import { ListFilters } from "@/components/clubs/list/list-filters";
import { ListHeader, type ListPlace } from "@/components/clubs/list/list-header";
import { SignalTabs, type SignalTab } from "@/components/clubs/list/signal-tabs";
import { useReportMonthName, type ListYears } from "@/components/clubs/list/step-chip";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import { CLUB_SIGNAL_KEYS, type ClubSignalKey } from "@/lib/api/clubs";
import {
  getClubListId,
  type ClubListItem,
  type ClubsListMeta,
  type ClubsSignalsMeta,
} from "@/lib/clubs/fetch-list";
import type { ListActionAccess, ReadOnlyKind } from "@/lib/clubs/list-access";
import { groupClubs, hasSignals } from "@/lib/clubs/list-rows";

type NavigationMode = "push" | "replace";

interface ClubsListClientProps {
  items: ClubListItem[];
  meta: ClubsListMeta;
  /** `null` when the API answered without usable signals: the card shows an error. */
  signals: ClubsSignalsMeta | null;
  /** Tab in view, as the server asked the API for it. */
  signal?: ClubSignalKey;
  /** Name of the place the list is about (the field, or the union). */
  fieldName?: string | null;
  /** The list counts only active clubs (the default). */
  activeOnly?: boolean;
  /** The server ignored a `localFieldId` or `districtId` outside the scope: take them out of the URL. */
  staleFilters?: boolean;
  canEdit: boolean;
  create?: ListActionAccess;
  bulkImport?: ListActionAccess;
  readOnly?: ReadOnlyKind | null;
  /** The list failed to load: header and filters stay, only the card changes. */
  loadError?: ErrorStateFromError;
}

const PANEL_ID = "clubs-list-panel";

export function ClubsListClient({
  items,
  meta,
  signals,
  signal = "all",
  fieldName = null,
  activeOnly = true,
  staleFilters = false,
  canEdit,
  create = "hidden",
  bulkImport = "hidden",
  readOnly = null,
  loadError,
}: ClubsListClientProps) {
  const t = useTranslations("clubs.list");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const [pending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestParamsRef = useRef(searchParamsString);

  const currentSearch =
    searchParams.get("search") ?? searchParams.get("name") ?? searchParams.get("q") ?? "";
  const currentDistrict = searchParams.get("districtId") ?? "all";
  const currentField = searchParams.get("localFieldId") ?? "all";
  const [searchInput, setSearchInput] = useState(currentSearch);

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

  useEffect(() => {
    if (!staleFilters) return;
    const params = new URLSearchParams(searchParamsString);
    params.delete("localFieldId");
    params.delete("districtId");
    params.delete("page");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [staleFilters, searchParamsString, pathname, router]);

  /** Writes the filters to the URL; any change puts the viewer back on page 1. */
  const navigate = useCallback(
    (changes: Record<string, string | null>, mode: NavigationMode = "push") => {
      const params = new URLSearchParams(latestParamsRef.current);
      for (const [key, value] of Object.entries(changes)) {
        const normalized = value?.trim();
        if (!normalized || normalized === "all") params.delete(key);
        else params.set(key, normalized);
      }
      if ("search" in changes) {
        params.delete("name");
        params.delete("q");
      }
      params.delete("page");
      const qs = params.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      startTransition(() => {
        if (mode === "replace") router.replace(url, { scroll: false });
        else router.push(url, { scroll: false });
      });
    },
    [pathname, router],
  );

  const onSearchChange = useCallback(
    (value: string) => {
      setSearchInput(value);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => navigate({ search: value }, "replace"), 400);
    },
    [navigate],
  );

  const years: ListYears = {
    currentYear: signals?.currentYear?.label ?? null,
    nextYear: signals?.nextYear?.label ?? null,
    reportMonth: signals?.reportMonth ?? null,
  };
  const monthName = useReportMonthName(years.reportMonth) ?? "";

  const signalsFailed = Boolean(loadError) || !signals || !hasSignals(items);
  const hasFilters = Boolean(
    currentSearch || currentDistrict !== "all" || currentField !== "all",
  );

  // Tabs: «Sin director para {año}» only when the API knows the next year.
  const tabs: SignalTab[] = signals
    ? CLUB_SIGNAL_KEYS.filter(
        (key) =>
          (key !== "no_director_next_year" || signals.nextYear) &&
          (key !== "late_report" || signals.reportsVisible),
      ).map(
        (key) => ({
          value: key,
          label: t(`tabs.${key}`, { year: years.nextYear ?? "" }),
          count: signals.counts[key],
        }),
      )
    : [];
  const activeTab: ClubSignalKey = tabs.some((tab) => tab.value === signal) ? signal : "all";

  const noClubsAtAll =
    !signalsFailed && signals !== null && items.length === 0 && !hasFilters && signals.totals.clubs === 0;

  const groups = activeTab === "all" && !signalsFailed ? groupClubs(items) : null;
  const [readyOpen, setReadyOpen] = useState(false);

  // The sheet walks the rows in view, in the order the list shows them.
  const rowOrder = useMemo(() => {
    const visible = groups
      ? [...groups.needs, ...(readyOpen ? groups.ready : []), ...groups.inactive]
      : items;
    return visible.flatMap((club) => {
      const id = getClubListId(club);
      return id === null ? [] : [id];
    });
  }, [groups, items, readyOpen]);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedClub =
    selectedId === null ? null : (items.find((club) => getClubListId(club) === selectedId) ?? null);

  const place: ListPlace | null =
    !signalsFailed && signals
      ? {
          fieldName,
          clubs: signals.totals.clubs,
          clubsAreActive: activeOnly,
          sections: signals.totals.sections,
          members: signals.totals.members,
        }
      : null;

  const clearFilters = () => navigate({ search: null, districtId: null, localFieldId: null }, "replace");

  function renderEmpty() {
    if (noClubsAtAll) {
      const text = readOnly === "coordinator"
        ? t("noClubs.coordinator")
        : readOnly === "pastor"
          ? t("noClubs.pastor")
          : create === "locked" && fieldName
            ? t("noClubs.field", { field: fieldName })
            : t("noClubs.default");
      return (
        <EmptyState icon={Building2} title={t("noClubs.title")} description={text} />
      );
    }
    if (activeTab !== "all") {
      const base =
        activeTab === "late_report" && !monthName
          ? t("empty.late_report_nomonth")
          : t(`empty.${activeTab}`, { year: years.nextYear ?? "", month: monthName });
      return (
        <EmptyState
          variant="no-results"
          icon={ListChecks}
          title={base}
          description={hasFilters ? t("empty.filtered") : t("empty.nothingPending")}
        >
          <Button type="button" variant="outline" onClick={() => navigate({ signal: null }, "replace")}>
            {t("empty.seeAll")}
          </Button>
        </EmptyState>
      );
    }
    return (
      <EmptyState
        variant="no-results"
        icon={Search}
        title={t("empty.all")}
        description={t("empty.filtered")}
      >
        <Button type="button" variant="outline" onClick={clearFilters}>
          {t("empty.clear")}
        </Button>
      </EmptyState>
    );
  }

  function renderBody() {
    if (loadError && loadError.kind !== "error") {
      return (
        <ErrorState
          kind={loadError.kind}
          {...(loadError.detail ? { detail: loadError.detail } : {})}
          icon={Building2}
          retry
        />
      );
    }
    if (signalsFailed) {
      return (
        <ErrorState
          icon={Building2}
          title={t("error.title")}
          description={t("error.description")}
          {...(loadError?.detail ? { detail: loadError.detail } : {})}
          retry
        />
      );
    }
    if (items.length === 0) return <div className="p-4">{renderEmpty()}</div>;
    return (
      <ClubsTable
        clubs={items}
        groups={groups}
        signal={activeTab}
        years={years}
        canEdit={canEdit}
        readyOpen={readyOpen}
        onToggleReady={() => setReadyOpen((open) => !open)}
        onOpen={setSelectedId}
      />
    );
  }

  const cardCount =
    signals && !signalsFailed && !noClubsAtAll
      ? t(activeTab === "all" && activeOnly ? "card.countActive" : "card.count", {
          count: signals.counts[activeTab],
        })
      : null;

  const safePage = Math.max(1, meta.page || 1);
  const safeLimit = Math.max(1, meta.limit || 20);

  return (
    <div className="space-y-6">
      <ListHeader
        finding={signalsFailed ? null : (signals?.finding ?? null)}
        nextYear={years.nextYear}
        place={place}
        create={create}
        bulkImport={bulkImport}
        readOnly={readOnly}
      />

      <div className="space-y-4">
        {!signalsFailed && !noClubsAtAll ? (
          <SignalTabs
            tabs={tabs}
            active={activeTab}
            panelId={PANEL_ID}
            ariaLabel={t("tabsLabel")}
            onSelect={(value) => navigate({ signal: value === "all" ? null : value }, "replace")}
          />
        ) : null}

        {noClubsAtAll ? null : (
        <ListFilters
          search={searchInput}
          onSearchChange={onSearchChange}
          district={currentDistrict}
          districtOptions={signals?.districts ?? []}
          onDistrictChange={(value) => navigate({ districtId: value })}
          showField={(signals?.localFields.length ?? 0) >= 2}
          field={currentField}
          fieldOptions={signals?.localFields ?? []}
          onFieldChange={(value) => navigate({ localFieldId: value, districtId: null })}
        />
        )}

        <section
          id={PANEL_ID}
          role="tabpanel"
          aria-labelledby={`clubs-tab-${activeTab}`}
          aria-busy={pending}
          className="space-y-4"
        >
          <DataTableShell
            aria-labelledby="clubs-card-title"
            className={pending ? "opacity-70 transition-opacity" : "transition-opacity"}
          >
            <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
              <h2 id="clubs-card-title" className="font-semibold text-base tracking-tight">
                {t("card.title")}
              </h2>
              {cardCount ? (
                <span className="text-muted-foreground text-sm tabular-nums">{cardCount}</span>
              ) : null}
            </div>
            {renderBody()}
          </DataTableShell>

          {!signalsFailed && items.length > 0 ? (
            <DataTablePagination
              page={safePage}
              totalPages={Math.max(1, meta.totalPages || 1)}
              total={meta.total}
              limit={safeLimit}
            />
          ) : null}
        </section>
      </div>

      <ClubSheet
        club={selectedClub}
        order={rowOrder}
        years={years}
        canAct={readOnly === null}
        coordinatorView={readOnly === "coordinator"}
        onSelect={setSelectedId}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
