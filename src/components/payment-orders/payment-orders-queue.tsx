"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Inbox, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { WaitAge } from "@/components/payment-orders/wait-age";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ExceptionStatus } from "@/components/shared/exception-status";
import { formatCentavos } from "@/components/payment-orders/format";
import { ORDER_STATUS_INTENT } from "@/components/payment-orders/order-status";
import { errorStateFromError } from "@/lib/api/error-state";
import type {
  PaymentOrderPurpose,
  PaymentOrderQueueClub,
  PaymentOrderQueueItem,
  PaymentOrderQueueMeta,
  PaymentOrderQueueViewer,
  PaymentOrderStatus,
} from "@/lib/api/field-payment-orders";
import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import {
  LONG_WAIT_DAYS,
  countLongWaits,
  orderTiming,
  type PaymentOrderQueueTab,
} from "@/lib/payment-orders/queue";
import { cn } from "@/lib/utils";

export const PAGE_SIZE_OPTIONS = [20, 50, 100];

const HEAD_CLASS = "h-9 px-3 text-xs font-medium text-muted-foreground";
const CELL = "px-3 py-2.5 align-middle text-sm";

interface PaymentOrdersQueueProps {
  tab: PaymentOrderQueueTab;
  items: readonly PaymentOrderQueueItem[];
  viewer: PaymentOrderQueueViewer;
  meta: PaymentOrderQueueMeta;
  /** First load in flight and no rows yet. */
  loading: boolean;
  /** New params requested over the rows on screen. */
  fetching: boolean;
  /** When the rows on screen were loaded: countdowns are measured from it. */
  loadedAt?: Date | null;
  /** Set when the rows cannot be shown: render the error, never an empty list. */
  error: unknown;
  purpose: PaymentOrderPurpose | "ALL";
  /** Clubs the viewer can filter by; the selector hides with fewer than two. */
  clubs: readonly PaymentOrderQueueClub[];
  clubId: number;
  onClubChange: (clubId: number) => void;
  search: string;
  onPurposeChange: (purpose: PaymentOrderPurpose | "ALL") => void;
  onSearchChange: (search: string) => void;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onRetry: () => void;
  onOpen: (orderId: string) => void;
}

/**
 * The dense queue of payment orders: one row per order with its club and
 * section, what it pays for, how much, how long it has waited (or how long it
 * has left) and the one action the viewer has. Search, purpose, tab and page
 * are served by the backend. Below `md` every row becomes a two-line card.
 */
export function PaymentOrdersQueue({
  tab,
  items,
  viewer,
  meta,
  loading,
  fetching,
  error,
  loadedAt,
  purpose,
  clubs,
  clubId,
  onClubChange,
  search,
  onPurposeChange,
  onSearchChange,
  onClearFilters,
  onPageChange,
  onLimitChange,
  onRetry,
  onOpen,
}: PaymentOrdersQueueProps) {
  const t = useTranslations("payment_orders");
  const tq = useTranslations("ops.paymentOrders.queue");
  const format = useFormatter();
  const [mountedAt] = useState(() => Date.now());
  // Rows reload after each decision; a clock fixed at mount would drift from them.
  const now = loadedAt?.getTime() ?? mountedAt;

  const showField = ["all", "division", "union"].includes(viewer.scope.level);
  const showReason = tab === "rejected";
  const showStatus = tab === "all";
  const isFiltered = purpose !== "ALL" || clubId > 0 || search.trim() !== "";
  const longWaits = tab === "review" ? countLongWaits(items) : 0;

  const statusLabels = {
    ISSUED: t("status.ISSUED"),
    PROOF_SUBMITTED: t("status.PROOF_SUBMITTED"),
    APPROVED: t("status.APPROVED"),
    PROOF_REJECTED: t("status.PROOF_REJECTED"),
    CANCELLED: t("status.CANCELLED"),
    EXPIRED: t("status.EXPIRED"),
  } satisfies Record<PaymentOrderStatus, string>;

  const day = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "short",
      timeZone: SACDIA_DISPLAY_TIMEZONE,
    });

  const timeLabel = {
    review: tq("colWait"),
    waiting: tq("colDue"),
    rejected: tq("colDeadline"),
    all: t("tray.colIssued"),
  }[tab];

  const timeCell = (item: PaymentOrderQueueItem) => {
    if (tab === "all") {
      return <span className="tabular-nums">{day(item.created_at)}</span>;
    }
    const timing = orderTiming(item, now);
    return (
      <span className="flex flex-col md:items-end">
        {timing ? <WaitAge timing={timing} /> : <span>—</span>}
        {item.status === "PROOF_REJECTED" && item.last_rejection ? (
          <span className="text-2xs text-muted-foreground tabular-nums">
            {tq("rejectedOn", { date: day(item.last_rejection.rejected_at) })}
          </span>
        ) : null}
      </span>
    );
  };

  const originLabel = (item: PaymentOrderQueueItem) =>
    item.origin?.name ?? "";

  const renderRows = () =>
    items.map((item) => {
      const reviewable = item.status === "PROOF_SUBMITTED" && viewer.can_review;
      const open = () => onOpen(item.field_payment_order_id);
      const details = [
        item.folio_reference,
        item.section.club_type_name,
        t(`purpose.${item.purpose}`),
        showField ? item.local_field.name : null,
        showStatus ? statusLabels[item.status] : null,
      ]
        .filter((part) => part)
        .join(" · ");
      return (
        <TableRow
          key={item.field_payment_order_id}
          className="cursor-pointer hover:bg-muted/30 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-2 max-md:gap-y-1 max-md:px-4 max-md:py-3"
          onClick={open}
          data-testid={`payment-order-row-${item.field_payment_order_id}`}
        >
          <TableCell className={cn(CELL, "whitespace-nowrap max-md:hidden")}>
            <button
              type="button"
              className="rounded-sm font-medium tabular-nums outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={(event) => {
                event.stopPropagation();
                open();
              }}
            >
              {item.folio_reference}
            </button>
          </TableCell>
          <TableCell
            className={cn(
              CELL,
              "min-w-40 max-md:order-1 max-md:min-w-0 max-md:flex-1 max-md:p-0",
            )}
          >
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-1.5">
                <ClubSectionsLogos
                  sections={[{ club_type_name: item.section.club_type_name }]}
                  fixedSlots={false}
                  size={16}
                />
                <span
                  className="min-w-0 truncate font-medium"
                  title={item.club.name}
                >
                  {item.club.name}
                </span>
              </span>
              <span className="truncate text-xs text-muted-foreground max-md:hidden">
                {item.section.club_type_name}
              </span>
            </span>
          </TableCell>
          {showField ? (
            <TableCell
              className={cn(
                CELL,
                // The longest text of the row: let it wrap so the table fits 1440 px.
                "max-w-44 whitespace-normal text-muted-foreground max-md:hidden",
              )}
            >
              {item.local_field.name}
            </TableCell>
          ) : null}
          <TableCell className={cn(CELL, "max-md:hidden")}>
            <span className="flex min-w-0 flex-col">
              <span>{t(`purpose.${item.purpose}`)}</span>
              {originLabel(item) ? (
                <span
                  className="max-w-56 truncate text-xs text-muted-foreground"
                  title={originLabel(item)}
                >
                  {originLabel(item)}
                </span>
              ) : null}
            </span>
          </TableCell>
          <TableCell className={cn(CELL, "text-right tabular-nums max-md:hidden")}>
            {item.beneficiary_count}
          </TableCell>
          <TableCell
            className={cn(
              CELL,
              "text-right font-medium tabular-nums max-md:order-2 max-md:ml-auto max-md:p-0",
            )}
          >
            {formatCentavos(item.total_centavos, item.currency)}
          </TableCell>
          {showReason ? (
            <TableCell className={cn(CELL, "max-md:hidden")}>
              <span
                className="block max-w-64 truncate text-muted-foreground"
                title={item.last_rejection?.reason ?? undefined}
              >
                {item.last_rejection?.reason ?? "—"}
              </span>
            </TableCell>
          ) : null}
          <TableCell
            className={cn(
              CELL,
              "text-right tabular-nums max-md:order-4 max-md:flex-1 max-md:p-0 max-md:text-left",
            )}
          >
            {timeCell(item)}
          </TableCell>
          {showStatus ? (
            <TableCell className={cn(CELL, "max-md:hidden")}>
              {item.status === "APPROVED" ? (
                <span className="text-muted-foreground">
                  {statusLabels.APPROVED}
                </span>
              ) : (
                <ExceptionStatus
                  value={item.status}
                  normal={["APPROVED"]}
                  labels={statusLabels}
                  intents={ORDER_STATUS_INTENT}
                />
              )}
            </TableCell>
          ) : null}
          <TableCell
            className={cn(CELL, "text-right max-md:order-5 max-md:p-0")}
          >
            <Button
              type="button"
              size="sm"
              variant={reviewable ? "outline" : "ghost"}
              aria-label={`${reviewable ? t("tray.openDetail") : tq("view")} ${item.folio_reference}`}
              onClick={(event) => {
                event.stopPropagation();
                open();
              }}
            >
              {reviewable ? t("tray.openDetail") : tq("view")}
            </Button>
          </TableCell>
          {/* Card details (below md only). */}
          <TableCell className="hidden min-w-0 basis-full p-0 text-[13px] text-muted-foreground max-md:order-3 max-md:block">
            <span className="block truncate" title={details}>
              {details}
            </span>
          </TableCell>
        </TableRow>
      );
    });

  const renderContent = () => {
    if (error) {
      const state = errorStateFromError(error);
      return (
        <ErrorState
          kind={state.kind}
          {...(state.detail ? { detail: state.detail } : {})}
          onRetry={onRetry}
        />
      );
    }
    if (loading) {
      return (
        <div
          className="space-y-2 rounded-xl bg-card p-4 shadow-card"
          role="status"
          aria-busy="true"
        >
          <span className="sr-only">{t("tray.loading")}</span>
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      );
    }
    if (meta.total === 0 && items.length === 0) {
      return isFiltered ? (
        <EmptyState
          icon={Search}
          variant="no-results"
          title={tq("noResultsTitle")}
          description={tq("noResultsDescription")}
        >
          <Button type="button" variant="outline" onClick={onClearFilters}>
            {tq("clearFilters")}
          </Button>
        </EmptyState>
      ) : (
        <EmptyState
          icon={Inbox}
          title={tq(`empty.${tab}.title`)}
          description={tq(`empty.${tab}.description`)}
        />
      );
    }
    const order =
      tab === "review" || tab === "waiting"
        ? tq("footer.oldestFirst")
        : tab === "rejected"
          ? tq("footer.dueFirst")
          : tq("footer.newestFirst");
    return (
      <>
        <DataTableShell
          aria-busy={fetching || undefined}
          className={cn(fetching && "opacity-70 transition-opacity")}
        >
          <TooltipProvider delayDuration={150}>
            <Table className="max-md:block">
              <TableHeader className="max-md:sr-only">
                <TableRow>
                  <TableHead className={HEAD_CLASS}>{t("tray.colFolio")}</TableHead>
                  <TableHead className={HEAD_CLASS}>{tq("colClub")}</TableHead>
                  {showField ? (
                    <TableHead className={HEAD_CLASS}>{t("detail.localField")}</TableHead>
                  ) : null}
                  <TableHead className={HEAD_CLASS}>{t("tray.colPurpose")}</TableHead>
                  <TableHead className={cn(HEAD_CLASS, "text-right")}>
                    {t("tray.colBeneficiaries")}
                  </TableHead>
                  <TableHead className={cn(HEAD_CLASS, "text-right")}>
                    {t("tray.colTotal")}
                  </TableHead>
                  {showReason ? (
                    <TableHead className={HEAD_CLASS}>{tq("colReason")}</TableHead>
                  ) : null}
                  <TableHead className={cn(HEAD_CLASS, "text-right")}>
                    {timeLabel}
                  </TableHead>
                  {showStatus ? (
                    <TableHead className={HEAD_CLASS}>{t("tray.colStatus")}</TableHead>
                  ) : null}
                  <TableHead className={HEAD_CLASS}>
                    <span className="sr-only">{tq("colActions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="max-md:block">{renderRows()}</TableBody>
            </Table>
          </TooltipProvider>
          <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t px-4 py-2.5 text-xs text-muted-foreground">
            <span>
              {tq("footer.count", { count: meta.total })}
              {order}
              {longWaits > 0
                ? ` · ${tq("footer.longWaits", { count: longWaits, days: LONG_WAIT_DAYS })}`
                : ""}
            </span>
            <span className="max-md:hidden">{tq("footer.openHint")}</span>
          </p>
        </DataTableShell>
        {meta.totalPages > 1 ? (
        <DataTablePagination
          page={meta.page}
          totalPages={Math.max(1, meta.totalPages)}
          total={meta.total}
          limit={meta.limit}
          limitOptions={PAGE_SIZE_OPTIONS}
          onPageChange={onPageChange}
          onPageSizeChange={onLimitChange}
        />
        ) : null}
      </>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-[200px] max-sm:w-full">
          <NativeSelect
            id="payment-orders-purpose-filter"
            aria-label={t("tray.filterPurpose")}
            className="w-full"
            value={purpose}
            onChange={(event) =>
              onPurposeChange(event.target.value as PaymentOrderPurpose | "ALL")
            }
          >
            <option value="ALL">{tq("allPurposes")}</option>
            <option value="INSURANCE">{t("purpose.INSURANCE")}</option>
            <option value="CAMPOREE">{t("purpose.CAMPOREE")}</option>
          </NativeSelect>
        </div>
        {clubs.length > 1 ? (
          <div className="w-[220px] max-sm:w-full">
            <NativeSelect
              id="payment-orders-club-filter"
              aria-label={tq("clubFilter")}
              className="w-full"
              value={String(clubId)}
              onChange={(event) => onClubChange(Number(event.target.value))}
            >
              <option value="0">{tq("allClubs")}</option>
              {clubs.map((club) => (
                <option key={club.club_id} value={String(club.club_id)}>
                  {club.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        ) : null}
        <div className="w-[280px] max-sm:w-full">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="payment-orders-search"
              type="search"
              aria-label={tq("search")}
              className="pl-9"
              value={search}
              maxLength={100}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={tq("searchPlaceholder")}
            />
          </div>
        </div>
      </div>
      {renderContent()}
    </div>
  );
}
