"use client";

import { useCallback, useEffect, useState } from "react";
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

/** Candidates for the annual enrollment of one section. Skipped when `enabled` is false. */
export function useContinuations(sectionId: number, enabled: boolean): ContinuationsState {
  const [items, setItems] = useState<ContinuationListItem[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [total, setTotal] = useState(0);
  const [toEnroll, setToEnroll] = useState(0);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setFailed(false);
    try {
      const page = await listAllAnnualContinuationsFromClient(sectionId);
      setItems(page.items);
      setTotal(page.total);
      setToEnroll(page.toEnroll);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [sectionId, enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, total, toEnroll, loading, failed, reload };
}
