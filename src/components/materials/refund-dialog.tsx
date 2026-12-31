"use client";

import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { markRefundDone } from "@/lib/api/materials";
import { formatMaterialsMoney } from "./format";
import { useMaterialsErrorMessage } from "./use-materials-error";

export type RefundTarget = {
  orderId: string;
  folio: string;
  amountCentavos: number;
  clubName: string;
  sectionName: string;
};

/**
 * D5: «Marcar devolución hecha». The refund happens outside the system; this
 * records the date and who. On failure the dialog stays open with the reason.
 */
export function RefundDialog({
  target,
  onOpenChange,
  onDone,
}: {
  target: RefundTarget | null;
  onOpenChange: (open: boolean) => void;
  /** Runs after the API answered OK (refetch, toast, focus). */
  onDone: (target: RefundTarget) => void | Promise<void>;
}) {
  const t = useTranslations("materials.orders.refund");
  const errors = useMaterialsErrorMessage();
  const amount = target ? formatMaterialsMoney(target.amountCentavos) : "";

  async function confirm() {
    if (!target) return;
    try {
      await markRefundDone(target.orderId);
    } catch (error) {
      throw new Error(errors.fromError(error, "refund").message);
    }
    await onDone(target);
  }

  return (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={onOpenChange}
      title={target ? t("title", { folio: target.folio }) : ""}
      description={
        target
          ? t("description", { amount, club: target.clubName, section: target.sectionName })
          : ""
      }
      confirmLabel={t("confirm")}
      cancelLabel={t("back")}
      onConfirm={confirm}
    />
  );
}
