"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";

type Keyed = { club_section_id: number };

function readOpen(params: URLSearchParams | null): number | undefined {
  const raw = params?.get("open");
  if (!raw || !/^\d{1,9}$/.test(raw)) return undefined;
  const value = Number(raw);
  return value > 0 ? value : undefined;
}

function writeOpen(id: number | undefined, mode: "push" | "replace") {
  const url = new URL(window.location.href);
  if (id) {
    url.searchParams.set("open", String(id));
    url.searchParams.set("view", "attention");
  } else {
    url.searchParams.delete("open");
  }
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

/**
 * The sheet of «Por atender»: its own URL (`open=<sectionId>`, written in
 * place so the page does not reload), and a list that holds still while it
 * is open. A row solved from the sheet keeps its place and shows its new
 * state (the sheet reports it through `remember`).
 */
export function useBoardSheet<R extends Keyed>(live: readonly R[]) {
  const params = useSearchParams();
  const open = readOpen(params);
  const [frozen, setFrozen] = useState<readonly R[] | null>(() => (open ? live : null));
  const [seen, setSeen] = useState<ReadonlyMap<number, R>>(() => new Map());

  // Closed (also through the browser's back): the list follows the server again.
  // Only on the change itself: the render right after `openRow` still has the
  // old search params and must not drop the list it just froze.
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setFrozen(null);
      setSeen(new Map());
    }
  }

  const liveById = new Map(live.map((row) => [row.club_section_id, row]));
  const rows: readonly R[] = open && frozen
    ? frozen.map((row) => seen.get(row.club_section_id) ?? liveById.get(row.club_section_id) ?? row)
    : live;

  const openRow = useCallback(
    (id: number) => {
      if (!open) setFrozen(live);
      writeOpen(id, open ? "replace" : "push");
    },
    [live, open],
  );
  const step = useCallback((id: number) => writeOpen(id, "replace"), []);
  const close = useCallback(() => writeOpen(undefined, "replace"), []);
  const remember = useCallback(
    (row: R) =>
      setSeen((current) => {
        const before = current.get(row.club_section_id);
        if (before && JSON.stringify(before) === JSON.stringify(row)) return current;
        return new Map(current).set(row.club_section_id, row);
      }),
    [],
  );

  const current = open ? rows.find((row) => row.club_section_id === open) : undefined;
  return { open, current, rows, openRow, step, close, remember };
}
