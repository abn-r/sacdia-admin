"use client";

import { Award } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";

const INTENT: Record<string, StatusIntent> = {
  IN_PROGRESS: "neutral",
  SUBMITTED_FOR_VALIDATION: "info",
  CLUB_APPROVED: "info",
  COORDINATOR_APPROVED: "info",
  FIELD_APPROVED: "success",
  APPROVED: "success",
  INVESTIDO: "success",
  REJECTED: "destructive",
  EXPIRED: "warning",
};

/** The one current investiture state of a member's class, never the whole path. */
export function InvestitureStatus({ status }: { status: string | null }) {
  const t = useTranslations("users.pages.detail.classesTab.statusClass");
  if (!status) return <span className="text-muted-foreground">—</span>;
  // Statuses come from the API: an unknown one shows raw instead of failing.
  const key = status as Parameters<typeof t>[0];
  const label = t.has(key) ? t(key) : status;
  return (
    <StatusBadge
      intent={INTENT[status] ?? "neutral"}
      label={label}
      size="sm"
      {...(status === "INVESTIDO" ? { icon: Award } : {})}
    />
  );
}
