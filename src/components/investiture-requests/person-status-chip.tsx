"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, Clock, Lock, MinusCircle, XCircle, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { InvestiturePersonStatus } from "@/lib/api/investiture-requests";

type ChipVariant = "soft-warning" | "soft-success" | "soft-destructive" | "secondary";

const VARIANT_BY_STATUS: Record<InvestiturePersonStatus, ChipVariant> = {
  PENDING: "soft-warning",
  INVESTED: "soft-success",
  REJECTED_BY_PERSON: "soft-destructive",
  REJECTED_BY_SYSTEM: "secondary",
  REMOVED: "secondary",
  CLOSED_YEAR: "secondary",
};

const ICON_BY_STATUS: Record<InvestiturePersonStatus, LucideIcon> = {
  PENDING: Clock,
  INVESTED: CheckCircle2,
  REJECTED_BY_PERSON: XCircle,
  REJECTED_BY_SYSTEM: MinusCircle,
  REMOVED: MinusCircle,
  CLOSED_YEAR: Lock,
};

const KEY_BY_STATUS = {
  PENDING: "pending",
  INVESTED: "invested",
  REJECTED_BY_PERSON: "rejected_by_person",
  REJECTED_BY_SYSTEM: "rejected_by_system",
  REMOVED: "removed",
  CLOSED_YEAR: "closed_year",
} as const;

/** A person's state as a tinted chip with its icon: the word carries the meaning. */
export function PersonStatusChip({
  status,
  className,
}: {
  status: InvestiturePersonStatus;
  className?: string;
}) {
  const t = useTranslations("investiture_requests.status");
  const key = KEY_BY_STATUS[status];
  const Icon = ICON_BY_STATUS[status] ?? MinusCircle;
  return (
    <Badge variant={VARIANT_BY_STATUS[status] ?? "secondary"} className={className}>
      <Icon aria-hidden="true" />
      {key ? t(key) : status}
    </Badge>
  );
}
