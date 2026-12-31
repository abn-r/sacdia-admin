"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { NO_FILTERS, type BoardFilters, type ListSort } from "@/lib/activities/board";

/**
 * Filters and table order of the «Actividades» list. They live above the
 * Suspense boundary that reloads the rows, so changing the period, the section
 * or the view keeps them (the mockup keeps them for the whole visit).
 */
type BoardState = {
  filters: BoardFilters;
  setFilters: (patch: Partial<BoardFilters>) => void;
  clearFilters: () => void;
  sort: ListSort;
  setSort: (sort: ListSort) => void;
  /** Section blocks folded by the user (only when every section is shown). */
  collapsed: ReadonlySet<number>;
  toggleCollapsed: (sectionId: number) => void;
};

const BoardStateContext = createContext<BoardState | null>(null);

export function ActivitiesBoardStateProvider({ children }: { children: ReactNode }) {
  const [filters, setFiltersState] = useState<BoardFilters>(NO_FILTERS);
  const [sort, setSort] = useState<ListSort>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(() => new Set());

  const setFilters = useCallback((patch: Partial<BoardFilters>) => {
    setFiltersState((current) => ({ ...current, ...patch }));
    // Turning on «Falta pasar lista» opens every block, so no missing roll stays hidden.
    if (patch.missingOnly) setCollapsed(new Set());
  }, []);
  const clearFilters = useCallback(() => setFiltersState(NO_FILTERS), []);
  const toggleCollapsed = useCallback((sectionId: number) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ filters, setFilters, clearFilters, sort, setSort, collapsed, toggleCollapsed }),
    [filters, setFilters, clearFilters, sort, collapsed, toggleCollapsed],
  );
  return <BoardStateContext.Provider value={value}>{children}</BoardStateContext.Provider>;
}

/** Works without the provider too (tests, a board rendered alone): the state is then local. */
export function useBoardState(): BoardState {
  const shared = useContext(BoardStateContext);
  const [filters, setFiltersState] = useState<BoardFilters>(NO_FILTERS);
  const [sort, setSort] = useState<ListSort>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(() => new Set());
  const local = useMemo<BoardState>(
    () => ({
      filters,
      setFilters: (patch) => {
        setFiltersState((current) => ({ ...current, ...patch }));
        if (patch.missingOnly) setCollapsed(new Set());
      },
      clearFilters: () => setFiltersState(NO_FILTERS),
      sort,
      setSort,
      collapsed,
      toggleCollapsed: (sectionId) =>
        setCollapsed((current) => {
          const next = new Set(current);
          if (next.has(sectionId)) next.delete(sectionId);
          else next.add(sectionId);
          return next;
        }),
    }),
    [filters, sort, collapsed],
  );
  return shared ?? local;
}
