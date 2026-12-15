"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Download, ExternalLink, Info, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/users/user-avatar";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { PdfInlineViewer } from "@/components/shared/pdf-inline-viewer";
import { formatCentavos } from "@/components/payment-orders/format";
import { getPaymentOrderErrorMessage } from "@/components/payment-orders/payment-order-errors";
import { ORDER_STATUS_INTENT } from "@/components/payment-orders/order-status";
import { WaitAge } from "@/components/payment-orders/wait-age";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  approvePaymentOrder,
  getPaymentOrder,
  getPaymentOrderProofDownload,
  rejectPaymentOrder,
  triggerPaymentOrderPdfDownload,
  type PaymentOrder,
  type ProofDownload,
} from "@/lib/api/field-payment-orders";
import { useAuth } from "@/lib/auth/auth-context";
import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import { useToastError } from "@/lib/feedback/toast-retry";
import { getPaymentOrderLineBeneficiary } from "@/lib/payment-orders/display";
import {
  EXPIRY_MARK_DAYS,
  LONG_WAIT_DAYS,
  daysUntil,
  isLongWait,
  waitedDays,
} from "@/lib/payment-orders/queue";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const REASON_MIN = 5;
const REASON_MAX = 500;

interface PaymentOrderReviewSheetProps {
  orderId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after approving or rejecting so the queue reloads. */
  onChanged: () => void;
  /**
   * Previous/next over the rows of the queue. After a decision the sheet moves
   * to the next order; without it, it closes.
   */
  navigation?: QueueNavigation;
}

/**
 * The single place an order is opened from the payment-orders screen. Shows
 * the total, the last rejection, the voucher, the order facts and the
 * beneficiaries. Rejecting asks for the reason inside the sheet and approving
 * asks to confirm the amount; whoever cannot do either sees why, in words.
 */
export function PaymentOrderReviewSheet({
  orderId,
  open,
  onOpenChange,
  onChanged,
  navigation,
}: PaymentOrderReviewSheetProps) {
  const t = useTranslations("payment_orders");
  const ts = useTranslations("ops.paymentOrders.sheet");
  const tt = useTranslations("ops.paymentOrders");
  const format = useFormatter();
  const toastError = useToastError();
  const reasonId = useId();
  const { user } = useAuth();
  const currentUserId = user?.user_id ?? user?.id ?? null;

  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [proof, setProof] = useState<ProofDownload | null>(null);
  const [proofError, setProofError] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [acting, setActing] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  // Refreshed with each order loaded, so countdowns match what the queue shows.
  const [now, setNow] = useState(() => Date.now());
  const loadId = useRef(0);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  /** The reason sits below the proof and the beneficiaries: bring it into view. */
  const revealReason = useCallback(() => {
    const field = reasonRef.current;
    if (!field) return;
    field.scrollIntoView?.({ block: "center" });
    field.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (rejecting) revealReason();
  }, [rejecting, revealReason]);

  const proofs = order?.proofs ?? [];
  // Newest first: the current proof is the first one.
  const latestProof = proofs[0] ?? null;
  const hasProof = latestProof !== null;
  const lastRejectedProof =
    proofs.find((entry) => entry.status === "REJECTED") ?? null;

  const loadProof = useCallback(async (id: string) => {
    setProofError(false);
    try {
      setProof(await getPaymentOrderProofDownload(id));
    } catch {
      setProof(null);
      setProofError(true);
    }
  }, []);

  const load = useCallback(async () => {
    if (!orderId) return;
    const id = ++loadId.current;
    setLoading(true);
    setLoadError(null);
    setProof(null);
    try {
      const loaded = await getPaymentOrder(orderId);
      if (id !== loadId.current) return;
      setOrder(loaded);
      setNow(Date.now());
      if ((loaded.proofs?.length ?? 0) > 0) void loadProof(orderId);
    } catch (error) {
      if (id !== loadId.current) return;
      setOrder(null);
      setLoadError(error);
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [orderId, loadProof]);

  useEffect(() => {
    if (open) {
      setRejecting(false);
      setReason("");
      setAttempted(false);
      void load();
    }
  }, [open, load]);

  const viewer = order?.viewer ?? { can_review: false, can_approve: false };
  const reviewable = order?.status === "PROOF_SUBMITTED";
  // Rejecting is for reviewers; approving also needs the backend's yes
  // (`can_approve`: in scope and not the proof's own uploader).
  const canReview = reviewable && viewer.can_review;
  const canApprove = reviewable && viewer.can_approve;
  const uploadedByMe =
    latestProof != null &&
    currentUserId != null &&
    latestProof.uploaded_by_id === currentUserId;

  const date = (value: string) =>
    format.dateTime(new Date(value), {
      dateStyle: "medium",
      timeZone: SACDIA_DISPLAY_TIMEZONE,
    });

  const dateTime = (value: string) =>
    format.dateTime(new Date(value), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: SACDIA_DISPLAY_TIMEZONE,
    });

  const amount = order
    ? formatCentavos(order.total_centavos, order.currency)
    : "";
  const count = order?.lines?.length ?? 0;
  const trimmedReason = reason.trim();
  const reasonValid =
    trimmedReason.length >= REASON_MIN && trimmedReason.length <= REASON_MAX;

  /** After a decision: next order of the queue, or close the sheet. */
  const finish = () => {
    onChanged();
    if (navigation) navigation.advance();
    else onOpenChange(false);
  };

  const downloadPdf = async () => {
    if (!orderId || !order) return;
    setDownloadingPdf(true);
    try {
      await triggerPaymentOrderPdfDownload(
        orderId,
        `orden-${order.folio_reference}.pdf`,
      );
    } catch (error) {
      toastError({
        title: getPaymentOrderErrorMessage(error, t, "toasts.downloadFailed"),
        onRetry: () => void downloadPdf(),
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const approve = async () => {
    if (!orderId) return;
    try {
      await approvePaymentOrder(orderId);
    } catch (error) {
      // ConfirmDialog shows the message inside the dialog.
      throw new Error(getPaymentOrderErrorMessage(error, t));
    }
    toast.success(t("toasts.approved"));
    finish();
  };

  const reject = async () => {
    setAttempted(true);
    if (!reasonValid) revealReason();
    if (!orderId || !reasonValid) return;
    setActing(true);
    try {
      await rejectPaymentOrder(orderId, trimmedReason);
      toast.success(t("toasts.rejected"));
      finish();
    } catch (error) {
      toastError({
        title: getPaymentOrderErrorMessage(error, t),
        onRetry: () => void reject(),
      });
    } finally {
      setActing(false);
    }
  };

  const renderVoucher = () => {
    if (!hasProof) {
      return (
        <p className="text-muted-foreground text-sm">{ts("noVoucher")}</p>
      );
    }
    if (proofError) {
      return (
        <ErrorState
          variant="inline"
          title={t("toasts.downloadFailed")}
          onRetry={() => orderId && void loadProof(orderId)}
        />
      );
    }
    if (!proof) {
      return (
        <p className="text-muted-foreground text-sm" role="status">
          {t("tray.loading")}
        </p>
      );
    }
    const uploader = latestProof?.uploaded_by_name?.trim();
    const caption = uploader
      ? ts("proofCaptionBy", {
          file: proof.file_name,
          who: uploader,
          date: dateTime(proof.created_at),
        })
      : ts("proofCaption", {
          file: proof.file_name,
          date: dateTime(proof.created_at),
        });
    return (
      <div className="space-y-2">
        {proof.mime_type.includes("pdf") ? (
          <PdfInlineViewer
            src={proof.url}
            title={proof.file_name}
            className="h-72 w-full rounded-lg border"
          />
        ) : proof.mime_type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL of a private voucher; next/image would proxy and cache it
          <img
            src={proof.url}
            alt={proof.file_name}
            className="max-h-72 w-full rounded-lg border object-contain"
          />
        ) : null}
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 truncate text-muted-foreground" title={caption}>
            {caption}
          </span>
          <Button type="button" variant="ghost" size="sm" asChild>
            <a href={proof.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden />
              {ts("viewLarge")}
            </a>
          </Button>
        </div>
      </div>
    );
  };

  /** The last rejection with its reason, and what the rejection means for the deadline. */
  const renderRejection = (current: PaymentOrder) => {
    const rejectedAt = current.rejected_at ?? lastRejectedProof?.reviewed_at;
    if (!lastRejectedProof && !rejectedAt) return null;
    const isCurrent = current.status === "PROOF_REJECTED";
    return (
      <section
        aria-labelledby="po-rejection"
        className="space-y-1.5 rounded-xl bg-muted/50 px-4 py-3 text-sm"
        data-testid="order-rejection"
      >
        <h3
          id="po-rejection"
          className="flex items-center gap-2 font-semibold"
        >
          <XCircle className="size-4 text-destructive" aria-hidden />
          {isCurrent ? ts("rejection.current") : ts("rejection.previous")}
        </h3>
        <p className="[overflow-wrap:anywhere]">
          {lastRejectedProof?.reject_reason?.trim() || ts("rejection.noReason")}
        </p>
        <p className="text-muted-foreground text-xs">
          {rejectedAt ? `${ts("rejection.on", { date: date(rejectedAt) })} ` : ""}
          {isCurrent
            ? ts("rejection.afterRejected", { date: date(current.expires_at) })
            : current.status === "PROOF_SUBMITTED"
              ? ts("rejection.afterResubmitted")
              : ""}
        </p>
      </section>
    );
  };

  const renderFacts = (current: PaymentOrder) => {
    const waited = waitedDays(
      current.proof_submitted_at ?? latestProof?.created_at,
      now,
    );
    const left = daysUntil(current.expires_at, now);
    const row = (label: string, value: React.ReactNode, key: string) => (
      <div key={key} className="flex items-start justify-between gap-4 px-4 py-2.5">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="text-right [overflow-wrap:anywhere]">{value}</dd>
      </div>
    );
    const rows: React.ReactNode[] = [
      row(
        ts("facts.purpose"),
        [t(`purpose.${current.purpose}`), current.camporee_name]
          .filter((part) => part && part.trim() !== "")
          .join(" · "),
        "purpose",
      ),
      row(ts("facts.issued"), <span className="tabular-nums">{date(current.created_at)}</span>, "issued"),
    ];
    if (current.status === "ISSUED") {
      rows.push(
        row(ts("facts.expires"), <span className="tabular-nums">{date(current.expires_at)}</span>, "expires"),
      );
    }
    if (reviewable && waited !== null) {
      rows.push(
        row(
          ts("facts.waiting"),
          <span className="inline-flex flex-wrap items-center justify-end gap-x-2">
            <WaitAge
              timing={{
                kind: "age",
                days: waited,
                late: isLongWait(waited),
                slaDays: LONG_WAIT_DAYS,
              }}
            />
            <span className="text-muted-foreground tabular-nums">
              {ts("facts.since", {
                date: date(
                  current.proof_submitted_at ?? latestProof?.created_at ?? current.created_at,
                ),
              })}
            </span>
          </span>,
          "waiting",
        ),
      );
    }
    if (current.status === "PROOF_REJECTED" && left !== null) {
      rows.push(
        row(
          ts("facts.deadline"),
          <span
            className={cn(
              "tabular-nums",
              left <= EXPIRY_MARK_DAYS && "font-medium text-warning",
            )}
          >
            {ts("facts.deadlineLeft", { days: left, date: date(current.expires_at) })}
          </span>,
          "deadline",
        ),
      );
    }
    if (current.status === "EXPIRED") {
      rows.push(
        row(ts("facts.expired"), <span className="tabular-nums">{date(current.expires_at)}</span>, "expired"),
      );
    }
    return (
      <dl className="divide-y overflow-hidden rounded-xl bg-card text-sm shadow-card">
        {rows}
      </dl>
    );
  };

  const renderBody = () => {
    if (loading) {
      return (
        <p className="px-6 py-4 text-muted-foreground text-sm" role="status">
          {t("tray.loading")}
        </p>
      );
    }
    if (loadError || !order) {
      const state = errorStateFromError(loadError);
      return (
        <ErrorState
          kind={state.kind}
          {...(state.detail ? { detail: state.detail } : {})}
          onRetry={() => void load()}
        />
      );
    }
    return (
      <div className="space-y-6 px-6 py-5">
        <div className="space-y-1">
          <p className="text-muted-foreground text-sm">
            {canReview ? ts("totalToConfirm") : ts("total")}
          </p>
          <p
            className="font-semibold text-3xl tabular-nums tracking-tight"
            data-testid="order-total"
          >
            {amount}
          </p>
          <p className="text-muted-foreground text-sm tabular-nums">
            {ts("perBeneficiary", {
              count,
              amount: formatCentavos(order.unit_cost_centavos, order.currency),
            })}
          </p>
        </div>

        {canReview && !canApprove ? (
          <p
            role="note"
            id="po-approve-why"
            className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm"
          >
            <Info
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            {uploadedByMe ? ts("sameUploader") : ts("why.cannotApprove")}
          </p>
        ) : null}

        {renderRejection(order)}

        <section className="space-y-2">
          <h3 className="font-semibold text-sm">
            {t("detail.proof")}
            {proofs.length > 1 ? (
              <span className="font-normal text-muted-foreground">
                {" · "}
                {ts("proofAttempt", { count: proofs.length })}
              </span>
            ) : null}
          </h3>
          {renderVoucher()}
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold text-sm">{ts("facts.title")}</h3>
          {renderFacts(order)}
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold text-sm">
            {t("detail.beneficiaries")} ({count})
          </h3>
          <ul className="divide-y text-sm">
            {(order.lines ?? []).map((line) => {
              const beneficiary = getPaymentOrderLineBeneficiary(line);
              const label =
                beneficiary.full_name ?? t("detail.unknownBeneficiary");
              return (
                <li
                  key={line.field_payment_order_line_id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <UserAvatar
                      src={beneficiary.picture_url}
                      name={label}
                      email={beneficiary.email}
                      size={28}
                      className="size-7"
                    />
                    <span className="truncate" title={label}>
                      {label}
                    </span>
                    {line.is_staff ? (
                      <Badge variant="secondary" className="shrink-0">
                        {t("detail.staffBadge")}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {formatCentavos(line.unit_cost_centavos, order.currency)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {rejecting ? (
          <section className="space-y-2" data-testid="reject-form">
            <h3 className="font-semibold text-sm">{t("detail.rejectTitle")}</h3>
            <p className="text-muted-foreground text-sm">
              {ts("rejectExplain")}
            </p>
            <Label htmlFor={reasonId}>{ts("rejectLabel")}</Label>
            <Textarea
              ref={reasonRef}
              id={reasonId}
              value={reason}
              maxLength={REASON_MAX}
              rows={3}
              placeholder={t("detail.rejectPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={(attempted && !reasonValid) || undefined}
              disabled={acting}
            />
            <p
              className={
                attempted && !reasonValid
                  ? "text-destructive text-xs"
                  : "text-muted-foreground text-xs"
              }
              role={attempted && !reasonValid ? "alert" : undefined}
            >
              {attempted && !reasonValid
                ? ts("rejectTooShort", { min: REASON_MIN })
                : ts("rejectHint", { min: REASON_MIN, max: REASON_MAX })}
            </p>
          </section>
        ) : null}
      </div>
    );
  };

  /** Why there is nothing to decide here, in words (read-only, wrong state). */
  const renderWhy = (current: PaymentOrder) => {
    const lines: string[] = [];
    // Same test as `reviewable`, written on `current` so the key type narrows:
    // a proof under review has no "why" line.
    if (current.status !== "PROOF_SUBMITTED") {
      lines.push(ts(`why.${current.status}`));
    }
    if (!viewer.can_review) lines.push(tt("readOnly.who"));
    if (lines.length === 0) return null;
    return (
      <div className="space-y-1" data-testid="order-why">
        {lines.map((line) => (
          <p
            key={line}
            className="flex items-start gap-2 text-muted-foreground text-xs"
          >
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{line}</span>
          </p>
        ))}
      </div>
    );
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex h-full data-[side=right]:w-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:sm:max-w-[520px]">
          {navigation ? (
            <QueueSheetNav navigation={navigation} disabled={acting} />
          ) : null}
          <SheetHeader
            className={cn("gap-1 border-b px-6 py-5", navigation ? "pr-40" : "pr-14")}
          >
            <p className="text-muted-foreground text-xs">
              {order
                ? ts("context", { purpose: t(`purpose.${order.purpose}`) })
                : t("detail.title")}
            </p>
            <div className="flex items-center gap-2">
              <SheetTitle className="font-semibold text-lg tracking-tight tabular-nums">
                {order?.folio_reference ?? "…"}
              </SheetTitle>
              {order ? (
                <StatusBadge
                  intent={ORDER_STATUS_INTENT[order.status] ?? "neutral"}
                  label={t(`status.${order.status}`)}
                  size="sm"
                />
              ) : null}
            </div>
            <SheetDescription>
              {order
                ? [order.club_name, order.section_name, order.local_field_name]
                    .filter((part) => part && part.trim() !== "")
                    .join(" · ")
                : t("detail.title")}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto">{renderBody()}</div>

          {order ? (
            <SheetFooter className="gap-2 border-t px-6 py-4">
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="mr-auto px-2"
                  loading={downloadingPdf}
                  onClick={() => void downloadPdf()}
                >
                  <Download aria-hidden />
                  {t("detail.downloadPdf")}
                </Button>
                {canReview && rejecting ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={acting}
                      onClick={() => {
                        setRejecting(false);
                        setReason("");
                        setAttempted(false);
                      }}
                    >
                      {t("detail.cancel")}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive-solid"
                      loading={acting}
                      onClick={() => void reject()}
                    >
                      {t("detail.confirmReject")}
                    </Button>
                  </>
                ) : canReview ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRejecting(true)}
                    >
                      {ts("rejectAction")}
                    </Button>
                    <Button
                      type="button"
                      disabled={!canApprove}
                      aria-describedby={canApprove ? undefined : "po-approve-why"}
                      onClick={() => setApproveOpen(true)}
                    >
                      {ts("approveAction")}
                    </Button>
                  </>
                ) : null}
              </div>
              {renderWhy(order)}
            </SheetFooter>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title={ts("approveTitle", { amount })}
        description={
          order
            ? ts("approveDescription", {
                folio: order.folio_reference,
                amount,
                consequence: ts(`consequence.${order.purpose}`, { count }),
              })
            : ""
        }
        confirmLabel={t("detail.confirmApprove")}
        onConfirm={approve}
      />
    </>
  );
}
