"use client";

import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, Repeat, XCircle } from "lucide-react";

import type { CoverageMark } from "@/lib/api/insurance-coverage";
import { cn } from "@/lib/utils";

/**
 * Words of a «Qué pide» mark. `scope` changes only the rejected-proof text:
 * a club says «Comprobante rechazado», a field counts them.
 */
export function useCoverageMarkText() {
  const t = useTranslations("insurance_coverage.mark");
  const format = useFormatter();
  return (mark: CoverageMark, scope: "club" | "field" = "club"): string => {
    switch (mark.kind) {
      case "no_price":
        return mark.types.length > 0
          ? t("noPriceTypes", {
              types: format.list(mark.types, { type: "conjunction" }),
            })
          : t("noPrice");
      case "no_instructions":
        return t("noInstructions");
      case "proof_rejected":
        return scope === "field"
          ? t("proofRejectedCount", { count: mark.count })
          : t("proofRejected");
      case "nobody_covered":
        return t("nobodyCovered");
      case "free_unused":
        return t("freeUnused", { count: mark.count });
    }
  };
}

const TONE = {
  warning: { icon: AlertTriangle, className: "text-warning" },
  error: { icon: XCircle, className: "text-destructive" },
  info: { icon: Repeat, className: "text-info" },
} as const;

/** One exception of a club or field row: icon and words in the tone of the exception. */
export function CoverageMarkLabel({
  mark,
  scope = "club",
  className,
}: {
  mark: CoverageMark | null;
  scope?: "club" | "field";
  className?: string;
}) {
  const text = useCoverageMarkText();
  if (!mark) return null;
  const tone = TONE[mark.tone];
  const Icon = tone.icon;
  return (
    <span
      data-mark={mark.kind}
      className={cn(
        "inline-flex items-center gap-1.5 font-medium text-xs leading-4",
        tone.className,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span>{text(mark, scope)}</span>
    </span>
  );
}
