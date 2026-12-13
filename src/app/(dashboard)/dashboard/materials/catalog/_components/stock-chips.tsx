"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, EyeOff, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CATALOG_PROGRAM_IDS, stockLevel } from "@/lib/materials/catalog-state";

/** «Agotado» (0) or «Pocas» (1..5); nothing when there is enough. */
export function StockLevelChip({ stock }: { stock: number }) {
  const t = useTranslations("materials.catalog.row");
  const level = stockLevel(stock);
  if (level === "agotado") {
    return (
      <Badge variant="soft-destructive">
        <XCircle data-icon="inline-start" aria-hidden="true" />
        {t("out")}
      </Badge>
    );
  }
  if (level === "pocas") {
    return (
      <Badge variant="soft-warning">
        <AlertTriangle data-icon="inline-start" aria-hidden="true" />
        {t("low")}
      </Badge>
    );
  }
  return null;
}

export function InactiveChip() {
  const t = useTranslations("materials.catalog.row");
  return (
    <Badge variant="secondary">
      <EyeOff data-icon="inline-start" aria-hidden="true" />
      {t("inactive")}
    </Badge>
  );
}

/** Program name in the panel language (club types 1–3), else the name the API sends. */
export function useProgramLabel() {
  const t = useTranslations("ops.materials.form.product.programs");
  return (programa: { id: number; label: string }) =>
    (CATALOG_PROGRAM_IDS as readonly number[]).includes(programa.id)
      ? t(String(programa.id) as "1" | "2" | "3")
      : programa.label;
}
