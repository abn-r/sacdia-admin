"use client";

import { useTranslations } from "next-intl";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CatalogBlockedDialog, CatalogDeactivateDialog } from "@/components/catalogs/shared/catalog-status-dialogs";

import type { Level, TerritoryTranslator } from "./territory-model";

/** Level -> key under `catalogs.territory.levels`. */
function levelKey(level: Level) {
  return `levels.${level}` as const;
}

export type DeactivateDialogProps = {
  level: Level;
  name: string;
  open: boolean;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** «¿Desactivar X?»: what stops being offered, and that existing uses stay. */
export function DeactivateDialog({ level, name, open, pending, onConfirm, onCancel }: DeactivateDialogProps) {
  const t = useTranslations("catalogs.territory") as unknown as TerritoryTranslator;
  return (
    <CatalogDeactivateDialog
      open={open}
      pending={pending}
      title={t("deactivateTitle", { name })}
      effect={t(`${levelKey(level)}.effect`)}
      keep={t("effectKeep")}
      hint={t(`${levelKey(level)}.reactivateHint`)}
      confirmLabel={t("deactivateConfirm")}
      pendingLabel={t("deactivating")}
      cancelLabel={t("cancel")}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

export type BlockedDialogProps = {
  level: Level;
  name: string;
  /** Active dependants; undefined when the server refused but the page had no number. */
  count?: number | undefined;
  /** When set, the dialog offers to open the row so its dependants show in the next column. */
  onViewChildren?: (() => void) | undefined;
  open: boolean;
  onClose: () => void;
};

/** «No se puede desactivar X»: how many active dependants hold it, with a way to see them. */
export function BlockedDialog({ level, name, count, onViewChildren, open, onClose }: BlockedDialogProps) {
  const t = useTranslations("catalogs.territory") as unknown as TerritoryTranslator;
  return (
    <CatalogBlockedDialog
      open={open}
      title={t("blockedTitle", { name })}
      message={count !== undefined ? t(`${levelKey(level)}.blocked`, { count }) : t("staleBlocked")}
      closeLabel={t("understood")}
      viewKids={onViewChildren && count ? { label: t(`${levelKey(level)}.viewKids`, { count }), onClick: onViewChildren } : undefined}
      onClose={onClose}
    />
  );
}

export type ParentInactiveDialogProps = {
  level: Level;
  name: string;
  /** Name of the inactive parent; the generic text shows when it is unknown. */
  parentName?: string | undefined;
  open: boolean;
  onClose: () => void;
};

/** «No se puede reactivar X»: its parent is inactive, reactivate that first. */
export function ParentInactiveDialog({ level, name, parentName, open, onClose }: ParentInactiveDialogProps) {
  const t = useTranslations("catalogs.territory") as unknown as TerritoryTranslator;
  const hasParentText = level !== "unions" && parentName;
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("reactivateBlockedTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {hasParentText ? t(`${levelKey(level)}.parentInactive`, { parent: parentName }) : t("parentInactiveGeneric")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("understood")}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
