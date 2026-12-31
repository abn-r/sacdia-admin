"use client";

import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Clock,
  MinusCircle,
  Send,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import type { InsurancePersonStatus } from "@/lib/api/insurance";

const STATUS: Record<InsurancePersonStatus, { intent: StatusIntent; icon: LucideIcon }> = {
  covered: { intent: "success", icon: CheckCircle2 },
  in_order: { intent: "info", icon: Clock },
  in_review: { intent: "info", icon: Send },
  proof_rejected: { intent: "destructive", icon: XCircle },
  uninsured: { intent: "neutral", icon: MinusCircle },
};

/** The insurance state of one person, in the words of Seguros. */
export function usePersonStatusLabel() {
  const t = useTranslations("insurance_coverage.person.status");
  return (status: InsurancePersonStatus) => t(status);
}

export function PersonStatusBadge({
  status,
  className,
}: {
  status: InsurancePersonStatus;
  className?: string;
}) {
  const label = usePersonStatusLabel();
  const { intent, icon } = STATUS[status];
  return (
    <StatusBadge
      intent={intent}
      icon={icon}
      label={label(status)}
      size="sm"
      {...(className ? { className } : {})}
    />
  );
}
