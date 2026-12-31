"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import type { InstitutionalCertificateRequestStatus } from "@/lib/api/institutional-certificate-requests";

const STATUS_MARK = {
  PENDING_REVIEW: { intent: "warning", icon: Clock },
  APPROVED: { intent: "success", icon: CheckCircle2 },
  REJECTED: { intent: "neutral", icon: XCircle },
} as const satisfies Record<InstitutionalCertificateRequestStatus, { intent: StatusIntent; icon: typeof Clock }>;

/** The state of a request, always with its words and an icon: colour is never the only signal. */
export function InstitutionalRequestStatusBadge({
  status,
}: {
  status: InstitutionalCertificateRequestStatus;
}) {
  const t = useTranslations("institutional_certificate_requests.status");
  const mark = STATUS_MARK[status];
  return <StatusBadge intent={mark.intent} icon={mark.icon} label={t.has(status) ? t(status) : status} />;
}
