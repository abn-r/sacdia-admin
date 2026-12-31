"use client";

import { useState, type KeyboardEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { ChipCount, FilterChip } from "@/components/clubs/detail/filter-chip";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TASK_FILTERS,
  countTasksByFilter,
  groupTaskRows,
  taskMatchesFilter,
  type Block,
  type TaskFilter,
  type TaskRow,
} from "@/lib/system/system-model";
import { useSystemText } from "./system-text";

export type TasksTableProps = {
  rows: TaskRow[];
  /** Runs (or both runs and catalog) failed: no table, an error in its place. */
  error: Extract<Block<unknown>, { ok: false }> | null;
  /** The catalog failed: rows list without schedule or next run. */
  catalogMissing: boolean;
  selected?: string | null;
  onOpenTask: (name: string) => void;
};

function activate(event: KeyboardEvent, open: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    open();
  }
}

function LastCell({ row }: { row: TaskRow }) {
  const { t, when, duration } = useSystemText();
  const run = row.lastRun;
  if (!run && row.noRunLog) return <span className="text-muted-foreground">{t("tasks.noRunLog")}</span>;
  if (!run) {
    return (
      <span className="flex flex-col">
        <span className="text-muted-foreground">{t("tasks.noRecord")}</span>
        <span className="text-muted-foreground text-xs">{t("tasks.neverRan")}</span>
      </span>
    );
  }
  const state =
    run.status === "failed" ? (
      <span className="font-medium text-destructive">{t("tasks.failed")}</span>
    ) : run.status === "running" ? (
      t("tasks.running")
    ) : run.status === "skipped" ? (
      t("tasks.skipped")
    ) : (
      duration(run.duration_ms)
    );
  return (
    <span className="flex flex-col">
      <span className="tabular-nums">{when(run.started_at)}</span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {state}
        {run.trigger === "manual" ? ` · ${t("tasks.manual")}` : ""}
      </span>
    </span>
  );
}

function FailuresCell({ row }: { row: TaskRow }) {
  const { t, number } = useSystemText();
  if (row.noRunLog) return <span className="text-muted-foreground">—</span>;
  if (row.runs7d === 0) return <span className="text-muted-foreground">{t("tasks.noRuns")}</span>;
  return (
    <span className="tabular-nums">
      <span className={row.failures7d > 0 ? "font-medium text-destructive" : "text-muted-foreground"}>
        {number(row.failures7d)}
      </span>
      <span className="text-muted-foreground"> {t("tasks.ofTotal", { total: number(row.runs7d) })}</span>
    </span>
  );
}

export function TasksTable({ rows, error, catalogMissing, selected, onOpenTask }: TasksTableProps) {
  const { t, when, jobLabel, scheduleText } = useSystemText();
  const [filter, setFilter] = useState<TaskFilter>("all");
  const counts = countTasksByFilter(rows);
  const visible = rows.filter((r) => taskMatchesFilter(r, filter));
  const groups = catalogMissing ? [{ group: "other" as const, rows: visible }] : groupTaskRows(visible);

  return (
    <section aria-labelledby="sys-tasks" className="min-w-0 rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3 pb-2">
        <h2 id="sys-tasks" className="font-semibold text-sm tracking-tight">
          {t("tasks.title")}{" "}
          {!error && <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span>}
        </h2>
        {!error && (
          <div role="group" aria-label={t("tasks.filterLabel")} className="flex flex-wrap gap-1.5">
            {TASK_FILTERS.map((f) => (
              <FilterChip key={f} pressed={filter === f} onClick={() => setFilter(f)}>
                {t(`tasks.filters.${f}`)}
                <ChipCount value={counts[f]} />
              </FilterChip>
            ))}
          </div>
        )}
      </div>

      {error ? (
        <div className="px-4 pb-3">
          <ErrorState
            variant="inline"
            kind={error.error.kind}
            title={`${t("blocks.tasks")} ${t("blocks.hint")}`}
            retry
          />
        </div>
      ) : (
        <>
          {catalogMissing && (
            <div className="px-4 pb-3">
              <InlineNotice>{t("tasks.noCatalog")}</InlineNotice>
            </div>
          )}
          {visible.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                icon={CheckCircle2}
                title={filter === "failing" ? t("tasks.emptyFailing") : t("tasks.emptyFilter")}
                variant="no-results"
              >
                <Button type="button" variant="outline" size="sm" onClick={() => setFilter("all")}>
                  {t("tasks.showAll")}
                </Button>
              </EmptyState>
            </div>
          ) : (
            <>
              {/* md+: table */}
              <div className="hidden md:block">
                <Table aria-label={t("tasks.title")}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className="min-w-60">{t("tasks.columns.task")}</TableHead>
                      <TableHead scope="col">{t("tasks.columns.last")}</TableHead>
                      <TableHead scope="col">{t("tasks.columns.next")}</TableHead>
                      <TableHead scope="col" className="text-right">{t("tasks.columns.failures")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groups.map(({ group, rows: groupRows }) => (
                      <GroupRows key={group} header={catalogMissing ? null : `${t(`tasks.groups.${group}`)} · ${groupRows.length}`}>
                        {groupRows.map((row) => (
                          <TableRow
                            key={row.name}
                            data-job={row.name}
                            tabIndex={0}
                            aria-label={t("tasks.rowLabel", { task: jobLabel(row.name) })}
                            data-state={selected === row.name ? "selected" : undefined}
                            className="cursor-pointer"
                            onClick={() => onOpenTask(row.name)}
                            onKeyDown={(e) => activate(e, () => onOpenTask(row.name))}
                          >
                            <TableCell className="whitespace-normal">
                              <span className="block font-medium text-sm">{jobLabel(row.name)}</span>
                              {row.words && (
                                <span className="block text-muted-foreground text-xs">{scheduleText(row.words)}</span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm">
                              <LastCell row={row} />
                            </TableCell>
                            <TableCell className="text-sm tabular-nums">{row.nextRunAt ? when(row.nextRunAt) : "—"}</TableCell>
                            <TableCell className="text-right text-sm">
                              <FailuresCell row={row} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </GroupRows>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* <md: two-line rows */}
              <ul className="md:hidden" aria-label={t("tasks.title")}>
                {groups.map(({ group, rows: groupRows }) => (
                  <li key={group}>
                    {!catalogMissing && (
                      <p className="bg-muted/40 px-4 py-1.5 font-medium text-muted-foreground text-xs">
                        {`${t(`tasks.groups.${group}`)} · ${groupRows.length}`}
                      </p>
                    )}
                    <ul>
                      {groupRows.map((row) => {
                        const run = row.lastRun;
                        return (
                          <li key={row.name} className="border-b last:border-b-0">
                            <button
                              type="button"
                              data-job={row.name}
                              className="grid w-full grid-cols-[1fr_auto] gap-x-3 px-4 py-3 text-left outline-none focus-visible:bg-muted"
                              onClick={() => onOpenTask(row.name)}
                            >
                              <span className="font-medium text-sm">{jobLabel(row.name)}</span>
                              <span className="text-right text-[13px] tabular-nums">
                                {run?.status === "failed" ? (
                                  <span className="font-medium text-destructive">{t("tasks.failed")}</span>
                                ) : run?.status === "running" ? (
                                  t("tasks.running")
                                ) : run ? (
                                  when(run.started_at)
                                ) : row.noRunLog ? (
                                  t("tasks.noRunLog")
                                ) : (
                                  t("tasks.noRecord")
                                )}
                              </span>
                              <span className="text-[13px] text-muted-foreground">
                                {row.words ? scheduleText(row.words) : ""}
                              </span>
                              <span className="text-right text-[13px] text-muted-foreground tabular-nums">
                                {row.nextRunAt ? t("tasks.nextShort", { when: when(row.nextRunAt) }) : ""}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

function GroupRows({ header, children }: { header: string | null; children: React.ReactNode }) {
  return (
    <>
      {header !== null && (
        <TableRow className="bg-muted/40 hover:bg-muted/40">
          <TableCell colSpan={4} className="py-1.5 font-medium text-muted-foreground text-xs">
            {header}
          </TableCell>
        </TableRow>
      )}
      {children}
    </>
  );
}
