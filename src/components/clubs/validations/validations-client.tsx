"use client";

import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, Search } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { useSidebarInsights } from "@/app/(dashboard)/dashboard/_components/sidebar/sidebar-insights-context";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { bulkApproveEvidence } from "@/lib/api/evidence-review";
import { errorStateFromError } from "@/lib/api/error-state";
import { QUEUE_SLA_DAYS } from "@/lib/review-queues/timing";
import { cn } from "@/lib/utils";

import {
  REVIEW_QUEUE_KEY,
  usePendingQueue,
  useProposalsQueue,
  useResolvedQueue,
  useReviewSummary,
} from "./queue-hooks";
import {
  availableClassesTabs,
  classRow,
  hasActiveFilters,
  honorRow,
  proposalRow,
  QUEUE_PAGE_SIZES,
  readQueueParams,
  resolvedRow,
  resolveClassesTab,
  type ClassesAccess,
  type ClassesTab,
  type PendingRow,
  type QueueRow,
  rowPlace,
} from "./queue-model";
import { QueueFilters, type ClubTypeOption } from "./queue-filters";
import { QueueTable, QueueTableSkeleton } from "./queue-table";
import { ReviewSheet, type SheetDecision } from "./review-sheet";

const FILTER_PARAMS = ["q", "local_field_id", "club_id", "club_type_id", "page"] as const;
const EMPTY_KEYS: ReadonlySet<string> = new Set();

type Props = {
  access: ClassesAccess;
  clubTypes: ClubTypeOption[];
};

/**
 * Especialidades y clases: one tab per kind of decision (specialties, class
 * requirements, instructor changes) plus what was decided. Search, filters and
 * pages live in the URL and are resolved by the server.
 */
export function ValidationsClient({ access, clubTypes }: Props) {
  const t = useTranslations("queues.classes");
  const format = useFormatter();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const insights = useSidebarInsights();

  const tabs = useMemo(() => availableClassesTabs(access), [access]);
  const tab = resolveClassesTab(searchParams.get("tab"), tabs);
  const params = useMemo(() => readQueueParams(searchParams), [searchParams]);
  const scope = `${tab}|${params.q}|${params.localFieldId}|${params.clubId}|${params.clubTypeId}|${params.page}|${params.limit}`;

  const summary = useReviewSummary();
  const honors = usePendingQueue("honor", params, tab === "honors");
  const classes = usePendingQueue("class", params, tab === "classes");
  const proposals = useProposalsQueue(params, tab === "instructors" && access.proposals);
  const resolved = useResolvedQueue(params, tab === "resolved");

  const [openKey, setOpenKey] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(EMPTY_KEYS);
  const [hidden, setHidden] = useState<{ scope: string; keys: ReadonlySet<string> }>({ scope, keys: EMPTY_KEYS });
  const [confirmBulk, setConfirmBulk] = useState(false);

  const active = { honors, classes, instructors: proposals, resolved }[tab];

  const rows: QueueRow[] = useMemo(() => {
    const gone = hidden.scope === scope ? hidden.keys : EMPTY_KEYS;
    const all: QueueRow[] =
      tab === "honors"
        ? (honors.data?.data ?? []).flatMap((item) => (item.type === "honor" ? [honorRow(item)] : []))
        : tab === "classes"
          ? (classes.data?.data ?? []).flatMap((item) => (item.type === "class" ? [classRow(item)] : []))
          : tab === "instructors"
            ? (proposals.data?.items ?? []).map(proposalRow)
            : (resolved.data?.data ?? []).map(resolvedRow);
    return all.filter((row) => !gone.has(row.key));
  }, [tab, honors.data, classes.data, proposals.data, resolved.data, hidden, scope]);

  const total = tab === "instructors" ? (proposals.data?.total ?? 0) : (active.data?.total ?? 0);
  const orderedKeys = useMemo(() => rows.map((row) => row.key), [rows]);
  const navigation = useQueueNavigation(orderedKeys, openKey, setOpenKey);
  const openRow = openKey ? (rows.find((row) => row.key === openKey) ?? null) : null;

  // ─── URL ────────────────────────────────────────────────────────────────────

  const replaceParams = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      const next = new URLSearchParams(searchParams.toString());
      mutate(next);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  function selectTab(value: string) {
    setPicked(EMPTY_KEYS);
    setOpenKey(null);
    replaceParams((next) => {
      if (value === tabs[0]) next.delete("tab");
      else next.set("tab", value);
      next.delete("page");
    });
  }

  function setFilters(patch: {
    q?: string;
    localFieldId?: number | null;
    clubId?: number | null;
    clubTypeId?: number | null;
  }) {
    setPicked(EMPTY_KEYS);
    replaceParams((next) => {
      const write = (name: string, value: string | number | null | undefined) => {
        if (value === undefined) return;
        if (value === null || value === "") next.delete(name);
        else next.set(name, String(value));
      };
      write("q", patch.q);
      write("local_field_id", patch.localFieldId);
      write("club_id", patch.clubId);
      write("club_type_id", patch.clubTypeId);
      next.delete("page");
    });
  }

  function clearFilters() {
    setPicked(EMPTY_KEYS);
    replaceParams((next) => FILTER_PARAMS.forEach((name) => next.delete(name)));
  }

  // ─── Decisions ──────────────────────────────────────────────────────────────

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: REVIEW_QUEUE_KEY });
    // Counts of the sidebar and the home come from the server layout.
    router.refresh();
  }

  function leave(row: PendingRow) {
    setHidden((current) => ({
      scope,
      keys: new Set([...(current.scope === scope ? current.keys : EMPTY_KEYS), row.key]),
    }));
    setPicked((current) => {
      if (!current.has(row.key)) return current;
      const next = new Set(current);
      next.delete(row.key);
      return next;
    });
    if ((navigation.position?.total ?? 0) > 1) navigation.advance();
    else {
      setOpenKey(null);
      toast.info(t("toast.nothingLeft"));
    }
    void reload();
  }

  function onDecided(row: PendingRow, decision: SheetDecision) {
    const place = rowPlace(row);
    const name =
      row.kind === "class"
        ? (row.item.entity_name ?? "")
        : row.kind === "proposal"
          ? (row.item.honor?.name ?? "")
          : (row.item.entity_name ?? "");
    toast.success(t(`toast.${decision}.${row.kind}`, { name, member: place.memberName }));
    leave(row);
  }

  async function approveSelected() {
    const items = rows.flatMap((row) => (row.kind === "class" && picked.has(row.key) ? [row] : []));
    if (items.length === 0) return;
    let result;
    try {
      result = await bulkApproveEvidence({ ids: items.map((row) => row.item.id), type: "class" });
    } catch (error) {
      // The dialog stays open and shows this message.
      throw new Error(error instanceof Error && error.message ? error.message : t("bulk.error"));
    }
    const done = new Set(result.succeeded);
    const doneKeys = items.filter((row) => done.has(row.item.id)).map((row) => row.key);
    if (result.failed.length === 0) toast.success(t("bulk.done", { count: result.succeeded.length }));
    else if (result.succeeded.length === 0) toast.error(t("bulk.allFailed", { count: result.failed.length }));
    else toast.warning(t("bulk.partial", { done: result.succeeded.length, failed: result.failed.length }));
    setHidden((current) => ({
      scope,
      keys: new Set([...(current.scope === scope ? current.keys : EMPTY_KEYS), ...doneKeys]),
    }));
    setPicked((current) => new Set([...current].filter((key) => !doneKeys.includes(key))));
    void reload();
  }

  // ─── Header ─────────────────────────────────────────────────────────────────

  const counts = {
    honors: summary.data?.honor.pending,
    classes: summary.data?.class.pending,
    instructors: summary.data?.instructor_proposals?.pending,
  } as const;
  const waiting = (counts.honors ?? 0) + (counts.classes ?? 0) + (counts.instructors ?? 0);
  const late = (summary.data?.honor.late ?? 0) + (summary.data?.class.late ?? 0);
  const where = insights.scopeIsGlobal ? t("finding.everywhere") : insights.scopeName;

  const finding = summary.data ? (
    waiting === 0 ? (
      <span>{t("finding.nothing", { where: where ? ` ${t("finding.in", { where })}` : "" })}</span>
    ) : (
      <span>
        <b className="font-medium text-foreground">{t("finding.waiting", { count: waiting })}</b>
        {where ? ` ${t("finding.in", { where })}` : null}
        {late > 0 ? (
          <>
            {" · "}
            <span className="font-medium text-warning">
              {t("finding.late", { count: late, days: QUEUE_SLA_DAYS.honors ?? 7 })}
            </span>
          </>
        ) : (
          ` · ${t("finding.onTime", { days: QUEUE_SLA_DAYS.honors ?? 7 })}`
        )}
      </span>
    )
  ) : summary.isError ? undefined : (
    <span>{t("finding.loading")}</span>
  );

  const canStart = tab !== "resolved" && rows.length > 0;
  const selectedRows = rows.flatMap((row) => (row.kind === "class" && picked.has(row.key) ? [row] : []));

  // ─── Render ─────────────────────────────────────────────────────────────────

  function body() {
    if (active.isError && !active.data) {
      const state = errorStateFromError(active.error);
      return (
        <ErrorState
          kind={state.kind}
          {...(state.detail ? { detail: state.detail } : {})}
          title={t("loadError", { what: t(`tabs.${tab}`).toLocaleLowerCase() })}
          onRetry={() => void active.refetch()}
        />
      );
    }
    if (active.isPending) return <QueueTableSkeleton />;
    if (rows.length === 0) {
      if (hasActiveFilters(params)) {
        return (
          <EmptyState
            icon={Search}
            variant="no-results"
            title={t("filteredEmpty", { tab: t(`tabs.${tab}`) })}
          >
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              {t("filters.clear")}
            </Button>
          </EmptyState>
        );
      }
      return <EmptyState icon={CheckCircle2} title={t(`empty.${tab}.title`)} description={t(`empty.${tab}.text`)} />;
    }
    return (
      <div className={cn("space-y-4", active.isFetching && "opacity-80 transition-opacity")} aria-busy={active.isFetching}>
        <QueueTable
          tab={tab}
          rows={rows}
          selectedKey={openKey}
          onOpen={setOpenKey}
          showField={(summary.data?.filters.local_fields.length ?? 0) > 1}
          {...(tab === "classes"
            ? {
                picked,
                onTogglePick: (key: string, checked: boolean) =>
                  setPicked((current) => {
                    const next = new Set(current);
                    if (checked) next.add(key);
                    else next.delete(key);
                    return next;
                  }),
                onTogglePickAll: (checked: boolean) => setPicked(checked ? new Set(rows.map((row) => row.key)) : EMPTY_KEYS),
              }
            : {})}
        />
        <DataTablePagination
          page={params.page}
          totalPages={Math.max(1, Math.ceil(total / params.limit))}
          total={total}
          limit={params.limit}
          limitOptions={[...QUEUE_PAGE_SIZES]}
        />
      </div>
    );
  }

  const tabLabel = (value: ClassesTab) =>
    value === "classes" ? (
      <>
        <span className="max-sm:hidden">{t("tabs.classes")}</span>
        <span className="sm:hidden">{t("tabs.classesShort")}</span>
      </>
    ) : (
      t(`tabs.${value}`)
    );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("title")}
        {...(finding ? { description: finding } : {})}
        {...(canStart
          ? {
              actions: (
                <Button type="button" onClick={() => setOpenKey(rows[0]?.key ?? null)}>
                  {t("start")}
                  <ChevronRight aria-hidden="true" />
                </Button>
              ),
            }
          : {})}
      />

      <Tabs value={tab} onValueChange={selectTab} className="gap-3">
        <TabsList variant="line" aria-label={t("tabsLabel")} className="h-10 w-full max-w-full justify-start overflow-x-auto border-b p-0">
          {tabs.map((value) => {
            const count = value === "resolved" ? undefined : counts[value];
            return (
              <TabsTrigger
                key={value}
                value={value}
                {...(value === "classes"
                  ? { "aria-label": count === undefined ? t("tabs.classes") : `${t("tabs.classes")} ${count}` }
                  : {})}
                className="h-10 flex-none px-3"
              >
                {tabLabel(value)}
                {count !== undefined ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 font-medium text-2xs tabular-nums leading-5",
                      value === tab ? "bg-primary-soft text-primary-soft-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <QueueFilters
          params={params}
          filters={summary.data?.filters}
          clubTypes={clubTypes}
          searchOnly={tab === "instructors"}
          onChange={setFilters}
        />

        {tabs.map((value) => (
          <TabsContent key={value} value={value} className="space-y-3">
            {value === tab ? (
              <>
                <p className="max-w-[80ch] text-sm text-muted-foreground">{t(`hints.${value}`)}</p>
                {body()}
              </>
            ) : null}
          </TabsContent>
        ))}
      </Tabs>

      {tab === "classes" && selectedRows.length > 0 ? (
        <div
          role="region"
          aria-label={t("bulk.region")}
          className="sticky bottom-4 z-10 flex items-center gap-3 rounded-xl border bg-popover px-4 py-3 text-sm shadow-lg"
        >
          <span>
            <b className="font-semibold">{t("bulk.selected", { count: selectedRows.length })}</b>
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(EMPTY_KEYS)}>
            {t("bulk.clear")}
          </Button>
          <span className="flex-1" />
          <Button type="button" onClick={() => setConfirmBulk(true)}>
            <CheckCircle2 aria-hidden="true" />
            {t("bulk.approve", { count: selectedRows.length })}
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmBulk}
        onOpenChange={setConfirmBulk}
        title={t("bulk.confirmTitle", { count: selectedRows.length })}
        description={t("bulk.confirmText", {
          names: format.list([...new Set(selectedRows.map((row) => row.item.member_name))], { type: "conjunction" }),
          count: selectedRows.length,
        })}
        confirmLabel={t("bulk.approve", { count: selectedRows.length })}
        onConfirm={approveSelected}
      />

      <ReviewSheet
        row={openRow}
        navigation={navigation}
        onClose={() => setOpenKey(null)}
        onDecided={onDecided}
        onGone={leave}
      />
    </div>
  );
}
