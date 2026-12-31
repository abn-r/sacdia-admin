"use client";

import { useTranslations } from "next-intl";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_INVENTORY_CONDITION, type InventoryCondition } from "@/lib/api/inventory";

/**
 * Condition of an item. «Bueno» is the normal case and reads as quiet text;
 * Regular and Malo are tinted chips with an icon, so color is never alone.
 */
export function InventoryConditionChip({ condition }: { condition?: InventoryCondition | null }) {
  const t = useTranslations("inventory.condition");
  const value = condition ?? DEFAULT_INVENTORY_CONDITION;
  if (value === "bueno") {
    return (
      <span data-condition="bueno" className="text-muted-foreground">
        {t("bueno")}
      </span>
    );
  }
  const Icon = value === "malo" ? AlertCircle : AlertTriangle;
  return (
    <Badge data-condition={value} variant={value === "malo" ? "soft-destructive" : "soft-warning"}>
      <Icon data-icon="inline-start" aria-hidden="true" />
      {t(value)}
    </Badge>
  );
}
