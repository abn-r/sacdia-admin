"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ClipboardList, Info, Package, Receipt, RotateCcw, Search } from "lucide-react";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorState, ErrorStateTableRow } from "@/components/shared/error-state";
import { MoneyFormat } from "@/components/materials/money-format";
import { LateChip, RefundPendingChip } from "@/components/materials/order-chips";
import { RefundDialog, type RefundTarget } from "@/components/materials/refund-dialog";
import { SectionLogo } from "@/components/materials/section-logo";
import { StatusBadge } from "@/components/materials/status-badge";
import { formatMaterialsMoney, SHORT_DATE } from "@/components/materials/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import {
  daysSince,
  hasListFilters,
  MATERIALS_LATE_DAYS,
  MATERIALS_WAIT_CLUB_WARN_DAYS,
  ORDERS_PAGE_SIZES,
  type OrdersListState,
} from "@/lib/materials/order-state";
import { rowWait, todoRowDetail, todoStepOf, type ViewerMode } from "@/lib/materials/queue";
import { materialOrderHref } from "@/lib/materials/routes";
import type { MaterialOrderCounts, MaterialTodoStep, OrdenSummaryV2 } from "@/lib/types/materials";
import { cn } from "@/lib/utils";
import { OrdersFilters, useOrdersUrl } from "./orders-filters";

const STEP_ICON: Record<MaterialTodoStep, typeof ClipboardList> = {
  review: ClipboardList,
  receipt: Receipt,
  deliver: Package,
};

const WARN_TEXT = "text-warning-foreground dark:text-warning";

export interface OrdersListViewProps {
  state: OrdersListState;
  mode: ViewerMode;
  multiField: boolean;
  fields: MaterialOrderCounts["viewer"]["fields"];
  todoCounts: MaterialOrderCounts["todo"] | null;
  rows: OrdenSummaryV2[];
  total: number;
  /** Failure of the list request (plain data: crosses the server boundary). */
  loadFailure: ErrorStateFromError | null;
  clubs: Array<{ club_id: number; name: string }>;
  /** «Solo lectura» line; only for supervisors. */
  readOnlyNote: ReactNode;
  /** Explanation above the controls of the quiet tabs. */
  tabNote: ReactNode;
  /** Server time of the render, so the wait reads the same on both sides. */
  now: number;
}

export function OrdersListView({
  state,
  mode,
  multiField,
  fields,
  todoCounts,
  rows,
  total,
  loadFailure,
  clubs,
  readOnlyNote,
  tabNote,
  now,
}: OrdersListViewProps) {
  const t = useTranslations("materials.orders");
  const format = useFormatter();
  const router = useRouter();
  const go = useOrdersUrl();
  const [refund, setRefund] = useState<RefundTarget | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const operate = mode === "operate";
  const filtered = hasListFilters(state);

  const shortDate = (iso: string | null) => (iso ? format.dateTime(new Date(iso), SHORT_DATE) : "—");
  const stepLabel = (step: MaterialTodoStep) =>
    operate ? t(`steps.operate.${step}`) : t(`steps.supervise.${step}`);
  const waitText = (days: number) => (days === 0 ? t("row.today") : t("row.days", { days }));

  const detailText = (row: OrdenSummaryV2) => {
    const d = todoRowDetail(row);
    switch (d.key) {
      case "unresolved":
        return t("row.unresolved", { count: d.count, total: d.total });
      case "receiptNth":
        return `${t("row.receiptNth", { count: d.count })}${d.mismatch ? t("row.mismatch") : ""}`;
      case "receiptNew":
        return `${t("row.receiptNew")}${d.mismatch ? t("row.mismatch") : ""}`;
      default:
        return t(`row.${d.key}`);
    }
  };
  /** Shortage in review and a receipt that does not match read in warning. */
  const detailWarns = (row: OrdenSummaryV2) => {
    const d = todoRowDetail(row);
    return d.key === "shortage" || ((d.key === "receiptNth" || d.key === "receiptNew") && d.mismatch === true);
  };

  const refundTarget = (row: OrdenSummaryV2): RefundTarget => ({
    orderId: row.id,
    folio: row.folio_referencia ?? row.id.slice(0, 8),
    amountCentavos: row.paid_centavos ?? row.total_centavos,
    clubName: row.club.name,
    sectionName: row.section.club_type_name,
  });

  async function onRefundDone(target: RefundTarget) {
    toast.success(
      t("refund.done", {
        folio: target.folio,
        amount: formatMaterialsMoney(target.amountCentavos),
        club: target.clubName,
      }),
    );
    router.refresh();
    // Focus goes to the next refund button, or the active tab when the list empties.
    window.setTimeout(() => {
      const next = tableRef.current?.querySelector<HTMLElement>("[data-refund-action]");
      (next ?? document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]'))?.focus();
    }, 0);
  }

  // ─── Columns by tab ────────────────────────────────────────────────────────

  type Column = { key: string; label: ReactNode; numeric?: boolean; className?: string; cell: (row: OrdenSummaryV2) => ReactNode };

  const folioCol: Column = {
    key: "order",
    label: t("columns.order"),
    cell: (row) => (
      <div className="flex flex-col">
        <Link
          href={materialOrderHref(row.id)}
          prefetch={false}
          className="font-medium tabular-nums underline-offset-4 hover:text-primary hover:underline"
        >
          {row.folio_referencia ?? row.id.slice(0, 8)}
        </Link>
        <span className="text-xs text-muted-foreground">{t("row.created", { date: shortDate(row.created_at) })}</span>
      </div>
    ),
  };
  const clubCol: Column = {
    key: "club",
    label: t("columns.club"),
    cell: (row) => (
      <div className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5 font-medium">
          <SectionLogo clubTypeName={row.section.club_type_name} />
          <span className="min-w-0 break-words">{row.club.name}</span>
        </span>
        <span className="text-xs text-muted-foreground">
          {row.section.club_type_name} · {row.director.nombre}
        </span>
      </div>
    ),
  };
  const fieldCol: Column[] = multiField
    ? [
        {
          key: "field",
          label: t("columns.field"),
          cell: (row) => row.local_field.abbreviation || row.local_field.name,
        },
      ]
    : [];
  const totalCol: Column = {
    key: "total",
    label: t("columns.total"),
    numeric: true,
    cell: (row) => <MoneyFormat centavos={row.total_centavos} className="font-medium tabular-nums" />,
  };

  const actionCell = (row: OrdenSummaryV2) => {
    if (state.tab === "refunds" && operate && row.refund_pending) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-refund-action
          aria-label={t("actions.refundAria", {
            folio: row.folio_referencia ?? row.id.slice(0, 8),
            amount: formatMaterialsMoney(row.paid_centavos ?? row.total_centavos),
          })}
          onClick={() => setRefund(refundTarget(row))}
        >
          <RotateCcw data-icon="inline-start" aria-hidden="true" />
          {t("actions.refund")}
        </Button>
      );
    }
    if (state.tab === "todo" && operate) {
      return (
        <Button asChild variant="outline" size="sm">
          <Link href={materialOrderHref(row.id)} prefetch={false}>
            {t(`actions.${todoStepOf(row)}`)}
          </Link>
        </Button>
      );
    }
    return (
      <Button asChild variant="ghost" size="sm">
        <Link href={materialOrderHref(row.id)} prefetch={false}>
          {t("actions.view")}
        </Link>
      </Button>
    );
  };

  let columns: Column[];
  if (state.tab === "todo") {
    columns = [
      folioCol,
      clubCol,
      ...fieldCol,
      {
        key: "step",
        label: operate ? t("columns.todoOperate") : t("columns.todoSupervise"),
        cell: (row) => {
          const step = todoStepOf(row);
          const Icon = STEP_ICON[step];
          return (
            <div className="flex flex-col">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                {stepLabel(step)}
              </span>
              <span
                data-detail-warn={detailWarns(row) ? "true" : undefined}
                className={cn("text-xs", detailWarns(row) ? WARN_TEXT : "text-muted-foreground")}
              >
                {detailText(row)}
              </span>
            </div>
          );
        },
      },
      {
        key: "pieces",
        label: t("columns.pieces"),
        numeric: true,
        // First to go on a laptop: the order itself lists every piece.
        className: "hidden xl:table-cell",
        cell: (row) => row.pieces,
      },
      totalCol,
      {
        key: "wait",
        label: t("columns.inStep"),
        numeric: true,
        cell: (row) => {
          const w = rowWait(row, now);
          return w.late ? <LateChip days={w.days} /> : <span className="tabular-nums">{waitText(w.days)}</span>;
        },
      },
    ];
  } else if (state.tab === "waiting") {
    columns = [
      folioCol,
      clubCol,
      ...fieldCol,
      totalCol,
      {
        key: "since",
        label: t("columns.unpaidSince"),
        numeric: true,
        cell: (row) => {
          const days = daysSince(row.step_since, now);
          return (
            <div className="flex flex-col items-end">
              <span className="tabular-nums">{shortDate(row.step_since)}</span>
              {days > MATERIALS_WAIT_CLUB_WARN_DAYS ? (
                <span className={cn("text-xs", WARN_TEXT)}>{t("row.unpaidLong", { days })}</span>
              ) : (
                <span className="text-xs text-muted-foreground tabular-nums">{waitText(days)}</span>
              )}
            </div>
          );
        },
      },
      {
        key: "bank",
        label: t("columns.paymentData"),
        cell: (row) =>
          row.has_payment_data === undefined ? (
            <span className="text-muted-foreground">—</span>
          ) : row.has_payment_data ? (
            <span className="text-muted-foreground">{t("row.paymentInOrder")}</span>
          ) : (
            <Badge variant="soft-warning" data-payment-data="missing">
              <AlertTriangle data-icon="inline-start" aria-hidden="true" />
              {t("row.paymentMissing")}
            </Badge>
          ),
      },
    ];
  } else if (state.tab === "refunds") {
    columns = [
      folioCol,
      clubCol,
      ...fieldCol,
      {
        key: "paid",
        label: t("columns.toRefund"),
        numeric: true,
        cell: (row) => (
          <MoneyFormat centavos={row.paid_centavos ?? row.total_centavos} className="font-medium tabular-nums" />
        ),
      },
      {
        key: "waiting",
        label: t("columns.waiting"),
        numeric: true,
        cell: (row) => {
          const days = daysSince(row.cancelled_at ?? row.step_since, now);
          return (
            <div className="flex flex-col items-end">
              <span className={cn("tabular-nums", days > MATERIALS_LATE_DAYS && WARN_TEXT)}>
                {t("row.waitingDays", { days })}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("row.cancelledOn", { date: shortDate(row.cancelled_at) })}
              </span>
            </div>
          );
        },
      },
      {
        key: "reason",
        label: t("columns.reason"),
        cell: (row) => (
          <span className="block max-w-72 truncate text-muted-foreground" title={row.cancel_reason ?? undefined}>
            {row.cancel_reason}
          </span>
        ),
      },
    ];
  } else {
    columns = [
      folioCol,
      clubCol,
      ...fieldCol,
      {
        key: "state",
        label: t("columns.state"),
        cell: (row) => (
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge estado={row.estado} />
            {row.refund_pending ? <RefundPendingChip /> : null}
          </span>
        ),
      },
      totalCol,
      {
        key: "closedOn",
        label: t("columns.closedOn"),
        numeric: true,
        cell: (row) => <span className="tabular-nums">{shortDate(row.step_since)}</span>,
      },
    ];
  }
  const colSpan = columns.length + 1;

  // ─── Empty and error states ────────────────────────────────────────────────

  const clearFilters = () => go({ step: null, closed: null, club: null, entrega: null, q: null });

  const emptyBlock = (() => {
    if (filtered) {
      return {
        icon: Search,
        title: t("empty.filtered"),
        text: null as string | null,
        action: (
          <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
            {t("empty.clearFilters")}
          </Button>
        ),
      };
    }
    switch (state.tab) {
      case "todo":
        return {
          icon: CheckCircle2,
          title: operate ? t("empty.noneOperate") : t("empty.noneSupervise"),
          text: t("empty.noneText"),
          action: null,
        };
      case "waiting":
        return { icon: Package, title: t("empty.waiting"), text: null, action: null };
      case "refunds":
        return { icon: CheckCircle2, title: t("empty.refunds"), text: t("empty.refundsText"), action: null };
      default:
        return { icon: Package, title: t("empty.closed"), text: null, action: null };
    }
  })();

  const EmptyIcon = emptyBlock.icon;
  const empty = (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center" data-slot="orders-empty">
      <EmptyIcon
        className={cn("size-6", emptyBlock.icon === CheckCircle2 ? "text-success" : "text-muted-foreground")}
        aria-hidden="true"
      />
      <p className="font-medium">{emptyBlock.title}</p>
      {emptyBlock.text ? <p className="max-w-md text-sm text-muted-foreground">{emptyBlock.text}</p> : null}
      {emptyBlock.action}
    </div>
  );

  const errorTitle = t("finding.error");
  const showFooter = !loadFailure && rows.length > 0;
  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  const paginate = showFooter && (state.tab === "closed" || total > ORDERS_PAGE_SIZES[0]);

  const mobileSub = (row: OrdenSummaryV2) => {
    const folio = row.folio_referencia ?? row.id.slice(0, 8);
    const field = multiField ? ` · ${row.local_field.abbreviation || row.local_field.name}` : "";
    if (state.tab === "todo") return `${folio} · ${stepLabel(todoStepOf(row))}${field}`;
    return `${folio}${field}`;
  };
  const mobileValueSub = (row: OrdenSummaryV2): ReactNode => {
    if (state.tab === "todo") {
      const w = rowWait(row, now);
      return w.late ? <span className={WARN_TEXT}>{t("row.late", { days: w.days })}</span> : waitText(w.days);
    }
    if (state.tab === "waiting") {
      const days = daysSince(row.step_since, now);
      return (
        <span className={cn(days > MATERIALS_WAIT_CLUB_WARN_DAYS && WARN_TEXT)}>{t("row.mobileUnpaid", { days })}</span>
      );
    }
    if (state.tab === "refunds") {
      const days = daysSince(row.cancelled_at ?? row.step_since, now);
      return <span className={cn(days > MATERIALS_LATE_DAYS && WARN_TEXT)}>{t("row.mobileWaiting", { days })}</span>;
    }
    return <StatusBadge estado={row.estado} />;
  };

  return (
    <div className="space-y-4">
      {tabNote}
      <OrdersFilters
        state={state}
        mode={mode}
        multiField={multiField}
        fields={fields}
        clubs={clubs}
        todoCounts={todoCounts}
      />
      {readOnlyNote}

      <section aria-label={t(`tabs.${state.tab === "todo" ? (operate ? "todoOperate" : "todoSupervise") : state.tab}`)}>
        <div ref={tableRef}>
        <DataTableShell>
          {/* ≥md: table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((col, i) => (
                    <TableHead key={col.key} className={cn(i === 0 && "pl-5", col.numeric && "text-right", col.className)}>
                      {col.label}
                    </TableHead>
                  ))}
                  <TableHead className="sticky right-0 z-20 border-l bg-card pr-5 text-right">
                    <span className="sr-only">{t("columns.action")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadFailure ? (
                  <ErrorStateTableRow
                    colSpan={colSpan}
                    kind={loadFailure.kind}
                    {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                    title={errorTitle}
                    retry
                  />
                ) : rows.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={colSpan} className="p-0 whitespace-normal">
                      {empty}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => (
                    <TableRow key={row.id} data-order-id={row.id}>
                      {columns.map((col, i) => (
                        <TableCell
                          key={col.key}
                          // Text wraps so the amount and the action stay in view at laptop widths.
                          className={cn(
                            i === 0 && "pl-5",
                            col.numeric ? "text-right tabular-nums" : "whitespace-normal",
                            col.className,
                          )}
                        >
                          {col.cell(row)}
                        </TableCell>
                      ))}
                      <TableCell className="sticky right-0 z-10 border-l bg-card pr-5 text-right">
                        {actionCell(row)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* <md: two-line rows */}
          <div className="md:hidden">
            {loadFailure ? (
              <ErrorState
                kind={loadFailure.kind}
                {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                title={errorTitle}
                retry
              />
            ) : rows.length === 0 ? (
              empty
            ) : (
              <ul className="divide-y">
                {rows.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={materialOrderHref(row.id)}
                      prefetch={false}
                      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-4 py-3 outline-none focus-visible:bg-muted"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 font-medium">
                        <SectionLogo clubTypeName={row.section.club_type_name} size={14} />
                        <span className="truncate">
                          {row.club.name} · {row.section.club_type_name}
                        </span>
                      </span>
                      <MoneyFormat
                        centavos={state.tab === "refunds" ? (row.paid_centavos ?? row.total_centavos) : row.total_centavos}
                        className="text-right font-medium tabular-nums"
                      />
                      <span className="truncate text-xs text-muted-foreground tabular-nums">{mobileSub(row)}</span>
                      <span className="text-right text-xs text-muted-foreground tabular-nums">{mobileValueSub(row)}</span>
                    </Link>
                    {state.tab === "refunds" && operate && row.refund_pending ? (
                      <div className="px-4 pb-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => setRefund(refundTarget(row))}
                        >
                          <RotateCcw data-icon="inline-start" aria-hidden="true" />
                          {t("actions.refund")}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {showFooter ? (
            <div className="flex flex-col gap-1 border-t px-5 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <span>{t("footer.count", { count: total })}</span>
              {state.tab === "todo" ? <span>{t("footer.lateRule", { days: MATERIALS_LATE_DAYS })}</span> : null}
            </div>
          ) : null}
        </DataTableShell>
        </div>
      </section>

      {paginate ? (
        <DataTablePagination
          page={state.page}
          totalPages={totalPages}
          total={total}
          limit={state.pageSize}
          limitOptions={[...ORDERS_PAGE_SIZES]}
          onPageChange={(page) => go({ page: String(page) })}
          onPageSizeChange={(size) => go({ pageSize: String(size), page: null })}
        />
      ) : null}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{t("notes.panel")}</span>
      </p>

      <RefundDialog
        target={refund}
        onOpenChange={(open) => {
          if (!open) setRefund(null);
        }}
        onDone={onRefundDone}
      />
    </div>
  );
}
