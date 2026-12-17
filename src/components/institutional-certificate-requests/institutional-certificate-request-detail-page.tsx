"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailHeader } from "@/components/shared/detail-header";
import { InstitutionalCertificateRequestActionDialog } from "@/components/institutional-certificate-requests/institutional-certificate-request-action-dialog";
import { InstitutionalRequestStatusBadge } from "@/components/institutional-certificate-requests/institutional-certificate-request-badges";
import { InstitutionalRequestChecks } from "@/components/institutional-certificate-requests/institutional-request-checks";
import { InstitutionalRequestCotejo } from "@/components/institutional-certificate-requests/institutional-request-cotejo";
import { InstitutionalRequestHistorySheet } from "@/components/institutional-certificate-requests/institutional-request-history-sheet";
import { InstitutionalRequestInsignia } from "@/components/institutional-certificate-requests/institutional-request-insignia";
import {
  COTEJO_REASON_KEY,
  applicantNameOf,
  daysWaiting,
  failedPoints,
  lastEvent,
  shortName,
  type CotejoKey,
  type CotejoMark,
  type CotejoMarks,
  type NextPendingSummary,
} from "@/components/institutional-certificate-requests/institutional-request-model";
import { InstitutionalRequestPreviousAttempt } from "@/components/institutional-certificate-requests/institutional-request-previous-attempt";
import { InstitutionalRequestProof } from "@/components/institutional-certificate-requests/institutional-request-proof";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import { formatCalendarDate, useFormatDate, useFormatDateTime } from "@/lib/format-locale";
import type { InstitutionalCertificateRequestDetail } from "@/lib/api/institutional-certificate-requests";

type DialogState = { action: "approve" | "reject"; reason: string } | null;

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-xl bg-card p-4 shadow-card">
      <h2 id={id} className="font-semibold text-sm tracking-tight">
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-2 text-sm">{children}</div>
    </section>
  );
}

function Quote({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2.5">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap">«{text}»</p>
    </div>
  );
}

/**
 * Detail of one request: the document on the left; on the right the current
 * state, the cotejo (what the person declared against the document), what
 * SACDIA already checked, the earlier attempt, the request data and what
 * validating does. The decisions live in the header.
 */
export function InstitutionalCertificateRequestDetailPage({
  request,
  next = null,
  breadcrumbs,
  backHref = "/dashboard/institutional-certificate-requests",
}: {
  request: InstitutionalCertificateRequestDetail;
  /** The oldest other request waiting, for the "Abrir la siguiente" bar. */
  next?: NextPendingSummary | null;
  breadcrumbs?: { label: string; href?: string }[];
  backHref?: string;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("institutional_certificate_requests.detail");
  const tPage = useTranslations("institutional_certificate_requests.page");
  const tStatus = useTranslations("institutional_certificate_requests.status");
  const formatDate = useFormatDate();
  const formatDateTime = useFormatDateTime();
  const { canCapability } = useScreenAccess();
  const canApprove = canCapability("institutional-certificate-requests", "approve");
  const canReject = canCapability("institutional-certificate-requests", "reject");

  const [marks, setMarks] = useState<CotejoMarks>({});
  const [dialog, setDialog] = useState<DialogState>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [, startTransition] = useTransition();

  const name = applicantNameOf(request);
  const isPending = request.status === "PENDING_REVIEW";
  const canDecide = isPending && request.can_decide;
  const selfReview = isPending && !request.can_decide && request.cannot_decide_reason === "SELF_REVIEW";
  const events = request.events ?? [];
  const failed = failedPoints(marks);
  const mismatch = canDecide && failed.length > 0;
  const certificateDateLong = request.completed_at ? formatCalendarDate(request.completed_at, locale, "long") : "—";
  const certificateDate = request.completed_at ? formatDate(request.completed_at) : "—";

  function setMark(key: CotejoKey, mark: CotejoMark | undefined) {
    setMarks((current) => {
      const nextMarks = { ...current };
      if (mark) nextMarks[key] = mark;
      else delete nextMarks[key];
      return nextMarks;
    });
  }

  // Each point marked "No" writes its own sentence; together they are the rejection reason.
  const tReasons = useTranslations("institutional_certificate_requests.reasons");
  function cotejoReason(): string {
    return failed
      .map((key) => {
        const reasonKey = COTEJO_REASON_KEY[key];
        if (reasonKey === "otherName") return tReasons("otherName", { name });
        if (reasonKey === "otherClass") return tReasons("otherClass", { class: request.class_name });
        if (reasonKey === "differentDate") return tReasons("differentDate", { date: certificateDate });
        return tReasons("signature");
      })
      .join(" ");
  }

  function refresh() {
    startTransition(() => router.refresh());
  }

  function handleSuccess() {
    setDialog(null);
    setMarks({});
    refresh();
  }

  function handleReload() {
    setDialog(null);
    refresh();
  }

  const decidedAction = isPending
    ? null
    : request.status === "APPROVED"
      ? lastEvent(events, "REQUEST_APPROVED")
      : lastEvent(events, "REQUEST_REJECTED");
  const reasonText =
    request.status === "REJECTED"
      ? (request.decision_reason ?? decidedAction?.comment ?? null)
      : request.status === "APPROVED"
        ? (decidedAction?.comment ?? null)
        : null;
  const reviewerName = request.reviewed_by?.name ?? decidedAction?.performed_by_name ?? null;
  const decidedOn = request.reviewed_at ?? decidedAction?.created_at ?? null;

  const days = daysWaiting(request.submitted_at);
  const whenSent =
    days === null ? "—" : days === 0 ? t("when.today") : days === 1 ? t("when.yesterday") : t("when.daysAgo", { count: days });

  const waits = (submittedAt: string) => {
    const waited = daysWaiting(submittedAt);
    if (waited === null || waited === 0) return tPage("waits.today");
    return waited === 1 ? tPage("waits.one") : tPage("waits.days", { count: waited });
  };

  const subtitle = request.club?.name
    ? t("subtitle", { class: request.class_name, club: request.club.name })
    : request.class_name;

  const actions = canDecide ? (
    mismatch ? (
      <>
        {canApprove ? (
          <Button variant="outline" onClick={() => setDialog({ action: "approve", reason: "" })}>
            {t("approveAnyway")}
          </Button>
        ) : null}
        {canReject ? (
          <Button variant="destructive" onClick={() => setDialog({ action: "reject", reason: cotejoReason() })}>
            {t("rejectWithReason")}
          </Button>
        ) : null}
      </>
    ) : (
      <>
        {canReject ? (
          <Button variant="outline" onClick={() => setDialog({ action: "reject", reason: "" })}>
            {t("reject")}
          </Button>
        ) : null}
        {canApprove ? (
          <Button onClick={() => setDialog({ action: "approve", reason: "" })}>
            <CheckCircle2 aria-hidden="true" />
            {t("approve")}
          </Button>
        ) : null}
      </>
    )
  ) : selfReview ? (
    <p role="note" className="max-w-sm text-muted-foreground text-sm">
      {t("selfReview")}
    </p>
  ) : undefined;

  const guideMajorYear = request.guide_major?.investiture_year ?? null;
  const sentOn = formatDateTime(request.submitted_at);

  return (
    <div className="flex flex-col gap-6">
      <DetailHeader
        {...(breadcrumbs ? { breadcrumbs } : {})}
        media={<InstitutionalRequestInsignia assetCode={request.asset_code} label={request.class_name} size={48} />}
        title={name}
        subtitle={subtitle}
        actions={actions}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <InstitutionalRequestProof
          batchId={request.batch_id}
          fileId={request.file?.file_id ?? request.file_id}
          fileName={request.file?.file_name ?? ""}
          memberName={name}
          fileType={request.file?.file_type ?? ""}
          pageCount={request.file?.page_count ?? null}
          uploadedAt={request.file?.uploaded_at ?? request.submitted_at}
          page={request.source_page}
          navigationKey={request.request_id}
        />

        <div className="flex min-w-0 flex-col gap-4">
          <Group id="gm-state" title={t("state.title")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2">
                <InstitutionalRequestStatusBadge status={request.status} />
                <span className="text-muted-foreground">
                  {isPending
                    ? t("state.sent", { when: whenSent })
                    : reviewerName
                      ? t("state.decided", {
                          status: tStatus(request.status),
                          name: reviewerName,
                          date: decidedOn ? formatDate(decidedOn) : "—",
                        })
                      : t("state.decidedNoName", {
                          status: tStatus(request.status),
                          date: decidedOn ? formatDate(decidedOn) : "—",
                        })}
                </span>
              </span>
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => setHistoryOpen(true)}
              >
                {t("state.history", { count: events.length })}
              </Button>
            </div>
            {request.status === "REJECTED" && reasonText ? (
              <Quote label={t("state.reasonReceived")} text={reasonText} />
            ) : null}
            {request.status === "APPROVED" && reasonText ? (
              <Quote label={t("state.comment")} text={reasonText} />
            ) : null}
          </Group>

          {canDecide ? (
            <InstitutionalRequestCotejo
              values={{
                name,
                class: request.class_name,
                date: certificateDateLong,
                sign: t("cotejo.signValue"),
              }}
              marks={marks}
              onMark={setMark}
            />
          ) : null}

          <InstitutionalRequestChecks request={request} />

          {request.predecessor ? (
            <InstitutionalRequestPreviousAttempt request={request} predecessor={request.predecessor} />
          ) : null}

          <Group id="gm-request" title={t("request.title")}>
            <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4 gap-y-2.5">
              <dt className="text-muted-foreground">{t("request.class")}</dt>
              <dd>{request.class_name}</dd>
              <dt className="text-muted-foreground">{t("request.certificateDate")}</dt>
              <dd className="tabular-nums">{certificateDateLong}</dd>
              <dt className="text-muted-foreground">{t("request.birthday")}</dt>
              <dd className="tabular-nums">
                {request.applicant?.birthday ? formatDate(request.applicant.birthday) : "—"}
              </dd>
              <dt className="text-muted-foreground">{t("request.club")}</dt>
              <dd>
                {request.club?.name ?? "—"}
                {request.local_field?.name ? (
                  <small className="block text-muted-foreground text-xs">{request.local_field.name}</small>
                ) : null}
              </dd>
              <dt className="text-muted-foreground">{t("request.guideMajor")}</dt>
              <dd>
                {guideMajorYear !== null
                  ? t("request.guideMajorInvested", { year: guideMajorYear })
                  : t("request.guideMajorNone")}
              </dd>
              <dt className="text-muted-foreground">{t("request.source")}</dt>
              <dd>{request.source === "OCR" ? t("request.sourceOcr") : t("request.sourceManual")}</dd>
              <dt className="text-muted-foreground">{t("request.sent")}</dt>
              <dd className="tabular-nums">{t("request.sentValue", { date: sentOn })}</dd>
            </dl>
          </Group>

          {isPending ? (
            <Group id="gm-effect" title={t("effect.title")}>
              <p>
                {t("effect.text", {
                  class: request.class_name,
                  name: shortName(name),
                  date: certificateDate,
                })}
              </p>
            </Group>
          ) : null}
        </div>
      </div>

      {next ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 shadow-card">
          <p className="min-w-0 text-sm">
            {t(isPending ? "next.after" : "next.follows", {
              name: shortName(next.name),
              class: next.class_name,
              waits: waits(next.submitted_at),
            })}
          </p>
          <Button asChild variant={isPending ? "outline" : "default"}>
            <Link href={`${backHref}/${next.request_id}`} prefetch={false}>
              {t("next.open")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 shadow-card">
          <p className="text-sm">{isPending ? t("next.only") : <b className="font-medium">{t("next.none")}</b>}</p>
          <Button asChild variant="outline">
            <Link href={backHref} prefetch={false}>
              {t("next.back")}
            </Link>
          </Button>
        </div>
      )}

      <InstitutionalRequestHistorySheet request={request} open={historyOpen} onOpenChange={setHistoryOpen} />

      {dialog ? (
        <InstitutionalCertificateRequestActionDialog
          open
          action={dialog.action}
          request={request}
          initialReason={dialog.reason}
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
          onSuccess={handleSuccess}
          onReload={handleReload}
          onRejectInstead={(reason) => setDialog({ action: "reject", reason })}
        />
      ) : null}
    </div>
  );
}
