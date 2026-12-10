"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getPaymentOrdersQueue,
  type PaymentOrderPurpose,
  type PaymentOrderQueueResult,
} from "@/lib/api/field-payment-orders";
import { SERVER_TAB, type PaymentOrderQueueTab } from "@/lib/payment-orders/queue";

export interface PaymentOrdersQuery {
  tab: PaymentOrderQueueTab;
  purpose: PaymentOrderPurpose | "ALL";
  /** 0 = every club. */
  clubId: number;
  /** Already debounced. */
  search: string;
  page: number;
  limit: number;
}

export interface PaymentOrdersFinding {
  /** Proofs waiting for review, ignoring tab and filters. */
  pending: number;
  /** Days the oldest one has waited. */
  oldestDays: number | null;
}

export interface PaymentOrdersData {
  /** Last good response: viewer, tab counts, the page of rows and its meta. */
  result: PaymentOrderQueueResult | null;
  /** The finding of the header; null while unknown or when it failed. */
  finding: PaymentOrdersFinding | null;
  /** First load in flight and nothing to show yet. */
  loading: boolean;
  /** A request for new params (page, tab, filters) is in flight over older rows. */
  fetching: boolean;
  /** The load failed and there is nothing valid to show: render an error, not an empty list. */
  error: unknown;
  /** A reload of the same params failed while its rows are still on screen. */
  stale: boolean;
  /** When the data on screen was fetched. */
  updatedAt: Date | null;
  reload: () => Promise<void>;
}

function keyOf(query: PaymentOrdersQuery) {
  return `${query.tab}|${query.purpose}|${query.clubId}|${query.search}|${query.page}|${query.limit}`;
}

/**
 * The payment-orders queue as the server serves it: the tab, the purpose
 * filter, the search and the page are all request params, and the counts of
 * the tabs come back in every response. A second small request (the oldest
 * proof under review, no filters) feeds the finding of the page header.
 */
export function usePaymentOrdersData(
  enabled: boolean,
  query: PaymentOrdersQuery,
): PaymentOrdersData {
  const [result, setResult] = useState<PaymentOrderQueueResult | null>(null);
  const [finding, setFinding] = useState<PaymentOrdersFinding | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [stale, setStale] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const requestId = useRef(0);
  const loadedKey = useRef<string | null>(null);
  const reloadWaiters = useRef<Array<() => void>>([]);

  const key = keyOf(query);
  const { tab, purpose, clubId, search, page, limit } = query;

  useEffect(() => {
    if (!enabled) return;
    const id = ++requestId.current;
    let cancelled = false;
    // Data fetching: state is set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFetching(true);

    getPaymentOrdersQueue({
      tab: SERVER_TAB[tab],
      ...(purpose === "ALL" ? {} : { purpose }),
      ...(clubId > 0 ? { club_id: clubId } : {}),
      ...(search ? { search } : {}),
      page,
      limit,
    })
      .then((next) => {
        if (cancelled || id !== requestId.current) return;
        setResult(next);
        setError(null);
        setStale(false);
        setUpdatedAt(new Date());
        loadedKey.current = key;
      })
      .catch((reason: unknown) => {
        if (cancelled || id !== requestId.current) return;
        if (loadedKey.current === key) {
          // Same params as the rows on screen: keep them and say they are old.
          setStale(true);
        } else {
          loadedKey.current = null;
          setError(reason);
        }
      })
      .finally(() => {
        if (cancelled || id !== requestId.current) return;
        setLoading(false);
        setFetching(false);
        const waiters = reloadWaiters.current;
        reloadWaiters.current = [];
        for (const done of waiters) done();
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, key, tab, purpose, clubId, search, page, limit, reloadToken]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getPaymentOrdersQueue({ tab: "to_review", limit: 1 })
      .then((next) => {
        if (cancelled) return;
        const oldest = next.items[0];
        setFinding({
          pending: next.counts.to_review,
          oldestDays: oldest ? oldest.waiting_days : null,
        });
      })
      .catch(() => {
        // The header finding is a nicety: without it the page just says less.
        if (!cancelled) setFinding(null);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, reloadToken]);

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        reloadWaiters.current.push(resolve);
        setReloadToken((token) => token + 1);
      }),
    [],
  );

  return { result, finding, loading, fetching, error, stale, updatedAt, reload };
}
