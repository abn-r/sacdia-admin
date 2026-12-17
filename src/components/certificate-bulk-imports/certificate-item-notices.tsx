"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, CalendarClock, Info, Lock, RefreshCw, type LucideIcon } from "lucide-react";
import {
  blockerDetail,
  GM01_CODE,
  hasImpossibleReadDate,
  isOpenStatus,
  itemTitle,
  latestItemEvent,
} from "@/components/certificate-bulk-imports/certificate-batch-model";
import { useCertificateDates } from "@/components/certificate-bulk-imports/certificate-dates";
import type { CertificateBulkImportEvent, CertificateBulkImportItem } from "@/lib/api/certificate-bulk-imports";
import { cn } from "@/lib/utils";

type Tone = "error" | "warning" | "info" | "muted";

const TONE: Record<Tone, { box: string; icon: string }> = {
  error: { box: "bg-destructive/10", icon: "text-destructive" },
  warning: { box: "bg-warning/15", icon: "text-warning" },
  info: { box: "bg-info/10", icon: "text-info" },
  muted: { box: "bg-muted", icon: "text-muted-foreground" },
};

/** Tinted box with an icon: the whole box carries the tone, never a side stripe. */
export function Notice({ tone, icon: Icon, children }: { tone: Tone; icon: LucideIcon; children: ReactNode }) {
  return (
    <p role="note" className={cn("flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm", TONE[tone].box)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", TONE[tone].icon)} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}


const INVESTITURES_HREF = "/dashboard/investiture-requests";

/**
 * Everything the reviewer must know about one open certificate, in words:
 * a correction, what blocks the approval, an impossible date read from the
 * page, an operational enrollment that approval will invest, GM-01 and an
 * instructor conflict.
 */
export function CertificateItemNotices({
  item,
  events,
  memberName,
  authorizationPending = false,
}: {
  item: CertificateBulkImportItem;
  events: readonly CertificateBulkImportEvent[];
  memberName: string;
  /** The API refused the approval for a pending authorization after the reviewer tried. */
  authorizationPending?: boolean;
}) {
  const t = useTranslations("certificate_bulk_imports.notice");
  const dates = useCertificateDates();
  const open = isOpenStatus(item.status);
  const title = itemTitle(item);
  const className = item.class?.name ?? title;
  const notices: ReactNode[] = [];
  const link = (chunks: ReactNode) => (
    <Link href={INVESTITURES_HREF} className="font-medium text-primary underline underline-offset-2">
      {chunks}
    </Link>
  );

  if (item.status === "RESUBMITTED") {
    const rejected = latestItemEvent(events, item.item_id, "ITEM_REJECTED");
    const reason = item.last_correction?.previous_reason ?? rejected?.comment ?? item.rejection_reason ?? null;
    const by = rejected?.performed_by?.name;
    const beforeDate = item.last_correction?.previous?.completed_at;
    notices.push(
      <Notice key="corrected" tone="info" icon={RefreshCw}>
        <b className="font-semibold">{t("corrected")}</b>{" "}
        {reason
          ? by && rejected
            ? t("correctedBy", { by, date: dates.moment(rejected.created_at), reason })
            : t("correctedReason", { reason })
          : null}
        {beforeDate ? ` ${t("beforeDate", { date: dates.civil(beforeDate) })}` : ""}
      </Notice>,
    );
  }

  const blockers = item.approval_blockers ?? [];
  if (blockers.includes("AGE_BELOW_MINIMUM")) {
    const detail = blockerDetail(item, "AGE_BELOW_MINIMUM");
    const numbers =
      typeof detail?.age_at_year_start === "number" && typeof detail.minimum_age === "number"
        ? { age: detail.age_at_year_start, min: detail.minimum_age }
        : null;
    notices.push(
      <Notice key="age" tone="error" icon={AlertCircle}>
        <b className="font-semibold">{t("cannotApprove")}</b>{" "}
        {numbers
          ? t("age", { name: memberName, class: className, ...numbers })
          : t("ageNoNumbers", { name: memberName, class: className })}
      </Notice>,
    );
  }
  if (blockers.includes("AUTHORIZATION_PENDING") || authorizationPending) {
    const year = blockerDetail(item, "AUTHORIZATION_PENDING")?.year_label;
    notices.push(
      <Notice key="auth" tone="warning" icon={Lock}>
        <b className="font-semibold">{t("cannotApproveYet")}</b>{" "}
        {year
          ? t.rich("auth", { name: memberName, class: className, year, link })
          : t.rich("authNoYear", { name: memberName, class: className, link })}
      </Notice>,
    );
  }
  if (blockers.includes("YEAR_NOT_FOUND")) {
    notices.push(
      <Notice key="year" tone="error" icon={AlertCircle}>
        <b className="font-semibold">{t("cannotApprove")}</b>{" "}
        {t("year", { date: dates.civil(item.completed_at), name: memberName })}
      </Notice>,
    );
  }
  const known = ["AGE_BELOW_MINIMUM", "AUTHORIZATION_PENDING", "YEAR_NOT_FOUND"];
  for (const code of blockers.filter((code) => !known.includes(code))) {
    notices.push(
      <Notice key={`blocker-${code}`} tone="warning" icon={Lock}>
        <b className="font-semibold">{t("cannotApprove")}</b> {t("other", { code })}
      </Notice>,
    );
  }

  if (hasImpossibleReadDate(item)) {
    notices.push(
      <Notice key="date" tone="warning" icon={CalendarClock}>
        {t("impossibleDate", {
          read: dates.civil(item.detected_date),
          name: memberName,
          date: dates.civil(item.completed_at),
        })}
      </Notice>,
    );
  }

  if (item.operational_reconciliation && open) {
    const year = item.operational_reconciliation.ecclesiastical_year_label;
    notices.push(
      <Notice key="reconcile" tone="info" icon={Info}>
        {year ? t("reconcileYear", { name: memberName, title, year }) : t("reconcile", { name: memberName, title })}
      </Notice>,
    );
  }

  if (item.class?.asset_code === GM01_CODE && open && blockers.length === 0) {
    notices.push(
      <Notice key="gm01" tone="info" icon={Info}>
        {t("gm01")}
      </Notice>,
    );
  }

  if (item.instructor_conflict && open) {
    notices.push(
      <Notice key="conflict" tone="muted" icon={Info}>
        {t("conflictOpen", { title })}
      </Notice>,
    );
  }

  if (notices.length === 0) return null;
  return <div className="flex flex-col gap-2">{notices}</div>;
}

