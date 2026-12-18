"use client";

import Link from "next/link";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export type CatalogDeactivateDialogProps = {
  title: string;
  /** What stops being offered. */
  effect: string;
  /** «Lo que ya lo usa no cambia.» */
  keep: string;
  /** «Puedes reactivarlo desde Inactivos.» */
  hint: string;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel: string;
  open: boolean;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** «¿Desactivar X?»: what stops being offered, that existing uses stay, and how to undo it. */
export function CatalogDeactivateDialog({
  title,
  effect,
  keep,
  hint,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  open,
  pending,
  onConfirm,
  onCancel,
}: CatalogDeactivateDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>
                {effect} {keep}
              </p>
              <p className="text-muted-foreground">{hint}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive-solid"
            loading={pending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {pending ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export type CatalogBlockedDialogProps = {
  title: string;
  message: string;
  closeLabel: string;
  /** A way to see what blocks it: a link to the child catalog or an in-page action. */
  viewKids?: { label: string; href?: string; onClick?: () => void } | undefined;
  open: boolean;
  onClose: () => void;
};

/** «No se puede desactivar X»: how many dependants hold it, with a way to see them. */
export function CatalogBlockedDialog({ title, message, closeLabel, viewKids, open, onClose }: CatalogBlockedDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {viewKids?.href ? (
            <Button asChild variant="link">
              <Link href={viewKids.href}>{viewKids.label}</Link>
            </Button>
          ) : viewKids?.onClick ? (
            <Button type="button" variant="link" onClick={viewKids.onClick}>
              {viewKids.label}
            </Button>
          ) : null}
          <AlertDialogCancel>{closeLabel}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
