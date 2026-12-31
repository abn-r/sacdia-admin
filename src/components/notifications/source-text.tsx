"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { sourceMessageKey } from "@/lib/notifications/display";

export type SourceText = { label: string; when: string | null; to: string | null };

/** Words of an automatic source (`activities:created` → «Actividad nueva»). Unknown ones fall back to the sample title. */
export function useSourceText() {
  const t = useTranslations("notifications.sources");
  return useCallback(
    (source: string, fallback: string): SourceText => {
      const key = sourceMessageKey(source);
      const label = `${key}.label` as Parameters<typeof t.has>[0];
      if (!t.has(label)) return { label: fallback || source, when: null, to: null };
      return {
        label: t(label as Parameters<typeof t>[0]),
        when: t(`${key}.when` as Parameters<typeof t>[0]),
        to: t(`${key}.to` as Parameters<typeof t>[0]),
      };
    },
    [t],
  );
}

/** Category name, or the raw id when the catalog does not know it. */
export function useCategoryName() {
  const t = useTranslations("notifications.categories");
  return useCallback(
    (id: string | null | undefined): string => {
      if (!id) return "";
      const key = `${id}.name` as Parameters<typeof t.has>[0];
      return t.has(key) ? t(key as Parameters<typeof t>[0]) : id;
    },
    [t],
  );
}

export function useCategoryDescription() {
  const t = useTranslations("notifications.categories");
  return useCallback(
    (id: string): string | null => {
      const key = `${id}.description` as Parameters<typeof t.has>[0];
      return t.has(key) ? t(key as Parameters<typeof t>[0]) : null;
    },
    [t],
  );
}
