"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Award,
  CheckCircle2,
  Inbox,
  Info,
  Lock,
  Minus,
  Send,
  AlertTriangle,
  UserMinus,
} from "lucide-react";

import {
  CertChip,
  EnrollmentStatusChip,
  RequirementStatusChip,
} from "@/components/certifications/certification-chips";
import {
  NextStepLine,
  useCertDates,
} from "@/components/certifications/certification-format";
import { REVIEWS_HREF } from "@/components/certifications/certification-figures";
import { useWhere } from "@/components/certifications/certification-situation-group";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { getUserCertificationProgress } from "@/lib/api/certifications";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import {
  daysSince,
  enrollmentFullName,
  withdrawBlock,
  type CertificationEnrollmentRow,
} from "@/lib/certifications/enrollments";
import {
  attentionRequirements,
  normalizeProgress,
  type ProgressData,
  type ProgressRequirement,
} from "@/lib/certifications/progress";

const SECTION_HEAD = "flex items-baseline justify-between gap-3 text-sm font-semibold text-foreground";
const LIST = "divide-y overflow-hidden rounded-xl bg-card shadow-card";

function RequirementLine({ req, fallbackName }: { req: ProgressRequirement; fallbackName: string }) {
  const t = useTranslations("evaluation.certYear.certifications.sheet");
  const dates = useCertDates();
  const tNext = useTranslations("evaluation.certYear.certifications.next");

  let when: string;
  switch (req.status) {
    case "APPROVED":
      when = req.last_review_comment
        ? t("req.approvedComment", { date: dates.short(req.reviewed_at), comment: req.last_review_comment })
        : t("req.approvedOn", { date: dates.short(req.reviewed_at) });
      break;
    case "SUBMITTED":
      when = t("req.sentWaiting", {
        date: dates.short(req.submitted_at),
        ago: tNext("ago", { days: daysSince(req.submitted_at, dates.today) ?? 0 }),
      });
      break;
    case "CHANGES_REQUESTED":
      when = req.submitted_at
        ? t("req.sentChanges", { date: dates.short(req.submitted_at), reviewed: dates.short(req.reviewed_at) })
        : t("req.changesOn", { reviewed: dates.short(req.reviewed_at) });
      break;
    case "DRAFT":
      when = t("req.draft");
      break;
    default:
      when = t("req.notStarted");
  }
  if (!req.required) when = `${when} · ${t("req.optional")}`;

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 px-3.5 py-2.5" data-testid={`req-${req.section_id}`}>
      <span className="font-medium text-foreground text-sm">{req.name ?? fallbackName}</span>
      <RequirementStatusChip status={req.status} />
      <span className="col-span-2 text-muted-foreground text-xs">{when}</span>
      {req.status === "CHANGES_REQUESTED" && req.last_review_comment ? (
        <div className="col-span-2 mt-1.5 rounded-lg bg-muted/60 px-2.5 py-2 text-sm">
          <p className="text-foreground">«{req.last_review_comment}»</p>
          <p className="mt-0.5 text-muted-foreground text-xs">
            {t("req.commentOn", { date: dates.short(req.reviewed_at) })}
          </p>
        </div>
      ) : null}
    </li>
  );
}

/** «Cierre»: board proof, final review and certificate, from the enrollment dates. */
function CloseoutBlock({ row }: { row: CertificationEnrollmentRow }) {
  const t = useTranslations("evaluation.certYear.certifications.sheet.closeout");
  const dates = useCertDates();
  const lines: { key: string; title: string; text: string; chip: ReactNode }[] = [];
  const uploaded = row.submitted_at
    ? { key: "proof", title: t("proof"), text: t("proofUploaded", { date: dates.short(row.submitted_at) }), chip: <CertChip tone="success" icon={CheckCircle2} label={t("chipUploaded")} /> }
    : null;

  switch (row.status) {
    case "READY_FOR_CLOSEOUT":
      lines.push({ key: "proof", title: t("proof"), text: t("proofMissing"), chip: <CertChip tone="muted" icon={Minus} label={t("chipMissing")} /> });
      break;
    case "CHANGES_REQUESTED":
      lines.push({
        key: "proof",
        title: t("proof"),
        text: row.submitted_at ? `${t("proofUploaded", { date: dates.short(row.submitted_at) })}. ${t("proofReturned")}` : t("proofReturned"),
        chip: <CertChip tone="warning" icon={AlertTriangle} label={t("chipChanges")} />,
      });
      break;
    case "SUBMITTED_FOR_FINAL_REVIEW":
      if (uploaded) lines.push(uploaded);
      lines.push({ key: "final", title: t("final"), text: t("finalWaiting", { date: dates.short(row.submitted_at ?? row.waiting_since) }), chip: <CertChip tone="info" icon={Send} label={t("chipInReview")} /> });
      break;
    case "APPROVED":
      if (uploaded) lines.push(uploaded);
      lines.push({ key: "final", title: t("final"), text: t("finalApproved", { date: dates.short(row.approved_at) }), chip: <CertChip tone="success" icon={CheckCircle2} label={t("chipApproved")} /> });
      lines.push({ key: "certificate", title: t("certificate"), text: t("certificatePending"), chip: <CertChip tone="muted" icon={Minus} label={t("chipNotIssued")} /> });
      break;
    case "CERTIFIED":
      if (uploaded) lines.push(uploaded);
      if (row.approved_at) {
        lines.push({ key: "final", title: t("final"), text: t("finalApproved", { date: dates.short(row.approved_at) }), chip: <CertChip tone="success" icon={CheckCircle2} label={t("chipApproved")} /> });
      }
      lines.push({ key: "certificate", title: t("certificate"), text: t("certificateIssued", { date: dates.short(row.certified_at) }), chip: <CertChip tone="success" icon={Award} label={t("chipIssued")} /> });
      break;
    default:
      break;
  }
  if (lines.length === 0) return null;
  return (
    <section className="space-y-2" aria-label={t("heading")}>
      <h3 className={SECTION_HEAD}>{t("heading")}</h3>
      <ul className={LIST}>
        {lines.map((line) => (
          <li key={line.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 px-3.5 py-2.5">
            <span className="font-medium text-foreground text-sm">{line.title}</span>
            {line.chip}
            <span className="col-span-2 text-muted-foreground text-xs">{line.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProgressBody({ row, certificationId }: { row: CertificationEnrollmentRow; certificationId: number }) {
  const t = useTranslations("evaluation.certYear.certifications.sheet");
  const [attempt, setAttempt] = useState(0);
  const key = `${row.user_id}:${certificationId}:${row.enrollment_id}:${attempt}`;
  const [result, setResult] = useState<{
    key: string;
    data: ProgressData | null;
    failure: ErrorStateFromError | null;
    gone: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getUserCertificationProgress(row.user_id, certificationId)
      .then((raw) => {
        if (!cancelled) setResult({ key, data: normalizeProgress(raw, row.user_id, certificationId), failure: null, gone: false });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const gone = error instanceof ApiError && error.status === 404 && row.situation === "cerrado";
        setResult({ key, data: null, failure: gone ? null : errorStateFromError(error), gone });
      });
    return () => {
      cancelled = true;
    };
  }, [key, row.user_id, row.situation, certificationId]);

  const current = result && result.key === key ? result : null;

  if (!current) {
    return (
      <div className="space-y-2" aria-busy="true" data-testid="sheet-progress-loading">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }
  if (current.gone) {
    return (
      <p className="flex items-start gap-2 text-muted-foreground text-sm">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{t("closedNoDetail")}</span>
      </p>
    );
  }
  if (current.failure || !current.data) {
    return (
      <ErrorState
        {...(current.failure ?? { kind: "error" as const })}
        variant="inline"
        title={t("loadFailed")}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }

  const data = current.data;
  const attention = attentionRequirements(data);
  const skip = new Set(attention.map((req) => req.section_id));
  const total = data.modules.reduce((acc, mod) => acc + mod.requirements.length, 0);

  return (
    <div className="space-y-5">
      {attention.length > 0 ? (
        <section className="space-y-2" aria-label={t("attention")}>
          <h3 className={SECTION_HEAD}>
            <span>{t("attention")}</span>
            <span className="font-normal text-muted-foreground tabular-nums">{attention.length}</span>
          </h3>
          <ul className={LIST}>
            {attention.map((req) => (
              <RequirementLine key={req.section_id} req={req} fallbackName={t("untitledRequirement", { id: req.section_id })} />
            ))}
          </ul>
        </section>
      ) : null}

      <CloseoutBlock row={row} />

      {total === 0 ? <p className="text-muted-foreground text-sm">{t("noRequirements")}</p> : null}

      {data.modules.map((mod, index) => {
        const rest = mod.requirements.filter((req) => !skip.has(req.section_id));
        if (rest.length === 0) return null;
        const done = mod.requirements.filter((req) => req.status === "APPROVED").length;
        const name = mod.name ?? t("untitledModule", { index: index + 1 });
        return (
          <section key={mod.module_id || index} className="space-y-2" aria-label={name}>
            <h3 className={SECTION_HEAD}>
              <span>{t("moduleHeading", { index: index + 1, name })}</span>
              <span className="font-normal text-muted-foreground tabular-nums">
                {t("moduleCount", { done, total: mod.requirements.length })}
              </span>
            </h3>
            <ul className={LIST}>
              {rest.map((req) => (
                <RequirementLine key={req.section_id} req={req} fallbackName={t("untitledRequirement", { id: req.section_id })} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * The person, read only (D2): chip and «Ahora» on top, the figures of the
 * enrollment, «Por atender», the closeout and the rest by module. j/k walk the
 * list as Bandejas does. Withdraw shows disabled with its reason when the role
 * or the state does not allow it.
 */
export function CertificationPersonSheet({
  row,
  certificationId,
  certificationName,
  open,
  onOpenChange,
  navigation,
  canReview,
  canWithdraw,
  withField,
  onWithdraw,
  navDisabled = false,
}: {
  row: CertificationEnrollmentRow | null;
  certificationId: number;
  certificationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navigation: QueueNavigation;
  canReview: boolean;
  canWithdraw: boolean;
  withField: boolean;
  onWithdraw: (row: CertificationEnrollmentRow) => void;
  /** Blocks j/k while a dialog sits on top of the sheet. */
  navDisabled?: boolean;
}) {
  const t = useTranslations("evaluation.certYear.certifications");
  const dates = useCertDates();
  const where = useWhere();
  const block = row ? withdrawBlock(row, canWithdraw) : null;
  const reasonId = "cert-withdraw-reason";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[520px]">
        {row ? (
          <>
            <QueueSheetNav navigation={navigation} disabled={navDisabled} />
            <SheetHeader className="gap-1.5 border-b px-5 pt-4 pb-4">
              <p className="flex items-center gap-1.5 pr-36 text-muted-foreground text-xs">
                <Award aria-hidden className="size-3.5 shrink-0" />
                <span className="truncate">{certificationName}</span>
              </p>
              <SheetTitle className="font-semibold text-lg tracking-tight">{enrollmentFullName(row)}</SheetTitle>
              <SheetDescription>{where(row, withField)}</SheetDescription>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs">
                <EnrollmentStatusChip status={row.status} />
                <span>
                  {row.version_number
                    ? t("sheet.enrolledOn", { date: dates.long(row.enrollment_date), version: row.version_number })
                    : t("sheet.enrolledOnNoVersion", { date: dates.long(row.enrollment_date) })}
                </span>
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <div className="rounded-lg bg-muted/60 px-3.5 py-3 text-sm" data-testid="sheet-now">
                <NextStepLine row={row} iconClassName="size-4" />
              </div>

              <div role="group" aria-label={t("sheet.sumLabel")} className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border shadow-card sm:grid-cols-4">
                {[
                  { key: "approved", label: t("sheet.approved"), value: t("sheet.approvedValue", { approved: row.summary.approved, total: row.summary.total }) },
                  { key: "submitted", label: t("sheet.submitted"), value: row.summary.submitted },
                  { key: "changes", label: t("sheet.changes"), value: row.summary.changes_requested },
                  { key: "unsent", label: t("sheet.unsent"), value: row.summary.draft + row.summary.not_started },
                ].map((figure) => (
                  <div key={figure.key} className="flex flex-col bg-card px-3 py-2.5">
                    <span className="text-muted-foreground text-xs">{figure.label}</span>
                    <span className="font-semibold text-foreground text-lg tabular-nums tracking-tight">{figure.value}</span>
                  </div>
                ))}
              </div>

              <ProgressBody key={row.enrollment_id} row={row} certificationId={certificationId} />
            </div>

            <SheetFooter className="mt-0 gap-2 border-t px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                {row.situation === "revision" && canReview ? (
                  <Button asChild variant="outline" className="min-h-10 sm:min-h-9">
                    <Link href={REVIEWS_HREF}>
                      <Inbox aria-hidden />
                      {t("sheet.openInQueue")}
                    </Link>
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-10 sm:min-h-9"
                  disabled={block !== null}
                  aria-describedby={block ? reasonId : undefined}
                  onClick={() => onWithdraw(row)}
                  data-testid="cert-withdraw"
                >
                  <UserMinus aria-hidden />
                  {t("withdraw.action")}
                </Button>
              </div>
              {block ? (
                <p id={reasonId} className="flex items-start gap-2 text-muted-foreground text-xs" data-testid="cert-withdraw-reason">
                  <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>{t(`withdraw.blocked.${block}`)}</span>
                </p>
              ) : null}
              <p className="flex items-start gap-2 text-muted-foreground text-xs">
                <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                <span>{t("sheet.footNote")}</span>
              </p>
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
