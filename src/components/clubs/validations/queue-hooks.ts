"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
  getEvidenceDetail,
  getEvidenceHistory,
  getEvidencePending,
  getEvidenceResolved,
  getEvidenceSummary,
  type EvidenceType,
} from "@/lib/api/evidence-review";
import { getHonorInstructorProposals } from "@/lib/api/honor-instructor-proposals";

import { toQueueFilters, type QueueParams } from "./queue-model";

/** Every query of this screen lives under one key so a decision reloads counts, lists and details together. */
export const REVIEW_QUEUE_KEY = ["evidence-review"] as const;

export function useReviewSummary() {
  return useQuery({
    queryKey: [...REVIEW_QUEUE_KEY, "summary"],
    queryFn: getEvidenceSummary,
    placeholderData: keepPreviousData,
  });
}

export function usePendingQueue(type: EvidenceType, params: QueueParams, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: [...REVIEW_QUEUE_KEY, "pending", type, params],
    queryFn: () => getEvidencePending(type, params.page, params.limit, toQueueFilters(params)),
    placeholderData: keepPreviousData,
  });
}

export function useProposalsQueue(params: QueueParams, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: [...REVIEW_QUEUE_KEY, "proposals", params.q, params.page, params.limit],
    queryFn: () =>
      getHonorInstructorProposals({
        status: "PENDING",
        page: params.page,
        limit: params.limit,
        ...(params.q ? { q: params.q } : {}),
      }),
    placeholderData: keepPreviousData,
  });
}

export function useResolvedQueue(params: QueueParams, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: [...REVIEW_QUEUE_KEY, "resolved", params],
    queryFn: () => getEvidenceResolved(params.page, params.limit, toQueueFilters(params)),
    placeholderData: keepPreviousData,
  });
}

/** The backend signs file URLs for 300 s, so the detail is never served stale and is refetched before they expire. */
export const EVIDENCE_DETAIL_REFETCH_MS = 4 * 60_000;

export function useEvidenceDetail(type: EvidenceType, id: number, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...REVIEW_QUEUE_KEY, "detail", type, id],
    queryFn: () => getEvidenceDetail(type, id),
    staleTime: 0,
    refetchInterval: enabled ? EVIDENCE_DETAIL_REFETCH_MS : false,
  });
}

export function useEvidenceHistory(type: EvidenceType, id: number, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...REVIEW_QUEUE_KEY, "history", type, id],
    queryFn: () => getEvidenceHistory(type, id),
  });
}

/** Reloads counts, lists, details and histories (after a decision) and the sidebar badges. */
export function useRefreshReview(onServerRefresh?: () => void) {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: REVIEW_QUEUE_KEY });
    onServerRefresh?.();
  }, [onServerRefresh, queryClient]);
}
