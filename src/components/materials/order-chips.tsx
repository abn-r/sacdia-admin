import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** «Atrasado · N d»: a step the Local Field owns, waiting past the 7-day line. */
export function LateChip({ days }: { days: number }) {
  const t = useTranslations("materials.order.chips");
  return (
    <Badge variant="soft-warning" data-late="true">
      <AlertTriangle data-icon="inline-start" aria-hidden="true" />
      {t("late", { days })}
    </Badge>
  );
}

export function RefundPendingChip() {
  const t = useTranslations("materials.order.chips");
  return (
    <Badge variant="soft-warning">
      <RotateCcw data-icon="inline-start" aria-hidden="true" />
      {t("refundPending")}
    </Badge>
  );
}

export function RefundDoneChip() {
  const t = useTranslations("materials.order.chips");
  return (
    <Badge variant="soft-success">
      <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
      {t("refundDone")}
    </Badge>
  );
}

/** D7: declared amount vs total. Information only, it never blocks an action. */
export function MatchChip({ matches }: { matches: boolean }) {
  const t = useTranslations("materials.order.chips");
  return matches ? (
    <Badge variant="soft-success" data-match="true">
      <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
      {t("matches")}
    </Badge>
  ) : (
    <Badge variant="soft-warning" data-match="false">
      <AlertTriangle data-icon="inline-start" aria-hidden="true" />
      {t("mismatch")}
    </Badge>
  );
}
