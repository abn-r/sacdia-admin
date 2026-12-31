"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { formatMaterialsMoney } from "@/components/materials/format";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CANCEL_REASON_MIN,
  cancelConsequence,
  REASON_MAX,
} from "@/lib/materials/order-state";
import type { OrdenV2 } from "@/lib/types/materials";

/**
 * «¿Cancelar el pedido …?»: says what cancelling does in this state and asks a
 * reason (10–500 characters). Failures stay inside the dialog.
 */
export function CancelOrderDialog({
  order,
  open,
  onOpenChange,
  onConfirm,
}: {
  order: OrdenV2;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rejects with a user-facing message when the API refuses. */
  onConfirm: (reason: string) => Promise<void>;
}) {
  const t = useTranslations("materials.order.cancel");
  const reasonId = useId();
  const hintId = useId();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setReason("");
      setTouched(false);
      setError(null);
      setWorking(false);
    }
  }

  const folio = order.folio_referencia ?? order.id.slice(0, 8);
  const consequence = cancelConsequence(order.estado);
  const restoring = order.lines.filter((l) => l.disponibilidad === "disponible" || l.disponibilidad === "parcial").length;
  const trimmed = reason.trim();
  const tooShort = trimmed.length < CANCEL_REASON_MIN;
  const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

  let consequenceText: ReactNode = null;
  if (consequence === "close") consequenceText = t("close");
  if (consequence === "restoreStock") consequenceText = t("restoreStock", { count: restoring });
  if (consequence === "refund") consequenceText = t.rich("refund", { b: bold, total: formatMaterialsMoney(order.total_centavos) });

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    setTouched(true);
    if (tooShort || working) return;
    setWorking(true);
    setError(null);
    try {
      await onConfirm(trimmed);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setWorking(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (working ? undefined : onOpenChange(next))}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title", { folio })}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>{consequenceText}</p>
              <p>{t("seesReason")}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={reasonId}>{t("label")}</Label>
          <Textarea
            id={reasonId}
            value={reason}
            maxLength={REASON_MAX}
            rows={3}
            disabled={working}
            aria-invalid={(touched && tooShort) || undefined}
            aria-describedby={hintId}
            onChange={(e) => setReason(e.target.value)}
          />
          <div id={hintId} className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span className={touched && tooShort ? "text-destructive" : undefined}>
              {touched && tooShort ? t("tooShort") : t("hint")}
            </span>
            <span className="tabular-nums">{t("counter", { count: reason.length, max: REASON_MAX })}</span>
          </div>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={working}>{t("back")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive-solid" loading={working} onClick={confirm}>
            {t("confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
