"use client";

import * as React from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { CatalogConflict } from "@/lib/catalogs/conflict";
import { isInUseCode } from "@/lib/catalogs/conflict";

import { useStatusT, type CatalogWords } from "./catalog-i18n";
import { CatalogBlockedDialog, CatalogDeactivateDialog } from "./catalog-status-dialogs";

/** What every status server action answers (`ok` for the per-entity ones, `success` for the form ones). */
export type CatalogStatusResult = {
  ok?: boolean;
  success?: boolean;
  error?: string;
  conflict?: CatalogConflict | undefined;
};

export type CatalogStatusFlowOptions<T> = {
  words: CatalogWords;
  nameOf: (item: T) => string;
  /** Deactivates the row (DELETE). */
  deactivate: (item: T) => Promise<CatalogStatusResult>;
  /** Reactivates the row (PATCH { active: true }). */
  reactivate: (item: T) => Promise<CatalogStatusResult>;
  /** Link to the child catalog filtered by this row; the blocked dialog offers it when set. */
  viewKidsHref?: ((item: T) => string | null) | undefined;
  /** Label of that link, e.g. «Ver módulos». */
  viewKidsLabel?: string | undefined;
  /** Runs after a status change went through; defaults to refreshing the route. */
  onChanged?: (() => void) | undefined;
};

type BlockedState<T> = { item: T; count: number | undefined };

/**
 * The deactivate / reactivate flow every catalog list shares: the confirm
 * dialog, the call, the toast, and the «No se puede desactivar» dialog with the
 * dependants count when the API answers with an in-use guard (409).
 */
export function useCatalogStatusFlow<T>({
  words,
  nameOf,
  deactivate,
  reactivate,
  viewKidsHref,
  viewKidsLabel,
  onChanged,
}: CatalogStatusFlowOptions<T>) {
  const t = useStatusT();
  const router = useRouter();
  const [target, setTarget] = React.useState<T | null>(null);
  const [blocked, setBlocked] = React.useState<BlockedState<T> | null>(null);
  const [pending, setPending] = React.useState(false);

  const changed = React.useCallback(() => {
    if (onChanged) onChanged();
    else router.refresh();
  }, [onChanged, router]);

  const ask = React.useCallback((item: T) => setTarget(item), []);

  const confirm = React.useCallback(async () => {
    if (!target) return;
    const item = target;
    setPending(true);
    const result = await deactivate(item);
    setPending(false);
    setTarget(null);
    if (result.ok || result.success) {
      toast.success(t("deactivatedToast", { name: nameOf(item), gender: words.gender }));
      changed();
      return;
    }
    if (result.conflict && isInUseCode(result.conflict.code)) {
      setBlocked({ item, count: result.conflict.count });
      return;
    }
    toast.error(result.error ?? "");
  }, [changed, deactivate, nameOf, t, target, words.gender]);

  const restore = React.useCallback(
    async (item: T) => {
      setPending(true);
      const result = await reactivate(item);
      setPending(false);
      if (result.ok || result.success) {
        toast.success(t("reactivatedToast", { name: nameOf(item), gender: words.gender }));
        changed();
        return;
      }
      toast.error(result.error ?? "");
    },
    [changed, nameOf, reactivate, t, words.gender],
  );

  const kidsHref = blocked && viewKidsHref ? viewKidsHref(blocked.item) : null;

  const dialogs = (
    <>
      {target ? (
        <CatalogDeactivateDialog
          open
          pending={pending}
          title={t("deactivateTitle", { name: nameOf(target) })}
          effect={words.effect}
          keep={t("effectKeep")}
          hint={t("reactivateHint", { gender: words.gender })}
          confirmLabel={t("deactivateConfirm")}
          pendingLabel={t("deactivating")}
          cancelLabel={t("cancel")}
          onConfirm={() => void confirm()}
          onCancel={() => setTarget(null)}
        />
      ) : null}
      {blocked ? (
        <CatalogBlockedDialog
          open
          title={t("blockedTitle", { name: nameOf(blocked.item) })}
          message={words.blocked(blocked.count)}
          closeLabel={t("understood")}
          viewKids={kidsHref && viewKidsLabel ? { label: viewKidsLabel, href: kidsHref } : undefined}
          onClose={() => setBlocked(null)}
        />
      ) : null}
    </>
  );

  return { ask, reactivate: restore, pending, dialogs };
}
