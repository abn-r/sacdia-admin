"use client";

import { useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CronHistoryItem, CronHistoryPage } from "@/lib/api/analytics";
import type { Block } from "@/lib/system/system-model";
import {
  CRON_HISTORY_STATUSES,
  HISTORY_ANCHOR,
  HISTORY_PAGE_SIZE,
  buildSystemHref,
  type CronHistoryFilters,
} from "@/lib/system/system-view";
import { useSystemText } from "./system-text";

const ALL = "all";

type Status = "failed" | "completed" | "running" | "skipped";

function isStatus(value: string): value is Status {
  return (CRON_HISTORY_STATUSES as readonly string[]).includes(value);
}

function activate(event: KeyboardEvent, open: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    open();
  }
}

export function RunResult({ status, manual }: { status: string; manual: boolean }) {
  const { t } = useSystemText();
  const suffix = manual ? <span className="text-muted-foreground"> · {t("status.manual")}</span> : null;
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1">
        <Badge variant="soft-destructive">{t("status.failed")}</Badge>
        {suffix}
      </span>
    );
  }
  if (status === "running") {
    return (
      <span className="inline-flex items-center gap-1">
        <Badge variant="soft-info">{t("status.running")}</Badge>
        {suffix}
      </span>
    );
  }
  if (status === "skipped") {
    return (
      <span>
        <span className="text-muted-foreground">{t("status.skipped")}</span>
        {suffix}
      </span>
    );
  }
  return (
    <span>
      {t("status.completed")}
      {suffix}
    </span>
  );
}

export type HistorySectionProps = {
  history: Block<CronHistoryPage>;
  filters: CronHistoryFilters;
  /** Names for the task filter: the catalog (all of them), or the known list when it failed. */
  taskNames: string[];
  onOpenRun: (item: CronHistoryItem) => void;
};

export function HistorySection({ history, filters, taskNames, onOpenRun }: HistorySectionProps) {
  const { t, jobLabel, when, duration, number } = useSystemText();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(next: Partial<CronHistoryFilters>) {
    const href = buildSystemHref({ ...filters, ...next });
    startTransition(() => router.push(`${href}#${HISTORY_ANCHOR}`, { scroll: false }));
  }

  const filtered = Boolean(filters.job_name || filters.status || filters.since || filters.until);
  const total = history.ok ? history.data.total : 0;
  const pages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
  const from = (filters.page - 1) * HISTORY_PAGE_SIZE;
  const items = history.ok ? history.data.items : [];

  return (
    <section
      id={HISTORY_ANCHOR}
      aria-labelledby="sys-history"
      aria-busy={pending || undefined}
      className="scroll-mt-4 rounded-xl border bg-card"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3 pb-2">
        <h2 id="sys-history" className="mr-auto font-semibold text-sm tracking-tight">
          {t("history.title")}{" "}
          {history.ok && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {t("history.count", { count: history.data.total })}
            </span>
          )}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Label htmlFor="sys-history-task" className="sr-only">
            {t("history.filterTask")}
          </Label>
          <Select
            value={filters.job_name ?? ALL}
            onValueChange={(v) => go({ job_name: v === ALL ? undefined : v, page: 1 })}
          >
            <SelectTrigger id="sys-history-task" className="h-8 w-60 max-w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("history.allTasks")}</SelectItem>
              {taskNames.map((name) => (
                <SelectItem key={name} value={name}>
                  {jobLabel(name)}
                </SelectItem>
              ))}
              {filters.job_name && !taskNames.includes(filters.job_name) && (
                <SelectItem value={filters.job_name}>{jobLabel(filters.job_name)}</SelectItem>
              )}
            </SelectContent>
          </Select>
          <Label htmlFor="sys-history-status" className="sr-only">
            {t("history.filterStatus")}
          </Label>
          <Select
            value={filters.status ?? ALL}
            onValueChange={(v) => go({ status: v !== ALL && isStatus(v) ? v : undefined, page: 1 })}
          >
            <SelectTrigger id="sys-history-status" className="h-8 w-48 max-w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("history.allStatuses")}</SelectItem>
              {CRON_HISTORY_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`history.statuses.${s}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!history.ok ? (
        <div className="px-4 pb-3">
          <ErrorState
            variant="inline"
            kind={history.error.kind}
            title={`${t("blocks.history")} ${t("blocks.hint")}`}
            retry
          />
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyState icon={Search} title={t("history.emptyTitle")} description={t("history.emptyHint")} variant="no-results">
            {filtered && (
              <Button type="button" variant="outline" size="sm" onClick={() => go({ job_name: undefined, status: undefined, since: undefined, until: undefined, page: 1 })}>
                {t("history.clear")}
              </Button>
            )}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="hidden md:block">
            <Table aria-label={t("history.title")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("history.columns.start")}</TableHead>
                  <TableHead scope="col">{t("history.columns.task")}</TableHead>
                  <TableHead scope="col">{t("history.columns.result")}</TableHead>
                  <TableHead scope="col">{t("history.columns.detail")}</TableHead>
                  <TableHead scope="col" className="text-right">{t("history.columns.duration")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((run) => (
                  <TableRow
                    key={run.run_id}
                    tabIndex={0}
                    data-run={run.run_id}
                    aria-label={t("history.rowLabel", { task: jobLabel(run.job_name), when: when(run.started_at) })}
                    className="cursor-pointer"
                    onClick={() => onOpenRun(run)}
                    onKeyDown={(e) => activate(e, () => onOpenRun(run))}
                  >
                    <TableCell className="text-sm tabular-nums">{when(run.started_at)}</TableCell>
                    <TableCell className="whitespace-normal font-medium text-sm">{jobLabel(run.job_name)}</TableCell>
                    <TableCell className="text-sm">
                      <RunResult status={run.status} manual={run.metadata?.trigger === "manual"} />
                    </TableCell>
                    <TableCell className="max-w-[28rem] whitespace-normal text-sm">
                      {run.error_message ? (
                        <span className="line-clamp-2">{run.error_message}</span>
                      ) : run.items_processed !== null ? (
                        <span className="text-muted-foreground">{t("history.items", { count: run.items_processed })}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums">{duration(run.duration_ms)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="md:hidden" aria-label={t("history.title")}>
            {items.map((run) => (
              <li key={run.run_id} className="border-b last:border-b-0">
                <button
                  type="button"
                  data-run={run.run_id}
                  className="grid w-full grid-cols-[1fr_auto] gap-x-3 px-4 py-3 text-left outline-none focus-visible:bg-muted"
                  onClick={() => onOpenRun(run)}
                >
                  <span className="font-medium text-sm">{jobLabel(run.job_name)}</span>
                  <span className="text-right text-[13px] tabular-nums">
                    {run.status === "failed" ? (
                      <span className="font-medium text-destructive">{t("status.failed")}</span>
                    ) : run.status === "running" ? (
                      t("status.running")
                    ) : run.status === "skipped" ? (
                      t("status.skipped")
                    ) : (
                      duration(run.duration_ms)
                    )}
                  </span>
                  <span className="text-[13px] text-muted-foreground tabular-nums">{when(run.started_at)}</span>
                  <span className="text-right text-[13px] text-muted-foreground">
                    {run.metadata?.trigger === "manual" ? t("status.manual") : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {total > HISTORY_PAGE_SIZE && (
            <div className="flex items-center gap-2 border-t px-4 py-2.5">
              <span className="text-muted-foreground text-sm tabular-nums">
                {t("history.range", {
                  from: number(from + 1),
                  to: number(Math.min(from + HISTORY_PAGE_SIZE, total)),
                  total: number(total),
                })}
              </span>
              <span className="ml-auto flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={filters.page <= 1 || pending} onClick={() => go({ page: filters.page - 1 })}>
                  <ChevronLeft aria-hidden />
                  {t("history.prev")}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={filters.page >= pages || pending} onClick={() => go({ page: filters.page + 1 })}>
                  {t("history.next")}
                  <ChevronRight aria-hidden />
                </Button>
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
