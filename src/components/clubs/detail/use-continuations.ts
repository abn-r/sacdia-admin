"use client";

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  listAllAnnualContinuationsFromClient,
  type ContinuationListItem,
} from "@/lib/api/annual-continuations";

export type ContinuationsState = {
  items: ContinuationListItem[];
  /** Real count from the API; `items` holds every page already, so they match. */
  total: number;
  /** Only the «not enrolled» candidates: the number the list shows as «Por inscribir». */
  toEnroll: number;
  loading: boolean;
  failed: boolean;
  reload: () => Promise<void>;
};

const NO_ITEMS: ContinuationListItem[] = [];

/** Long enough to go from the board to a section and back without asking again. */
const STALE_MS = 30_000;

/** Candidates for the annual enrollment of one section. Skipped when `enabled` is false. */
export function useContinuations(sectionId: number, enabled: boolean): ContinuationsState {
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["club-section-continuations", sectionId],
    queryFn: () => listAllAnnualContinuationsFromClient(sectionId),
    enabled,
    staleTime: STALE_MS,
  });

  const reload = useCallback(async () => {
    if (enabled) await refetch();
  }, [enabled, refetch]);

  return {
    items: data?.items ?? NO_ITEMS,
    total: data?.total ?? 0,
    toEnroll: data?.toEnroll ?? 0,
    loading: isFetching,
    failed: isError && !isFetching,
    reload,
  };
}
