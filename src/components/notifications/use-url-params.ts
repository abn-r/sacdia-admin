"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Sheets and filters of Notificaciones live in the URL (`?send=`, `?auto=`,
 * `?notice=`, filters) but are written in place with the history API, so the
 * list keeps its loaded days and the server page does not render again.
 * `useSearchParams` follows these writes (Next.js syncs `history.*State`).
 */
export function useUrlParams() {
  const params = useSearchParams();

  const write = useCallback(
    (updates: Record<string, string | null>, mode: "push" | "replace" = "replace") => {
      const url = new URL(window.location.href);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") url.searchParams.delete(key);
        else url.searchParams.set(key, value);
      }
      if (mode === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [],
  );

  return { params, write };
}
