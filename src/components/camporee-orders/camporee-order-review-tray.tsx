"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, ChevronRight, Inbox, RefreshCw, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { errorStateFromError } from "@/lib/api/error-state";
import { useAuth } from "@/lib/auth/auth-context";
import { canCapability } from "@/lib/auth/screen-catalog";
import {
  getCamporeeOrdersReviewQueue,
  listCamporeeOrders,
  type CamporeeOrder,
} from "@/lib/api/camporee-orders";
import type { CamporeeOrderReviewQueueView } from "@/lib/types/camporee-orders";
import {
  DEFAULT_ORDER_INBOX_VIEW,
  ORDER_INBOX_VIEWS,
  camporeeKeyOf,
  countByView,
  filterInboxOrders,
  parseOrderInboxView,
  pickNextOrderId,
  receivedAt,
  viewForStatus,
  type OrderInboxView,
} from "@/lib/camporee-orders/inbox";
import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import { cn } from "@/lib/utils";
import {
  CamporeeOrderReviewSheet,
  type OrderActionKind,
} from "@/components/camporee-orders/camporee-order-review-sheet";
import { formatCentavos } from "@/components/camporee-orders/camporee-order-format";
import { CAMPOREE_ORDER_STATUS_INTENT } from "@/components/camporee-orders/camporee-order-status";
import { useOrderDirectory } from "@/components/camporee-orders/use-order-directory";

interface CamporeeOrderReviewTrayProps {
  initialOrderId?: string | null;
  initialView?: string | null;
  initialQuery?: string | null;
}

const QUEUE_VIEWS: readonly CamporeeOrderReviewQueueView[] = [
  "review",
  "deliver",
  "awaiting_payment",
  "rejected",
  "closed",
];

async function loadOrders(): Promise<CamporeeOrder[]> {
  try {
    return await listCamporeeOrders();
  } catch (error) {
    // Reviewers without the read permission work every view of the review queue.
    try {
      const pages = await Promise.all(
        QUEUE_VIEWS.map((view) => getCamporeeOrdersReviewQueue(view)),
      );
      return pages.flat();
    } catch {
      throw error;
    }
  }
}

function dayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SACDIA_DISPLAY_TIMEZONE,
  }).format(date);
}

export function CamporeeOrderReviewTray({
  initialOrderId = null,
  initialView = null,
  initialQuery = null,
}: CamporeeOrderReviewTrayProps) {
  const t = useTranslations("camporee_orders");
  const locale = useLocale();
  const { user } = useAuth();
  const canReview = canCapability(user, "campamentos-pedidos-bandeja", "review");
  const canAuthorize = canCapability(user, "campamentos-pedidos-bandeja", "authorize_without_proof");
  const canDeliver = canCapability(user, "campamentos-pedidos-bandeja", "deliver");

  const [orders, setOrders] = useState<CamporeeOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [view, setView] = useState<OrderInboxView>(() =>
    parseOrderInboxView(initialView ?? DEFAULT_ORDER_INBOX_VIEW),
  );
  const [query, setQuery] = useState(initialQuery ?? "");
  const [camporee, setCamporee] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<ReadonlyMap<string, string>>(new Map());
  const deepLink = useRef(initialOrderId);

  const directory = useOrderDirectory();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadOrders();
      setOrders(data);
      const target = deepLink.current
        ? data.find((order) => order.camporee_order_id === deepLink.current)
        : undefined;
      deepLink.current = null;
      if (target) {
        setView(viewForStatus(target.status));
        setSelectedId(target.camporee_order_id);
      }
    } catch (caught) {
      setError(caught);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const syncUrl = (nextView: OrderInboxView, nextQuery: string) => {
    const params = new URLSearchParams(window.location.search);
    if (nextView === DEFAULT_ORDER_INBOX_VIEW) params.delete("view");
    else params.set("view", nextView);
    if (nextQuery.trim()) params.set("q", nextQuery);
    else params.delete("q");
    params.delete("orderId");
    const search = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${search ? `?${search}` : ""}`,
    );
  };

  const counts = useMemo(() => countByView(orders), [orders]);

  const camporeeOptions = useMemo(() => {
    const keys = new Map<string, string>();
    for (const order of orders) {
      const key = camporeeKeyOf(order);
      if (!key || keys.has(key)) continue;
      keys.set(
        key,
        directory.camporeeName(order) ?? t("inbox.camporeeFallback", { id: key.slice(2) }),
      );
    }
    return [...keys.entries()];
  }, [orders, directory, t]);

  const rows = useMemo(
    () =>
      filterInboxOrders(
        orders,
        { view, query, camporee: camporee || null },
        directory.searchText,
      ),
    [orders, view, query, camporee, directory],
  );

  const selected = selectedId
    ? (orders.find((order) => order.camporee_order_id === selectedId) ?? null)
    : null;

  const formatReceived = (iso: string): string => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    const time = new Intl.DateTimeFormat(locale, {
      timeZone: SACDIA_DISPLAY_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
    const day = dayKey(date);
    const now = new Date();
    if (day === dayKey(now)) return t("inbox.today", { time });
    if (day === dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000))) {
      return t("inbox.yesterday", { time });
    }
    return new Intl.DateTimeFormat(locale, {
      timeZone: SACDIA_DISPLAY_TIMEZONE,
      day: "numeric",
      month: "short",
    }).format(date);
  };

  const changeView = (next: OrderInboxView) => {
    setView(next);
    syncUrl(next, query);
  };

  const handleActed = (kind: OrderActionKind, result: CamporeeOrder, reason?: string) => {
    const nextId = pickNextOrderId(rows, result.camporee_order_id);
    setOrders((prev) =>
      prev.map((order) =>
        order.camporee_order_id === result.camporee_order_id ? result : order,
      ),
    );
    if (kind === "reject" && reason) {
      setReasons((prev) => new Map(prev).set(result.camporee_order_id, reason));
    }
    setSelectedId(nextId);
  };

  const renderList = () => {
    if (loading) {
      return (
        <div role="status" aria-label={t("inbox.loading")} className="divide-y">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="size-6 rounded-md" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      );
    }
    if (error) {
      const state = errorStateFromError(error);
      return (
        <ErrorState
          kind={state.kind}
          title={t("inbox.errorTitle")}
          {...(state.detail ? { detail: state.detail } : {})}
          onRetry={() => void load()}
        />
      );
    }
    if (rows.length === 0) {
      const reviewDone = view === "review";
      return (
        <EmptyState
          icon={reviewDone ? CheckCircle2 : Inbox}
          title={reviewDone ? t("inbox.empty.reviewTitle") : t("inbox.empty.otherTitle")}
          description={
            reviewDone ? t("inbox.empty.reviewDescription") : t("inbox.empty.otherDescription")
          }
        />
      );
    }
    return (
      <ul className="divide-y">
        {rows.map((order) => {
          const open = order.camporee_order_id === selectedId;
          const logo = directory.sectionLogo(order);
          const issuer = directory.issuerName(order);
          return (
            <li key={order.camporee_order_id}>
              <button
                type="button"
                aria-current={open || undefined}
                onClick={() => setSelectedId(order.camporee_order_id)}
                className={cn(
                  "grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left outline-none transition-colors",
                  "hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset",
                  "md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto_auto_auto]",
                  open && "bg-muted",
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  {logo ? (
                    <Image src={logo} alt="" width={24} height={24} className="size-6 shrink-0 object-contain" />
                  ) : (
                    <span className="size-6 shrink-0" aria-hidden />
                  )}
                  <span className="min-w-0">
                    <b className="block truncate font-medium text-sm">{directory.clubName(order)}</b>
                    <small className="block truncate text-muted-foreground text-xs tabular-nums">
                      {order.folio_reference} · {t("inbox.articles", { count: order.lines.length })}
                    </small>
                  </span>
                </span>
                <span className="hidden truncate text-muted-foreground text-sm md:block">
                  {issuer ?? ""}
                </span>
                <span className="text-right font-medium text-sm tabular-nums">
                  {formatCentavos(order.total_centavos, order.currency)}
                </span>
                <span className="hidden md:block">
                  <StatusBadge
                    intent={CAMPOREE_ORDER_STATUS_INTENT[order.status] ?? "neutral"}
                    label={t(`status.${order.status}`)}
                    size="sm"
                  />
                </span>
                <span className="hidden text-right text-muted-foreground text-xs tabular-nums md:block">
                  {formatReceived(receivedAt(order))}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t("inbox.viewLabel")} className="flex flex-wrap gap-1.5">
          {ORDER_INBOX_VIEWS.map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => changeView(id)}
              className={cn(
                "inline-flex h-[1.875rem] items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 font-medium text-xs transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                view === id
                  ? "border-transparent bg-primary-soft text-primary-soft-foreground"
                  : "border-border bg-card text-foreground hover:bg-accent",
              )}
            >
              {t(`inbox.views.${id}`)}
              <span className="font-normal tabular-nums opacity-75">{counts[id]}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {camporeeOptions.length > 1 ? (
            <NativeSelect
              aria-label={t("inbox.camporeeFilter")}
              className="w-48"
              value={camporee}
              onChange={(event) => setCamporee(event.target.value)}
            >
              <option value="">{t("inbox.allCamporees")}</option>
              {camporeeOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          ) : null}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label={t("inbox.searchLabel")}
              className="w-64 pl-9"
              value={query}
              placeholder={t("inbox.searchPlaceholder")}
              onChange={(event) => {
                setQuery(event.target.value);
                syncUrl(view, event.target.value);
              }}
            />
          </div>
          <Button
            loading={loading}
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("tray.refresh")}
            title={t("tray.refresh")}
            onClick={() => void load()}
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {!loading && !error && rows.length > 0 ? (
          <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto_auto_auto] gap-x-4 border-b bg-muted/40 px-4 py-2 font-medium text-muted-foreground text-xs md:grid">
            <span>{t("inbox.cols.order")}</span>
            <span>{t("inbox.cols.issuedBy")}</span>
            <span className="text-right">{t("tray.colTotal")}</span>
            <span className="min-w-28">{t("tray.colStatus")}</span>
            <span className="min-w-16 text-right">{t("inbox.cols.received")}</span>
            <span className="w-4" />
          </div>
        ) : null}
        {renderList()}
      </div>

      <CamporeeOrderReviewSheet
        order={selected}
        directory={directory}
        canReview={canReview}
        canAuthorize={canAuthorize}
        canDeliver={canDeliver}
        hasNext={rows.length > 1}
        rejectReason={selected ? (reasons.get(selected.camporee_order_id) ?? null) : null}
        onClose={() => setSelectedId(null)}
        onActed={handleActed}
      />
    </div>
  );
}
