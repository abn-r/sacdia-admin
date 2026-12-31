"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { deactivateAnnualRankingConfig, type AnnualRankingConfig } from "@/lib/api/annual-rankings";

export type AnnualBudgetDeleteDialogProps = {
  config: AnnualRankingConfig | null;
  /** Union or field that owns the budget. */
  scopeName: string;
  clubTypeName: string;
  yearName: string;
  /** Fields whose clubs use this budget today. */
  fieldsUsing: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Says who loses the budget (how many fields) before it goes away. */
export function AnnualBudgetDeleteDialog({
  config,
  scopeName,
  clubTypeName,
  yearName,
  fieldsUsing,
  open,
  onOpenChange,
}: AnnualBudgetDeleteDialogProps) {
  const t = useTranslations("evaluation.progress.annual.config");
  const router = useRouter();

  async function handleConfirm() {
    if (!config) return;
    try {
      await deactivateAnnualRankingConfig(config.annual_ranking_config_id);
    } catch (error) {
      throw new Error(error instanceof Error && error.message ? error.message : t("deleteFailed"));
    }
    toast.success(t("deleted"));
    router.refresh();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      tone="destructive"
      title={t("deleteTitle", { type: clubTypeName, year: yearName })}
      description={t("deleteDescription", {
        scope: scopeName,
        fields: fieldsUsing,
        type: clubTypeName,
        year: yearName,
      })}
      confirmLabel={t("deleteConfirm")}
      onConfirm={handleConfirm}
    />
  );
}
