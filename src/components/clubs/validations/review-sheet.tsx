"use client";

import { useEffect, useId, useMemo, useRef, useState, type MutableRefObject } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { ReasonFieldHint } from "@/components/shared/reason-field-hint";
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
import { ApiError } from "@/lib/api/client";
import type { ReviewFile } from "@/lib/evidence-review/files";
import { useToastError } from "@/lib/feedback/toast-retry";
import { REVIEW_REASON_MAX, validateReviewReason } from "@/lib/review/reason";
import {
  getProposalErrorKey,
  isInstructorInvalidError,
  isStaleProposalError,
} from "@/components/honor-instructor-proposals/honor-instructor-proposal-errors";

import { FileViewer } from "./evidence-files";
import { approveRow, rejectRow } from "./queue-decisions";
import { useEvidenceDetail, useEvidenceHistory } from "./queue-hooks";
import { rowPlace, rowTitle, type PendingRow, type QueueRow } from "./queue-model";
import {
  buildHonorFiles,
  ClassBody,
  DetailBlock,
  HistorySection,
  HonorBody,
  PendingStateLine,
  PreviousRejection,
  previousRejection,
  ProposalBody,
  ProposalStateLine,
  ResolvedBody,
} from "./review-bodies";
import { RowImage } from "./review-bits";

export type SheetDecision = "approved" | "rejected";

type SheetProps = {
  row: QueueRow | null;
  navigation: QueueNavigation;
  onClose: () => void;
  /** A decision was saved: the parent toasts, hides the row, advances and reloads. */
  onDecided: (row: PendingRow, decision: SheetDecision) => void;
  /** The row is gone (someone else decided it): reload and move on without a toast of success. */
  onGone: (row: PendingRow) => void;
};

/**
 * One side sheet for every kind of decision (specialty, class requirement,
 * instructor change) and for the already resolved ones, read-only.
 */
export function ReviewSheet({ row, navigation, onClose, onDecided, onGone }: SheetProps) {
  // The viewer, when open, takes the first Escape: it goes back to the list of requirements.
  const escapeRef = useRef<(() => boolean) | null>(null);
  return (
    <Sheet open={row !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <SheetContent
        className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[672px]"
        onEscapeKeyDown={(event) => {
          if (escapeRef.current?.()) event.preventDefault();
        }}
      >
        {row ? (
          <SheetBody
            key={row.key}
            row={row}
            navigation={navigation}
            onDecided={onDecided}
            onGone={onGone}
            escapeRef={escapeRef}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function SheetBody({
  row,
  navigation,
  onDecided,
  onGone,
  escapeRef,
}: {
  row: QueueRow;
  navigation: QueueNavigation;
  onDecided: SheetProps["onDecided"];
  onGone: SheetProps["onGone"];
  escapeRef: MutableRefObject<(() => boolean) | null>;
}) {
  const t = useTranslations("queues.classes");
  const tSheet = useTranslations("queues.classes.sheet");
  const tErrors = useTranslations("honor_instructor_proposals.errors");
  const toastError = useToastError();
  const reasonId = useId();
  const place = rowPlace(row);
  const pending = row.kind === "resolved" ? null : row;

  const [viewer, setViewer] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<SheetDecision | null>(null);
  const [onlyReject, setOnlyReject] = useState(false);

  useEffect(() => {
    escapeRef.current = () => {
      if (viewer === null) return false;
      setViewer(null);
      return true;
    };
    return () => {
      escapeRef.current = null;
    };
  }, [escapeRef, viewer]);

  const evidenceKind = row.kind === "honor" || row.kind === "class" ? row.kind : null;
  const evidenceId = row.kind === "resolved" ? Number(row.item.id) : row.kind === "proposal" ? 0 : row.item.id;
  const resolvedEvidenceKind = row.kind === "resolved" && row.item.kind !== "proposal" ? row.item.kind : null;
  const detail = useEvidenceDetail(evidenceKind ?? "honor", evidenceId, evidenceKind !== null);
  const history = useEvidenceHistory(
    evidenceKind ?? resolvedEvidenceKind ?? "honor",
    evidenceId,
    evidenceKind !== null || resolvedEvidenceKind !== null,
  );

  const honorFiles = useMemo(
    () =>
      buildHonorFiles(detail.data?.honor_review_packet, {
        requirement: (number, text) => t("viewer.requirementCaption", { number, text }),
        general: t("viewer.general"),
        format: t("viewer.format"),
      }),
    [detail.data?.honor_review_packet, t],
  );
  const classFiles: ReviewFile[] = useMemo(
    () =>
      row.kind === "class"
        ? (detail.data?.files ?? []).map((file) => ({
            file,
            caption: [row.item.entity_name, row.item.module_name].filter(Boolean).join(" · "),
          }))
        : [],
    [detail.data?.files, row],
  );
  const viewerFiles = row.kind === "honor" ? honorFiles.files : classFiles;

  const reasonStatus = validateReviewReason(reason);
  const reasonInvalid = tried && reasonStatus !== "ok";
  const firstName = place.memberName.split(" ")[0] ?? place.memberName;
  const reasons = [t("reject.reasons.evidence"), t("reject.reasons.photos"), t("reject.reasons.unreadable")];

  async function decide(decision: SheetDecision) {
    if (!pending || busy) return;
    if (decision === "rejected" && reasonStatus !== "ok") {
      setTried(true);
      document.getElementById(reasonId)?.focus();
      return;
    }
    setBusy(decision);
    try {
      if (decision === "approved") await approveRow(pending);
      else await rejectRow(pending, reason.trim());
      onDecided(pending, decision);
    } catch (error) {
      if (pending.kind === "proposal") {
        if (decision === "approved" && isInstructorInvalidError(error)) setOnlyReject(true);
        toastError({
          title: tErrors(getProposalErrorKey(error)),
          ...(isStaleProposalError(error) || decision === "rejected" ? {} : { onRetry: () => void decide(decision) }),
        });
        if (isStaleProposalError(error)) onGone(pending);
      } else {
        const stale = error instanceof ApiError && (error.status === 404 || error.status === 409);
        toastError({
          title: error instanceof ApiError && error.message ? error.message : tSheet("decideError"),
          ...(stale ? {} : { onRetry: () => void decide(decision) }),
        });
        if (stale) onGone(pending);
      }
    } finally {
      setBusy(null);
    }
  }

  const more = (navigation.position?.total ?? 0) > 1;
  const kindLabel = t(`kinds.${row.kind === "resolved" ? row.item.kind : row.kind}`);
  const prevRejection =
    pending && pending.kind !== "proposal" ? previousRejection(history.data, pending.item.submitted_at) : null;

  return (
    <>
      <SheetHeader className="relative gap-3 border-b px-6 py-5">
        <div className="flex h-8 items-center pr-24 text-xs font-medium text-muted-foreground">{kindLabel}</div>
        <QueueSheetNav navigation={navigation} disabled={busy !== null} />
        <div className="flex items-center gap-3 pr-6">
          <RowImage row={row} size={48} />
          <div className="min-w-0">
            <SheetTitle className="text-lg font-semibold tracking-tight">{rowTitle(row)}</SheetTitle>
            <SheetDescription>
              {[place.memberName, place.club?.name, place.clubType?.name].filter(Boolean).join(" · ")}
            </SheetDescription>
          </div>
        </div>
      </SheetHeader>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {viewer !== null && viewerFiles.length > 0 ? (
          <FileViewer
            files={viewerFiles}
            index={Math.min(viewer, viewerFiles.length - 1)}
            backLabel={row.kind === "honor" ? t("viewer.backRequirements") : t("viewer.backFiles")}
            onIndexChange={setViewer}
            onClose={() => setViewer(null)}
          />
        ) : (
          <>
            {rejecting ? (
              <section aria-label={t("reject.title")} className="space-y-2.5 rounded-lg border p-3">
                <Label htmlFor={reasonId}>{t("reject.label")}</Label>
                <div role="group" aria-label={t("reject.frequent")} className="flex flex-wrap gap-1.5">
                  {reasons.map((text) => (
                    <Button
                      key={text}
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setReason(text);
                        document.getElementById(reasonId)?.focus();
                      }}
                    >
                      {text}
                    </Button>
                  ))}
                </div>
                <Textarea
                  id={reasonId}
                  autoFocus
                  value={reason}
                  maxLength={REVIEW_REASON_MAX}
                  rows={4}
                  placeholder={t("reject.placeholder", { name: firstName })}
                  aria-invalid={reasonInvalid || undefined}
                  aria-describedby={`${reasonId}-hint`}
                  onChange={(event) => {
                    setReason(event.target.value);
                    if (tried && validateReviewReason(event.target.value) === "ok") setTried(false);
                  }}
                />
                <ReasonFieldHint
                  id={`${reasonId}-hint`}
                  value={reason.trim()}
                  invalid={reasonInvalid}
                  hint={t("reject.hint", { name: firstName })}
                  error={t("reject.error")}
                />
              </section>
            ) : null}

            {onlyReject ? (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm">
                {tErrors("invalid")}
              </p>
            ) : null}

            {row.kind === "resolved" ? (
              <ResolvedBody row={row.item} history={history.data} historyLoading={history.isLoading} />
            ) : null}

            {row.kind === "proposal" ? (
              <>
                <ProposalStateLine item={row.item} />
                <ProposalBody row={row.item} />
              </>
            ) : null}

            {row.kind === "honor" || row.kind === "class" ? (
              <>
                <PendingStateLine item={row.item} />
                {prevRejection ? <PreviousRejection entry={prevRejection} member={place.memberName} /> : null}
                <DetailBlock loading={detail.isLoading} error={detail.error} onRetry={() => void detail.refetch()}>
                  {detail.data && row.kind === "honor" ? (
                    <HonorBody row={row.item} detail={detail.data} files={honorFiles} onOpenFile={setViewer} />
                  ) : null}
                  {detail.data && row.kind === "class" ? (
                    <ClassBody row={row.item} detail={detail.data} files={classFiles} onOpenFile={setViewer} />
                  ) : null}
                </DetailBlock>
                <HistorySection entries={history.data} loading={history.isLoading} />
              </>
            ) : null}
          </>
        )}
      </div>

      {pending ? (
        <SheetFooter className="flex-row items-center gap-2 border-t px-6 py-4">
          {rejecting ? (
            <>
              <Button
                type="button"
                variant="ghost"
                disabled={busy !== null}
                onClick={() => {
                  setRejecting(false);
                  setTried(false);
                }}
              >
                {t("reject.cancel")}
              </Button>
              <span className="flex-1" />
              <Button
                type="button"
                variant="destructive"
                loading={busy === "rejected"}
                disabled={busy !== null}
                onClick={() => void decide("rejected")}
              >
                <XCircle aria-hidden="true" />
                {t("reject.confirm")}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy !== null} onClick={() => setRejecting(true)}>
                {t("reject.start")}
              </Button>
              <span className="flex-1" />
              <Button
                type="button"
                loading={busy === "approved"}
                disabled={busy !== null || onlyReject || (detail.isLoading && evidenceKind !== null)}
                onClick={() => void decide("approved")}
              >
                <CheckCircle2 aria-hidden="true" />
                {more ? t("approve.andNext") : t("approve.last")}
              </Button>
            </>
          )}
        </SheetFooter>
      ) : null}
    </>
  );
}
