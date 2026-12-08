"use client";

import { useCallback, useMemo } from "react";

export type QueueNavigation = {
  hasPrev: boolean;
  hasNext: boolean;
  prev: () => void;
  next: () => void;
  /** Position of the open item, 1-based, and the length of the visible list. */
  position: { index: number; total: number } | null;
  /**
   * Call after a decision: opens the item that followed (or preceded) the
   * decided one in the visible list, or closes the sheet when none is left.
   * Captures the neighbour before the list refreshes.
   */
  advance: () => void;
};

/**
 * Previous/next over the rows the table shows right now (after tab, filters
 * and order), so the sheet walks the queue in the same order as the list.
 */
export function useQueueNavigation(
  orderedIds: readonly string[],
  selectedId: string | null,
  select: (id: string | null) => void,
): QueueNavigation {
  const index = selectedId === null ? -1 : orderedIds.indexOf(selectedId);

  const prev = useCallback(() => {
    if (index > 0) select(orderedIds[index - 1]);
  }, [index, orderedIds, select]);

  const next = useCallback(() => {
    if (index >= 0 && index < orderedIds.length - 1) select(orderedIds[index + 1]);
  }, [index, orderedIds, select]);

  const neighbour = index < 0 ? null : (orderedIds[index + 1] ?? orderedIds[index - 1] ?? null);
  const advance = useCallback(() => select(neighbour), [neighbour, select]);

  return useMemo(
    () => ({
      hasPrev: index > 0,
      hasNext: index >= 0 && index < orderedIds.length - 1,
      prev,
      next,
      position: index < 0 ? null : { index: index + 1, total: orderedIds.length },
      advance,
    }),
    [advance, index, next, orderedIds.length, prev],
  );
}
