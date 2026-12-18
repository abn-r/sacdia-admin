"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Lock, ScrollText, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { UrlTabs, type UrlTabItem } from "@/components/shared/url-tabs";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getAdminAuditLog,
  getAdminAuditLogCounts,
  listAdminAuditLogActors,
  listAdminAuditLogs,
  type AdminAuditLogActors,
  type AdminAuditLogCounts,
  type AdminAuditLogDetail,
  type AdminAuditLogItem,
} from "@/lib/api/audit-logs";
import { auditPersonName, groupAuditByDay, maskAuditIdentifier } from "@/lib/audit/audit-event";
import {
  DEFAULT_AUDIT_TAB,
  applyAuditPivot,
  auditCountsQuery,
  auditDateRange,
  auditDayKey,
  auditFiltersToSearch,
  auditListQuery,
  auditRangeBounds,
  clearAuditNarrowing,
  hasAuditNarrowing,
  hasLegacyAuditParams,
  parseAuditFilters,
  type AuditFilters,
  type AuditPivot,
} from "@/lib/audit/audit-filters";
import { AuditEventSheet } from "./audit-event-sheet";
import { AuditEventSkeleton, AuditEventTable } from "./audit-event-table";
import { AuditFilterBar } from "./audit-filter-bar";
import { AUDIT_TIME_ZONE, useAuditText } from "./use-audit-text";

const PAGE_SIZE = 25;

export function AuditLogsViewer() {
  const t = useTranslations("audit.screen");
  const text = useAuditText();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const paramsString = searchParams?.toString() ?? "";
  const filters = useMemo(() => parseAuditFilters(new URLSearchParams(paramsString)), [paramsString]);
  const [today] = useState(() => auditDayKey(new Date(), AUDIT_TIME_ZONE));

  // ── URL <-> filters ────────────────────────────────────────────────────────

  const replaceFilters = useCallback(
    (next: AuditFilters) => {
      const qs = auditFiltersToSearch(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const update = useCallback(
    (patch: Partial<AuditFilters>, remove: ReadonlyArray<keyof AuditFilters> = []) => {
      const next: AuditFilters = { ...filters, ...patch };
      for (const key of remove) delete (next as Record<string, unknown>)[key];
      replaceFilters(next);
    },
    [filters, replaceFilters],
  );

  // Links from the first version (`action`, `result`) are rewritten once to the new contract.
  useEffect(() => {
    if (hasLegacyAuditParams(new URLSearchParams(paramsString))) replaceFilters(filters);
  }, [filters, paramsString, replaceFilters]);

  // ── Counts and actors ──────────────────────────────────────────────────────

  const countsQuery = useMemo(() => auditCountsQuery(filters, today), [filters, today]);
  const countsKey = JSON.stringify(countsQuery);
  const [counts, setCounts] = useState<AdminAuditLogCounts | null>(null);
  const [countsFailed, setCountsFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCounts(null);
    setCountsFailed(false);
    getAdminAuditLogCounts(countsQuery)
      .then((next) => !cancelled && setCounts(next))
      .catch(() => !cancelled && setCountsFailed(true));
    return () => {
      cancelled = true;
    };
    // countsKey stands for countsQuery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countsKey]);

  const actorsRange = useMemo(
    () => auditRangeBounds(auditDateRange({ period: filters.period, from: filters.from, to: filters.to }, today)),
    [filters.period, filters.from, filters.to, today],
  );
  const actorsKey = JSON.stringify(actorsRange);
  const [actors, setActors] = useState<AdminAuditLogActors | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAdminAuditLogActors(actorsRange)
      .then((next) => !cancelled && setActors(next))
      .catch(() => !cancelled && setActors(null));
    return () => {
      cancelled = true;
    };
    // actorsKey stands for actorsRange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actorsKey]);

  // ── List ───────────────────────────────────────────────────────────────────

  const listKey = JSON.stringify([countsQuery, filters.tab]);
  const [items, setItems] = useState<AdminAuditLogItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const requestId = useRef(0);

  const load = useCallback(
    async (cursor: string | null) => {
      const id = ++requestId.current;
      const append = cursor !== null;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const page = await listAdminAuditLogs(auditListQuery(filters, today, { limit: PAGE_SIZE, cursor }));
        if (id !== requestId.current) return;
        setItems((current) => (append ? [...current, ...page.items] : page.items));
        setNextCursor(page.next_cursor);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(err);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    // listKey stands for filters + today.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [listKey],
  );

  useEffect(() => {
    void load(null);
  }, [load]);

  // ── Selection, detail and navigation ───────────────────────────────────────

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminAuditLogDetail | null>(null);
  const [detailError, setDetailError] = useState(false);
  const [detailAttempt, setDetailAttempt] = useState(0);
  const lastOpened = useRef<string | null>(null);

  // `?event=<id>` opens that event on load; the parameter is then dropped from the URL.
  const deepLink = useRef(searchParams?.get("event") ?? null);
  useEffect(() => {
    if (!deepLink.current) return;
    setSelectedId(deepLink.current);
    deepLink.current = null;
    replaceFilters(filters);
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null);
      setDetailError(false);
      return;
    }
    lastOpened.current = selectedId;
    let cancelled = false;
    setDetail(null);
    setDetailError(false);
    getAdminAuditLog(selectedId)
      .then((next) => !cancelled && setDetail(next))
      .catch(() => !cancelled && setDetailError(true));
    return () => {
      cancelled = true;
    };
  }, [selectedId, detailAttempt]);

  const orderedIds = useMemo(() => items.map((item) => item.audit_log_id), [items]);
  const navigation = useQueueNavigation(orderedIds, selectedId, setSelectedId);
  const sheetItem: AdminAuditLogItem | null =
    selectedId === null ? null : (items.find((item) => item.audit_log_id === selectedId) ?? detail);

  // ── Names seen so far (chips and the «Quién» select show them) ─────────────

  const knownNames = useMemo(() => {
    const map = new Map<string, string>();
    const remember = (person: { user_id: string; name: string | null; paternal_last_name: string | null } | null | undefined) => {
      const name = auditPersonName(person);
      if (person && name) map.set(person.user_id, name);
    };
    for (const item of items) {
      remember(item.actor);
      remember(item.target);
      remember(item.on_behalf_of);
    }
    if (detail) {
      remember(detail.actor);
      remember(detail.target);
    }
    actors?.items.forEach(remember);
    remember(counts?.failed_logins_top?.user);
    return map;
  }, [actors, counts, detail, items]);

  // ── Actions ────────────────────────────────────────────────────────────────

  function handlePivot(pivot: AuditPivot, what: string) {
    setSelectedId(null);
    replaceFilters(applyAuditPivot(pivot));
    toast(t("sheet.pivot.applied", { what }));
  }

  async function handleCopyLink(id: string) {
    const url = `${window.location.origin}${pathname}?event=${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("sheet.linkCopied", { id }));
    } catch {
      toast.error(t("sheet.linkFailed"));
    }
  }

  function restoreRowFocus(event: Event) {
    const id = lastOpened.current;
    const row = id ? document.querySelector<HTMLElement>(`[data-audit-row="${CSS.escape(id)}"]`) : null;
    if (row && row.getClientRects().length > 0) {
      event.preventDefault();
      row.focus();
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  const tabs: UrlTabItem[] = (["changes", "failed", "sessions", "all"] as const).map((tab) => ({
    value: tab,
    label: t(`tabs.${tab}`),
    ...(counts ? { count: counts[tab] } : {}),
    ...(tab === "failed" && counts && counts.failed > 0 ? { countTone: "destructive" as const } : {}),
  }));

  const periodLabel = t(`periods.${filters.period}`);
  const finding = buildFinding();

  function buildFinding() {
    if (countsFailed) return null;
    if (!counts) return <span>{t("finding.loading")}</span>;
    if (counts.all === 0) return <span>{t("finding.empty", { period: periodLabel })}</span>;
    const top = counts.failed_logins_top;
    const account = top ? (auditPersonName(top.user) ?? maskAuditIdentifier(top.login_identifier)) : null;
    return (
      <span>
        {counts.people > 0
          ? t("finding.summary", { period: periodLabel, events: counts.all, people: counts.people })
          : t("finding.summaryNoPeople", { period: periodLabel, events: counts.all })}
        {top && top.count >= 3 && account ? (
          <>
            {" "}
            <span className="inline-flex items-center gap-1 font-medium text-warning">
              <AlertTriangle aria-hidden className="size-3" />
              {t("finding.failedLogins", { count: top.count, account })}
            </span>
            {top.last_success_at ? t("finding.entered", { when: text.whenPhrase(top.last_success_at, today) }) : null}.
          </>
        ) : null}
        {counts.denied > 0 ? ` ${t("finding.denied", { count: counts.denied })}` : null}
      </span>
    );
  }

  const errorProps = error ? errorStateFromError(error) : null;
  const groups = useMemo(() => groupAuditByDay(items, AUDIT_TIME_ZONE), [items]);
  const narrowed = hasAuditNarrowing(filters);
  const total = counts ? counts[filters.tab] : null;
  const activeTabLabel = t(`tabs.${filters.tab}`);

  function renderEmpty() {
    // Rows exist in the period, just not of this kind: say so instead of «no results».
    if (!narrowed && filters.tab !== "all" && (counts?.all ?? 0) > 0) {
      return (
        <EmptyState
          icon={ScrollText}
          title={t(`empty.${filters.tab}`)}
          description={t("empty.tabHint")}
        >
          {filters.period !== "all" ? (
            <Button type="button" variant="outline" size="sm" onClick={() => update({ period: "all" })}>
              {t("empty.seeAll")}
            </Button>
          ) : null}
        </EmptyState>
      );
    }
    if (narrowed || filters.period !== "all") {
      return (
        <EmptyState
          icon={SearchX}
          variant="no-results"
          title={t("empty.filteredTitle")}
          description={filters.q ? t("empty.filteredTextQuery", { q: filters.q }) : t("empty.filteredText")}
        >
          {narrowed ? (
            <Button type="button" variant="outline" size="sm" onClick={() => replaceFilters(clearAuditNarrowing(filters))}>
              {t("filters.clear")}
            </Button>
          ) : null}
        </EmptyState>
      );
    }
    return <EmptyState icon={ScrollText} title={t("empty.noneTitle")} description={t("empty.noneText")} />;
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t("title")} description={finding} />

      <UrlTabs tabs={tabs} defaultValue={DEFAULT_AUDIT_TAB} value={filters.tab} ariaLabel={t("tabs.label")} />

      <section className="rounded-xl border" aria-label={activeTabLabel}>
        <div className="border-b p-3">
          <AuditFilterBar
            filters={filters}
            onChange={update}
            onClear={() => replaceFilters(clearAuditNarrowing(filters))}
            actors={actors}
            knownNames={knownNames}
            today={today}
            text={text}
          />
        </div>

        {errorProps ? (
          <div className="p-4">
            <ErrorState
              kind={errorProps.kind}
              variant="inline"
              title={t("error.title")}
              description={t("error.description")}
              {...(errorProps.detail ? { detail: errorProps.detail } : {})}
              onRetry={() => void load(null)}
            />
          </div>
        ) : loading ? (
          <AuditEventSkeleton />
        ) : items.length === 0 ? (
          <div className="p-4">{renderEmpty()}</div>
        ) : (
          <>
            <AuditEventTable
              groups={groups}
              today={today}
              selectedId={selectedId}
              onOpen={(item) => setSelectedId(item.audit_log_id)}
              text={text}
              label={activeTabLabel}
            />
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-3 border-t px-3 py-2 text-muted-foreground text-xs">
              <span>
                {nextCursor
                  ? t("list.shown", {
                      shown: items.length.toLocaleString(),
                      total: (total !== null && total > items.length ? total : items.length).toLocaleString(),
                    })
                  : t("list.end", { total: items.length })}
              </span>
              {nextCursor ? (
                <Button type="button" variant="outline" size="sm" loading={loadingMore} onClick={() => void load(nextCursor)}>
                  {t("list.more")}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </section>

      <p className="flex items-center gap-2 text-muted-foreground text-xs">
        <Lock aria-hidden className="size-3.5 shrink-0" />
        <span>{t("list.scope")}</span>
      </p>

      <AuditEventSheet
        open={selectedId !== null}
        item={sheetItem}
        detail={detail}
        detailError={detailError}
        navigation={selectedId !== null && orderedIds.includes(selectedId) ? navigation : null}
        today={today}
        text={text}
        onClose={() => setSelectedId(null)}
        onRetry={() => setDetailAttempt((n) => n + 1)}
        onPivot={handlePivot}
        onCopyLink={(id) => void handleCopyLink(id)}
        onCloseAutoFocus={restoreRowFocus}
      />
    </div>
  );
}
