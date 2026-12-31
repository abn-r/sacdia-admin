"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Filters, view and sheets of Recursos live in the URL but are written in
 * place with the history API, so the list keeps what it loaded and the server
 * page does not render again. `useSearchParams` follows these writes.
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
