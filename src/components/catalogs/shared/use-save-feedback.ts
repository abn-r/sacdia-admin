"use client";

import * as React from "react";

import { useLocale } from "next-intl";
import { toast } from "sonner";

import { useCatalogWords, useStatusT } from "./catalog-i18n";

type SaveState = { ok?: boolean; error?: string };

/**
 * Feedback of a catalog form dialog: one toast per result, worded with the
 * entity («Distrito creado», «Unión actualizada»), then `onSuccess`.
 *
 * It runs once per action result. An effect keyed on the callbacks would fire
 * again every time the parent re-renders with a new `onOpenChange` while the
 * old result is still `ok` (a second «creado» toast, or one on the next open).
 */
export function useSaveFeedback({
  state,
  mode,
  slug,
  singular,
  onSuccess,
}: {
  state: SaveState;
  mode: "create" | "edit";
  /** Key of `catalogs.words.<slug>`. */
  slug: string;
  /** Fallback singular when the catalog has no words entry. */
  singular: string;
  onSuccess: () => void;
}) {
  const locale = useLocale();
  const words = useCatalogWords(slug, { one: singular, many: `s` });
  const status = useStatusT();

  const latest = React.useRef({ mode, words, status, locale, onSuccess });
  React.useEffect(() => {
    latest.current = { mode, words, status, locale, onSuccess };
  });

  const handled = React.useRef(state);
  React.useEffect(() => {
    if (handled.current === state) return;
    handled.current = state;
    const current = latest.current;
    if (state.ok) {
      const one = current.words.one || singular;
      const name = one.charAt(0).toLocaleUpperCase(current.locale) + one.slice(1);
      toast.success(
        current.status(current.mode === "create" ? "createdToast" : "updatedToast", {
          name,
          gender: current.words.gender,
        }),
      );
      current.onSuccess();
    } else if (state.error) {
      toast.error(state.error);
    }
    // `singular` is a constant label of the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}
