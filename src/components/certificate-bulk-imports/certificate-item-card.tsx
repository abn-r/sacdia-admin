"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  FileSearch,
  FileText,
  ImageIcon,
  FilePen,
  ScrollText,
  RotateCcw,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { ReasonFieldHint } from "@/components/shared/reason-field-hint";
import { CertificateItemArt } from "@/components/certificate-bulk-imports/certificate-item-art";
import { CertificateItemNotices } from "@/components/certificate-bulk-imports/certificate-item-notices";
import {
  hasBlockers,
  itemTitle,
  readMatch,
  type ReadMatch,
} from "@/components/certificate-bulk-imports/certificate-batch-model";
import { useCertificateDates } from "@/components/certificate-bulk-imports/certificate-dates";
import {
  getCertificateImportErrorCode,
  getCertificateImportErrorMessage,
} from "@/components/certificate-bulk-imports/certificate-import-errors";
import {
  approveCertificateBulkImportItem,
  rejectCertificateBulkImportItem,
  type CertificateBulkImportEvent,
  type CertificateBulkImportFile,
  type CertificateBulkImportItem,
} from "@/lib/api/certificate-bulk-imports";
import { useToastError } from "@/lib/feedback/toast-retry";
import { REVIEW_REASON_MAX, REVIEW_REASON_MIN, validateReviewReason } from "@/lib/review/reason";
import { cn } from "@/lib/utils";

const COMMENT_MAX = 1000;
const QUICK_KEYS = ["photo", "date", "honor", "signature"] as const;

const STATUS_INTENT: Record<string, StatusIntent> = {
  SUBMITTED: "info",
  RESUBMITTED: "info",
  APPROVED: "success",
  REJECTED: "warning",
};

export function ItemStatusChip({ status }: { status: string }) {
  const t = useTranslations("certificate_bulk_imports.status");
  const known = status in STATUS_INTENT;
  return (
    <StatusBadge
      intent={STATUS_INTENT[status] ?? "neutral"}
      label={known ? t(status as "SUBMITTED") : status}
      className="shrink-0"
    />
  );
}

export function useItemKindLine() {
  const t = useTranslations("certificate_bulk_imports.kind");
  return (item: CertificateBulkImportItem): string => {
    if (item.item_type === "HONOR") {
      const category = item.honor?.category?.name;
      return category ? t("honor", { category }) : t("honorNoCategory");
    }
    const type = item.class?.club_type?.name;
    const code = item.class?.asset_code ?? "";
    return type ? t("class", { type, code }) : t("classNoType", { code });
  };
}

const MATCH_ICON: Record<ReadMatch, LucideIcon> = {
  ok: CheckCircle2,
  similar: AlertTriangle,
  different: AlertTriangle,
  failed: ImageIcon,
  empty: FileText,
};

function MatchLine({ match, item }: { match: ReadMatch; item: CertificateBulkImportItem }) {
  const t = useTranslations("certificate_bulk_imports.compare.match");
  const Icon = MATCH_ICON[match];
  const label =
    match === "ok" ? t(item.item_type === "HONOR" ? "okHonor" : "okClass") : t(match);
  return (
    <span
      className={cn(
        "mt-1 inline-flex items-start gap-1.5 text-xs",
        match === "ok" ? "text-success" : match === "similar" || match === "different" ? "text-warning" : "text-muted-foreground",
      )}
    >
      <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 text-foreground/80">{label}</span>
    </span>
  );
}

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  );
}

/** «Dice el certificado» against «Se registrará al aprobar». */
function Compare({
  item,
  files,
  readingFailed,
  onShowPage,
}: {
  item: CertificateBulkImportItem;
  files: readonly CertificateBulkImportFile[];
  readingFailed: boolean;
  onShowPage: () => void;
}) {
  const t = useTranslations("certificate_bulk_imports.compare");
  const dates = useCertificateDates();
  const file = files.find((f) => f.file_id === item.source_file_id) ?? files[0];
  const page = item.source_page ?? 1;
  const multiPage = Boolean(file && typeof file.page_count === "number" && file.page_count > 1);
  const pageSuffix = multiPage ? t("pageIn", { file: "", page }).replace(/^\s*·\s*/, "· ") : "";
  const where = file ? file.file_name : null;
  const fullWhere = file ? (multiPage ? t("pageIn", { file: file.file_name, page }) : file.file_name) : undefined;
  const match = readMatch(item, readingFailed);
  const prev = item.status === "RESUBMITTED" ? item.last_correction?.previous : null;
  const beforeName = item.item_type === "HONOR" ? prev?.honor_name : prev?.class_name;
  const changed = (value: ReactNode) => <span className="font-medium">{value}</span>;
  const before = (value: string) => <span className="text-muted-foreground"> {t("before", { value })}</span>;

  return (
    <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2">
      <section aria-label={t("says")} className="flex min-w-0 flex-col gap-2">
        <h4 className="flex items-center gap-1.5 font-medium text-xs">
          <FileSearch className="size-3.5 text-muted-foreground" aria-hidden="true" />
          {t("says")}
        </h4>
        <dl className="flex flex-col gap-2">
          <Pair label={t("readText")}>
            {item.detected_name ? <span>«{item.detected_name}»</span> : <span className="text-muted-foreground">{t("noText")}</span>}
          </Pair>
          <Pair label={t("page")}>
            {where ? (
              <button
                type="button"
                onClick={onShowPage}
                title={fullWhere}
                aria-label={fullWhere}
                className="inline-flex min-h-6 max-w-full items-center gap-1.5 rounded-sm text-left font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:min-h-11"
              >
                <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{file?.file_name}</span>
                {pageSuffix ? <span className="shrink-0">{pageSuffix}</span> : null}
              </button>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </Pair>
        </dl>
        <MatchLine match={match} item={item} />
      </section>
      <section aria-label={t("chosenOpen")} className="flex min-w-0 flex-col gap-2">
        <h4 className="flex items-center gap-1.5 font-medium text-xs">
          <FilePen className="size-3.5 text-muted-foreground" aria-hidden="true" />
          {t("chosenOpen")}
        </h4>
        <dl className="flex flex-col gap-2">
          <Pair label={t(item.item_type === "HONOR" ? "honor" : "class")}>
            {beforeName ? changed(itemTitle(item)) : itemTitle(item)}
            {beforeName ? before(beforeName) : null}
          </Pair>
          <Pair label={t("date")}>
            {prev?.completed_at ? changed(dates.civil(item.completed_at)) : dates.civil(item.completed_at)}
            {prev?.completed_at ? before(dates.civil(prev.completed_at)) : null}
          </Pair>
          {item.item_type === "HONOR" && (
            <Pair label={t("instructor")}>
              {item.instructor ? (
                <>
                  {prev?.instructor_name ? changed(item.instructor.display_name) : item.instructor.display_name}
                  {item.instructor.kind === "EXTERNAL" && (
                    <span className="text-muted-foreground"> ({t("external")})</span>
                  )}
                  {prev?.instructor_name ? before(prev.instructor_name) : null}
                </>
              ) : (
                <span className="text-muted-foreground">{t("noInstructor")}</span>
              )}
            </Pair>
          )}
        </dl>
      </section>
    </div>
  );
}

export type ItemDecisionResult = Partial<CertificateBulkImportItem>;

/**
 * One certificate waiting for a decision: header, comparison, notices and its
 * own decision, inline. Approve has no dialog; returning opens a reason field
 * in the card.
 */
export function CertificateItemCard({
  batchId,
  item,
  files,
  events,
  memberName,
  readingFailed,
  focused,
  canApprove,
  canReject,
  onShowPage,
  onDecided,
}: {
  batchId: string;
  item: CertificateBulkImportItem;
  files: readonly CertificateBulkImportFile[];
  events: readonly CertificateBulkImportEvent[];
  memberName: string;
  readingFailed: boolean;
  focused: boolean;
  canApprove: boolean;
  canReject: boolean;
  onShowPage: (item: CertificateBulkImportItem, force?: boolean) => void;
  onDecided: (action: "approve" | "reject", item: CertificateBulkImportItem, decided: ItemDecisionResult) => void;
}) {
  const t = useTranslations("certificate_bulk_imports.decision");
  const tErrors = useTranslations("certificate_bulk_imports.errors");
  const kindLine = useItemKindLine();
  const toastError = useToastError();
  const [mode, setMode] = useState<null | "reject" | "comment">(null);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [pending, setPending] = useState(false);
  const [authBlocked, setAuthBlocked] = useState(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const rejectRef = useRef<HTMLButtonElement>(null);
  const restoreRejectFocus = useRef(false);

  // Focus follows the form: the reason field when it opens, the «Devolver» button when it is cancelled.
  useEffect(() => {
    if (mode === "reject") reasonRef.current?.focus();
    else if (mode === null && restoreRejectFocus.current) {
      restoreRejectFocus.current = false;
      rejectRef.current?.focus();
    }
  }, [mode]);
  const title = itemTitle(item);
  const blocked = hasBlockers(item) || authBlocked;
  const id = item.item_id;

  async function approve() {
    setPending(true);
    try {
      const trimmed = comment.trim();
      const reconciliation = item.operational_reconciliation;
      const decided = await approveCertificateBulkImportItem(batchId, id, {
        ...(trimmed ? { comment: trimmed } : {}),
        ...(reconciliation
          ? { reconcile_enrollment_id: reconciliation.enrollment_id, expected_modified_at: reconciliation.modified_at }
          : {}),
      });
      toast.success(t(decided?.instructor_conflict === true ? "approvedConflictToast" : "approvedToast", { title, name: memberName }));
      onDecided("approve", item, { ...(trimmed ? { approval_comment: trimmed } : {}), ...(decided ?? {}) });
    } catch (error) {
      if (getCertificateImportErrorCode(error) === "CERTIFICATE_IMPORT_AUTHORIZATION_PENDING") {
        setAuthBlocked(true);
      } else {
        toastError({
          title: getCertificateImportErrorMessage(error, tErrors, t("genericError")),
          onRetry: () => void approve(),
        });
      }
    } finally {
      setPending(false);
    }
  }

  async function sendReject() {
    const text = reason.trim();
    if (validateReviewReason(text) !== "ok") {
      setInvalid(true);
      reasonRef.current?.focus();
      return;
    }
    setPending(true);
    try {
      const decided = await rejectCertificateBulkImportItem(batchId, id, { reason: text });
      toast.success(t("rejectedToast", { title, name: memberName }));
      onDecided("reject", item, { rejection_reason: text, ...(decided ?? {}) });
    } catch (error) {
      toastError({
        title: getCertificateImportErrorMessage(error, tErrors, t("genericError")),
        onRetry: () => void sendReject(),
      });
    } finally {
      setPending(false);
    }
  }

  function addQuick(text: string) {
    const base = reason.trim();
    setReason((base ? `${base} ${text}` : text).slice(0, REVIEW_REASON_MAX));
    setInvalid(false);
    requestAnimationFrame(() => {
      const el = reasonRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }

  const showDecision = canApprove || canReject;

  return (
    <article
      id={`item-${id}`}
      aria-labelledby={`item-title-${id}`}
      data-focused={focused ? "true" : undefined}
      onClick={() => onShowPage(item)}
      onFocus={() => onShowPage(item)}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card transition-shadow",
        focused && "ring-2 ring-primary/30",
      )}
    >
      <div className="flex items-start gap-3">
        <CertificateItemArt item={item} size={44} />
        <div className="min-w-0 flex-1">
          <h3 id={`item-title-${id}`} className="font-semibold text-base tracking-tight">
            {title}
          </h3>
          <p className="text-muted-foreground text-xs">{kindLine(item)}</p>
        </div>
        <ItemStatusChip status={item.status} />
      </div>

      <Compare item={item} files={files} readingFailed={readingFailed} onShowPage={() => onShowPage(item, true)} />

      <CertificateItemNotices item={item} events={events} memberName={memberName} authorizationPending={authBlocked} />

      {showDecision && mode === "reject" && canReject ? (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`reason-${id}`}>{t("reasonLabel", { name: memberName })}</Label>
            <Textarea
              id={`reason-${id}`}
              ref={reasonRef}
              rows={3}
              maxLength={REVIEW_REASON_MAX}
              value={reason}
              aria-invalid={invalid || undefined}
              aria-describedby={`reason-hint-${id}`}
              disabled={pending}
              onChange={(event) => {
                setReason(event.target.value);
                if (invalid && validateReviewReason(event.target.value) === "ok") setInvalid(false);
              }}
            />
            <ReasonFieldHint
              id={`reason-hint-${id}`}
              value={reason}
              invalid={invalid}
              hint={t("reasonHelp", { min: REVIEW_REASON_MIN, max: REVIEW_REASON_MAX })}
              error={t("reasonError", { min: REVIEW_REASON_MIN })}
            />
            <div role="group" aria-label={t("quickLabel")} className="flex flex-wrap gap-1.5">
              {QUICK_KEYS.map((key) => (
                <Button
                  key={key}
                  type="button"
                  variant="outline"
                  size="xs"
                  className="max-md:min-h-11"
                  disabled={pending}
                  onClick={() => addQuick(t(`quick.${key}`))}
                >
                  {t(`quick.${key}`).replace(/\.$/, "")}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button key="reject-send" type="button" loading={pending} className="max-md:min-h-11" onClick={() => void sendReject()}>
              <RotateCcw aria-hidden="true" />
              {t("reject")}
            </Button>
            <Button
              key="reject-cancel"
              type="button"
              variant="ghost"
              className="max-md:min-h-11"
              disabled={pending}
              onClick={() => {
                restoreRejectFocus.current = true;
                setMode(null);
                setInvalid(false);
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        </>
      ) : showDecision ? (
        <>
          {mode === "comment" && canApprove && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`comment-${id}`}>{t("commentLabel")}</Label>
              <Textarea
                id={`comment-${id}`}
                rows={2}
                maxLength={COMMENT_MAX}
                value={comment}
                autoFocus
                aria-describedby={`comment-hint-${id}`}
                disabled={pending}
                onChange={(event) => setComment(event.target.value)}
              />
              <span id={`comment-hint-${id}`} className="text-muted-foreground text-xs">
                {t("commentHelp", { max: COMMENT_MAX })}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {canApprove && (
              <Button
                type="button"
                data-primary-action={!blocked ? "" : undefined}
                loading={pending}
                disabled={blocked}
                className="max-md:min-h-11"
                onClick={() => void approve()}
              >
                <CheckCircle2 aria-hidden="true" />
                {t("approve")}
              </Button>
            )}
            {canReject && (
              <Button
                key="reject-open"
                ref={rejectRef}
                type="button"
                variant="outline"
                data-primary-action={blocked || !canApprove ? "" : undefined}
                disabled={pending}
                className="max-md:min-h-11"
                onClick={() => {
                  setMode("reject");
                }}
              >
                <RotateCcw aria-hidden="true" />
                {t("reject")}
              </Button>
            )}
            {canApprove && !blocked && mode !== "comment" && (
              <Button type="button" variant="ghost" className="max-md:min-h-11" disabled={pending} onClick={() => setMode("comment")}>
                <ScrollText aria-hidden="true" />
                {t("comment")}
              </Button>
            )}
          </div>
        </>
      ) : null}
    </article>
  );
}

/** Compact line of a decided certificate. */
export function CertificateItemMini({ item }: { item: CertificateBulkImportItem }) {
  const t = useTranslations("certificate_bulk_imports");
  const dates = useCertificateDates();
  const when = dates.moment(item.reviewed_at ?? new Date().toISOString());
  const by = item.reviewed_by?.name;
  const approved = item.status === "APPROVED";
  return (
    <li id={`item-${item.item_id}`}>
      <div className="flex items-start gap-3 rounded-lg border bg-card px-3 py-2.5">
        <CertificateItemArt item={item} size={32} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="font-medium text-sm">{itemTitle(item)}</b>
          {approved ? (
            <span className="text-muted-foreground text-xs">
              {by ? t("mini.approvedBy", { by, date: when }) : when}
              {item.approval_comment ? <> · «{item.approval_comment}»</> : null}
            </span>
          ) : (
            <span className="text-muted-foreground text-xs">
              {item.rejection_reason ? <>«{item.rejection_reason}» · </> : null}
              {by ? t("mini.approvedBy", { by, date: when }) : when}
            </span>
          )}
          {item.instructor_conflict && approved && (
            <span className="text-muted-foreground text-xs">{t("mini.keptInstructor")}</span>
          )}
        </div>
        <ItemStatusChip status={item.status} />
      </div>
    </li>
  );
}
