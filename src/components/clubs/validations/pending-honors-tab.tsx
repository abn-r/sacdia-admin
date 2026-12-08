"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Award, Search } from "lucide-react";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorStateTableRow } from "@/components/shared/error-state";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PendingValidation } from "@/lib/api/validation";
import { useFormatDate } from "@/lib/format-locale";
import { QueueAge } from "@/components/review-queues/queue-age";
import { QueueSortSelect, useQueueSort } from "@/components/review-queues/queue-sort";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { QUEUE_SLA_DAYS, queueTiming, sortQueueRows } from "@/lib/review-queues/timing";
import { HonorApprovalSheet, validationMemberName } from "./honor-approval-sheet";
import type { Loaded } from "./loaded";

const PAGE_SIZE_OPTIONS = [20, 50, 100];

const timingOf = (v: PendingValidation) =>
  queueTiming({ sentAt: v.submitted_at }, { slaDays: QUEUE_SLA_DAYS.honors });
/** Clicks on these inside a row act on themselves, not on the row. */
const ROW_IGNORE = "button, a, input, label, [role='checkbox']";

/** Queue A: submitted honors waiting for approval. The backend answers the full list without paging. */
export function PendingHonorsTab({ result }: { result: Loaded<PendingValidation[]> }) {
  const t = useTranslations("queues.classes.pending");
  const tk = useTranslations("queues.kit");
  const router = useRouter();
  const formatDate = useFormatDate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZE_OPTIONS[0] ?? 20);
  const [sort, setSort] = useQueueSort();
  const [openId, setOpenId] = useState<string | null>(null);
  const [resolvedIds, setResolvedIds] = useState<ReadonlySet<string>>(new Set());

  const all = useMemo(
    () => (result.ok ? result.data.filter((v) => !resolvedIds.has(String(v.validation_id))) : []),
    [result, resolvedIds],
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const matching = needle
      ? all.filter((v) => `${validationMemberName(v)} ${v.entity?.name ?? ""}`.toLowerCase().includes(needle))
      : all;
    return sortQueueRows(matching, sort, timingOf);
  }, [all, search, sort]);

  const orderedIds = useMemo(() => filtered.map((v) => String(v.validation_id)), [filtered]);
  // Looked up in the full result so the sheet keeps the item while it is being resolved.
  const selected = useMemo(
    () =>
      openId === null || !result.ok
        ? null
        : (result.data.find((v) => String(v.validation_id) === openId) ?? null),
    [openId, result],
  );
  const navigation = useQueueNavigation(orderedIds, openId, setOpenId);

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice((currentPage - 1) * limit, currentPage * limit);
  const columns = 4;

  function review(v: PendingValidation) {
    setOpenId(String(v.validation_id));
  }

  const header = (
    <TableHeader>
      <TableRow>
        <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">{t("columns.member")}</TableHead>
        <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">{t("columns.honor")}</TableHead>
        <TableHead className="h-9 px-3 text-right text-xs font-medium text-muted-foreground">{tk("columns.sent")}</TableHead>
        <RowActionsHead className="h-9 w-32 px-3" />
      </TableRow>
    </TableHeader>
  );

  if (!result.ok) {
    return (
      <DataTableShell>
        <Table>
          {header}
          <TableBody>
            <ErrorStateTableRow
              colSpan={columns}
              kind={result.error.kind}
              {...(result.error.detail ? { detail: result.error.detail } : {})}
              title={t("loadErrorTitle")}
              retry
            />
          </TableBody>
        </Table>
      </DataTableShell>
    );
  }

  if (all.length === 0) {
    return <EmptyState icon={Award} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full space-y-1.5 sm:w-72">
          <Label htmlFor="pending-honors-search">{t("searchLabel")}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="pending-honors-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t("searchPlaceholder")}
              className="pl-8"
            />
          </div>
        </div>
        <QueueSortSelect value={sort} onChange={setSort} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Search} variant="no-results" title={t("noResultsTitle")} description={t("noResultsDescription")}>
          <Button type="button" variant="outline" size="sm" onClick={() => setSearch("")}>
            {t("clearSearch")}
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="hidden md:block">
            <DataTableShell>
              <Table>
                {header}
                <TableBody>
                  {rows.map((v) => {
                    const name = validationMemberName(v);
                    return (
                      <TableRow
                        key={String(v.validation_id)}
                        className="cursor-pointer"
                        data-state={openId === String(v.validation_id) ? "selected" : undefined}
                        onClick={(event) => {
                          if ((event.target as HTMLElement).closest(ROW_IGNORE)) return;
                          review(v);
                        }}
                      >
                        <TableCell className="px-3 py-2.5 font-medium">{name}</TableCell>
                        <TableCell className="px-3 py-2.5">
                          <button
                            type="button"
                            className="text-left font-medium underline-offset-4 hover:underline"
                            onClick={() => review(v)}
                          >
                            {v.entity?.name ?? "—"}
                          </button>
                        </TableCell>
                        <TableCell className="px-3 py-2.5 text-right">
                          <QueueAge timing={timingOf(v)} />
                        </TableCell>
                        <TableCell className="px-3 py-2.5">
                          <RowActions
                            label={name}
                            actions={[]}
                            primary={
                              <Button type="button" size="sm" onClick={() => review(v)}>
                                {t("review")}
                              </Button>
                            }
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </DataTableShell>
          </div>

          <ul className="divide-y rounded-xl bg-card md:hidden">
            {rows.map((v) => (
              <li key={String(v.validation_id)} className="py-3 first:pt-3">
                <button type="button" className="w-full px-3 text-left" onClick={() => review(v)}>
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-medium">{v.entity?.name ?? "—"}</span>
                    <QueueAge timing={timingOf(v)} />
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {validationMemberName(v)}
                    {v.submitted_at ? ` · ${formatDate(v.submitted_at)}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <DataTablePagination
            page={currentPage}
            totalPages={totalPages}
            total={filtered.length}
            limit={limit}
            limitOptions={PAGE_SIZE_OPTIONS}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
          />
        </>
      )}

      <HonorApprovalSheet
        validation={selected}
        navigation={navigation}
        onOpenChange={(open) => {
          if (!open) setOpenId(null);
        }}
        onResolved={(v) => {
          setResolvedIds((prev) => new Set(prev).add(String(v.validation_id)));
          router.refresh();
        }}
      />
    </div>
  );
}
