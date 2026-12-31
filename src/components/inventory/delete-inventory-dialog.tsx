"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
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
import { deleteInventoryItem } from "@/lib/api/inventory";
import { describeInventoryError } from "@/lib/inventory/errors";

export type DeleteInventoryTarget = {
  inventory_id: number;
  name: string;
  amount: number;
  /** Value of the whole record (value per piece × amount), null without a value. */
  value: number | null;
};

interface DeleteInventoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: DeleteInventoryTarget | null;
  clubName: string;
  sectionName: string;
  /** From the row menu (short text) or from the item sheet (what stops counting). */
  origin?: "row" | "sheet";
  onSuccess: () => void;
}

/** Delete confirmation. The backend deactivates the item; its history stays. */
export function DeleteInventoryDialog({
  open,
  onOpenChange,
  item,
  clubName,
  sectionName,
  origin = "row",
  onSuccess,
}: DeleteInventoryDialogProps) {
  const t = useTranslations("inventory.delete");
  const tErrors = useTranslations("inventory.club.errors");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm(event: React.MouseEvent) {
    event.preventDefault();
    if (!item) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteInventoryItem(item.inventory_id);
      toast.success(t("done", { name: item.name }));
      onOpenChange(false);
      onSuccess();
    } catch (err: unknown) {
      setError(tErrors(describeInventoryError(err)));
    } finally {
      setIsDeleting(false);
    }
  }

  const where = { club: clubName, section: sectionName };
  const title = item ? (origin === "sheet" ? t("sheetTitle", { name: item.name }) : t("title", { name: item.name })) : "";
  let text = "";
  if (item) {
    if (origin === "row") text = t("text", where);
    else if (item.value) {
      text = t("sheetTextValue", {
        ...where,
        pieces: item.amount,
        value: formatMaterialsMoney(Math.round(item.value * 100)),
      });
    } else text = t("sheetText", { ...where, pieces: item.amount });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (isDeleting) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm} disabled={isDeleting} variant="destructive-solid">
            {isDeleting ? t("deleting") : t("confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
