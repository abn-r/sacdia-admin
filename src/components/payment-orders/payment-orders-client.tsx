"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Info } from "lucide-react";

import { InlineNotice } from "@/components/shared/inline-notice";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type { LocalField } from "@/lib/api/geography";

import { PageHeader } from "@/components/shared/page-header";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { UrlTabs, useUrlTab } from "@/components/shared/url-tabs";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { PaymentOrderReviewSheet } from "@/components/payment-orders/payment-order-review-sheet";
import {
  PAGE_SIZE_OPTIONS,
  PaymentOrdersQueue,
} from "@/components/payment-orders/payment-orders-queue";
import { PaymentInstructionsSheet } from "@/components/payment-orders/payment-instructions-sheet";
import { usePaymentOrdersData } from "@/components/payment-orders/use-payment-orders-data";
import { errorStateFromError } from "@/lib/api/error-state";
import { ErrorState } from "@/components/shared/error-state";
import {
  getPaymentOrderConfig,
  type PaymentOrderPurpose,
} from "@/lib/api/field-payment-orders";
import {
  LONG_WAIT_DAYS,
  countsByTab,
  isPaymentOrderTab,
  visiblePaymentOrderTabs,
  type PaymentOrderQueueTab,
  type PaymentOrderTabFlags,
} from "@/lib/payment-orders/queue";
import { cn } from "@/lib/utils";

const SEARCH_DEBOUNCE_MS = 300;

interface PaymentOrdersClientProps {
  tabs: PaymentOrderTabFlags;
  /** Order to open on load (from the `?orderId=` deep link). */
  initialOrderId?: string | null;
  /** `configure_payment_instructions`: shows the «Instrucciones de pago» action. */
  canConfigureInstructions?: boolean;
  /** Actors without a field of their own must name one in the form. */
  requiresLocalFieldId?: boolean;
  localFieldOptions?: LocalField[];
}

/** Placeholder viewer while the first response is in flight: reads only. */
const READ_ONLY_VIEWER = {
  access: "read",
  can_review: false,
  scope: { level: "sections", id: null },
} as const;

export function PaymentOrdersClient({
  tabs,
  initialOrderId = null,
  canConfigureInstructions = false,
  requiresLocalFieldId = false,
  localFieldOptions = [],
}: PaymentOrdersClientProps) {
  const t = useTranslations("payment_orders");
  const tt = useTranslations("ops.paymentOrders");
  const visible = visiblePaymentOrderTabs(tabs);
  const defaultTab = "review";
  const requested = useUrlTab("tab", defaultTab);
  const active =
    isPaymentOrderTab(requested) && visible.includes(requested)
      ? requested
      : defaultTab;
  const queueTab: PaymentOrderQueueTab = active;

  const [instructionsOpen, setInstructionsOpen] = useState(false);
  // The actor's own field has no payment instructions (`GET /payment-orders/config` → 404).
  const [instructionsMissing, setInstructionsMissing] = useState(false);
  useEffect(() => {
    // A field picked in the form has no «own» config to check up front.
    if (!canConfigureInstructions || requiresLocalFieldId) return;
    let cancelled = false;
    getPaymentOrderConfig().then(
      () => {
        if (!cancelled) setInstructionsMissing(false);
      },
      (error: unknown) => {
        if (!cancelled && error instanceof ApiError && error.status === 404) {
          setInstructionsMissing(true);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [canConfigureInstructions, requiresLocalFieldId]);

  const [purpose, setPurpose] = useState<PaymentOrderPurpose | "ALL">("ALL");
  const [clubId, setClubId] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE_OPTIONS[0] ?? 20);
  // The page belongs to the tab and filters it was chosen for; any change of
  // those puts the viewer back on page 1 without an effect.
  const filterKey = `${queueTab}|${purpose}|${clubId}|${search}`;
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;
  const setPage = (next: number) => setPaging({ key: filterKey, page: next });

  useEffect(() => {
    const timer = setTimeout(
      () => setSearch(searchInput.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [searchInput]);

  const data = usePaymentOrdersData(tabs.orders, {
    tab: queueTab,
    purpose,
    clubId,
    search,
    page,
    limit,
  });
  const { result } = data;

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialOrderId,
  );
  // The deep link can change while this client stays mounted.
  const [linkedOrderId, setLinkedOrderId] = useState(initialOrderId);
  if (initialOrderId !== linkedOrderId) {
    setLinkedOrderId(initialOrderId);
    if (initialOrderId) setSelectedOrderId(initialOrderId);
  }

  const items = data.error ? [] : (result?.items ?? []);
  const navigation = useQueueNavigation(
    items.map((item) => item.field_payment_order_id),
    selectedOrderId,
    setSelectedOrderId,
  );

  // Deciding the last row of the last page leaves it empty: step back.
  if (
    result &&
    !data.fetching &&
    !data.error &&
    result.items.length === 0 &&
    result.meta.page === page &&
    page > Math.max(1, result.meta.totalPages)
  ) {
    setPage(Math.max(1, result.meta.totalPages));
  }

  if (visible.length === 0) return null;

  const viewer = result?.viewer ?? READ_ONLY_VIEWER;
  const readOnly = tabs.orders && result !== null && viewer.access === "read";

  const finding = data.finding;
  const description =
    tabs.orders && finding ? (
      finding.pending === 0 ? (
        tt("finding.none")
      ) : (
        <span>
          <b className="font-medium text-foreground">
            {tt(readOnly ? "finding.pendingRead" : "finding.pending", {
              count: finding.pending,
            })}
          </b>
          {finding.oldestDays !== null ? (
            <>
              {" · "}
              <span
                className={cn(
                  finding.oldestDays >= LONG_WAIT_DAYS &&
                    "font-medium text-warning",
                )}
              >
                {tt("finding.oldest", { days: finding.oldestDays })}
              </span>
            </>
          ) : null}
        </span>
      )
    ) : undefined;

  const counts = result ? countsByTab(result.counts) : null;
  const labels: Record<string, string> = {
    review: t("tray.reviewQueue"),
    waiting: tt("tabs.waiting"),
    rejected: tt("tabs.rejected"),
    all: tt("tabs.all"),
  };
  const tabItems = visible.map((id) => ({
    value: id,
    label: labels[id] ?? id,
    ...(counts && (id === "review" || id === "waiting" || id === "rejected")
      ? { count: counts[id] }
      : {}),
  }));

  const clearFilters = () => {
    setPurpose("ALL");
    setClubId(0);
    setSearchInput("");
    setSearch("");
  };

  const renderContent = () => {
    // Nothing to show yet and the first request failed: the tabs cannot be
    // trusted either, so the whole screen body is the error.
    if (data.error && !result) {
      const state = errorStateFromError(data.error);
      return (
        <ErrorState
          kind={state.kind}
          {...(state.detail ? { detail: state.detail } : {})}
          onRetry={() => void data.reload()}
        />
      );
    }
    return (
      <>
        {data.stale && data.updatedAt ? (
          <StaleDataNotice
            at={data.updatedAt}
            onRetry={() => void data.reload()}
          />
        ) : null}
        <PaymentOrdersQueue
          tab={queueTab}
          items={items}
          viewer={viewer}
          meta={
            result?.meta ?? { page: 1, limit, total: 0, totalPages: 0 }
          }
          loading={data.loading}
          fetching={data.fetching}
          error={data.error}
          loadedAt={data.updatedAt}
          purpose={purpose}
          clubs={result?.clubs ?? []}
          clubId={clubId}
          onClubChange={setClubId}
          search={searchInput}
          onPurposeChange={setPurpose}
          onSearchChange={setSearchInput}
          onClearFilters={clearFilters}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
          onRetry={() => void data.reload()}
          onOpen={setSelectedOrderId}
        />
      </>
    );
  };

  const instructionsAction = canConfigureInstructions ? (
    <Button
      type="button"
      variant="outline"
      onClick={() => setInstructionsOpen(true)}
    >
      {t("config.action")}
    </Button>
  ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("page.title")}
        {...(description ? { description } : {})}
        {...(instructionsAction ? { actions: instructionsAction } : {})}
      />
      {canConfigureInstructions && instructionsMissing ? (
        <InlineNotice
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setInstructionsOpen(true)}
            >
              {t("config.action")}
            </Button>
          }
        >
          <p>{t("config.missingNotice")}</p>
        </InlineNotice>
      ) : null}
      <div className="space-y-4">
        {readOnly ? (
          <p className="flex items-start gap-2 text-muted-foreground text-sm">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{tt("readOnly.line")}</span>
          </p>
        ) : null}
        {visible.length > 1 ? (
          <UrlTabs
            tabs={tabItems}
            defaultValue={defaultTab}
            ariaLabel={t("page.title")}
          />
        ) : null}
        {renderContent()}
      </div>
      {canConfigureInstructions ? (
        <PaymentInstructionsSheet
          open={instructionsOpen}
          onOpenChange={setInstructionsOpen}
          requiresLocalFieldId={requiresLocalFieldId}
          localFieldOptions={localFieldOptions}
          onSaved={() => setInstructionsMissing(false)}
        />
      ) : null}
      {tabs.orders ? (
        <PaymentOrderReviewSheet
          orderId={selectedOrderId}
          open={selectedOrderId != null}
          onOpenChange={(open) => {
            if (!open) setSelectedOrderId(null);
          }}
          navigation={navigation}
          onChanged={() => void data.reload()}
        />
      ) : null}
    </div>
  );
}
