"use client";

import { useTranslations } from "next-intl";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Crown,
  FilePen,
  FileX,
  Lock,
  MinusCircle,
  RefreshCw,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { BreakdownException, ChipKey, ChipModel, ChipTone, ExceptionKey } from "@/lib/reports/delivery-model";

type BadgeVariant = "secondary" | "outline" | "soft-info" | "soft-warning" | "soft-destructive";

const TONE_VARIANT: Record<ChipTone, BadgeVariant> = {
  neutral: "secondary",
  outline: "outline",
  info: "soft-info",
  warning: "soft-warning",
  destructive: "soft-destructive",
};

const CHIP_ICON: Record<ChipKey, LucideIcon> = {
  delivered: CheckCircle2,
  empty: FileX,
  capture: FilePen,
  late: Clock,
  running: RefreshCw,
  closed: Lock,
  notGenerated: FileX,
  winner: Crown,
  tie: Users,
  none: MinusCircle,
  notEvaluated: Clock,
  notified: Bell,
  unnotified: BellOff,
};

const EXCEPTION_ICON: Record<ExceptionKey, LucideIcon> = {
  late: Clock,
  empty: FileX,
  notOpened: FileX,
  draftEmpty: FilePen,
  incomplete: Clock,
  notGenerated: FileX,
  none: MinusCircle,
  unnotified: BellOff,
  notEvaluated: Clock,
};

/** A state as a tinted chip with its icon; the word carries the meaning, never the color alone. */
export function StateChip({ chip, label }: { chip: ChipModel; label?: string }) {
  const t = useTranslations("reportsBoard.chips");
  const Icon = CHIP_ICON[chip.key];
  return (
    <Badge variant={TONE_VARIANT[chip.tone]} data-chip={chip.key}>
      <Icon aria-hidden />
      {label ?? t(chip.key)}
    </Badge>
  );
}

/** «Por atender» of a territory: one chip per exception, or «Nada pendiente». */
export function ExceptionChips({ exceptions }: { exceptions: readonly BreakdownException[] }) {
  const t = useTranslations("reportsBoard");
  const shown = exceptions.filter((exception) => exception.value > 0);
  if (shown.length === 0) return <span className="text-sm text-muted-foreground">{t("nothingPending")}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map((exception) => {
        const Icon = EXCEPTION_ICON[exception.key];
        return (
          <Badge key={exception.key} variant={TONE_VARIANT[exception.tone]}>
            <Icon aria-hidden />
            {t(`exceptions.${exception.key}`, { count: exception.value })}
          </Badge>
        );
      })}
    </span>
  );
}

/** Words of the exceptions for a dense line («2 atrasados · 1 sin datos del club»). */
export function useExceptionText() {
  const t = useTranslations("reportsBoard");
  return (exceptions: readonly BreakdownException[]) =>
    exceptions
      .filter((exception) => exception.value > 0)
      .map((exception) => t(`exceptions.${exception.key}`, { count: exception.value }))
      .join(" · ");
}
