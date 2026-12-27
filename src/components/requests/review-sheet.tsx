"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/client";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";

export const REVIEW_REASON_MIN = 5;
export const REVIEW_REASON_MAX = 500;

export interface ReviewSheetApprove {
  label: string;
  /** Receives the optional comment (trimmed, `undefined` when empty). */
  onConfirm: (comment: string | undefined) => void | Promise<void>;
  /** Shows an optional comment field above the buttons. */
  comment?: { label: string; hint?: string };
  disabled?: boolean;
}

export interface ReviewSheetReject {
  /** Footer button that switches to the reason form, e.g. "Rechazar…". */
  label: string;
  /** Destructive confirm button, e.g. "Rechazar traslado". */
  confirmLabel: string;
  /** Who will read the reason, e.g. "La persona y su director verán este motivo." */
  audience: string;
  /** Receives the trimmed reason (5–500 characters). */
  onConfirm: (reason: string) => void | Promise<void>;
  /** Label of the reason field; defaults to the rejection one. */
  reasonLabel?: string;
  /** `false` for an action that is not destructive. */
  destructive?: boolean;
  /** Maps this action's failure to the inline message; wins over the sheet's. */
  errorMessage?: (error: unknown) => string;
}

export interface ReviewSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Wide sheet for content that needs room (the guardian form). */
  wide?: boolean;
  children: ReactNode;
  approve?: ReviewSheetApprove;
  /** Custom primary action (review mode only), used instead of `approve`. */
  primary?: ReactNode;
  reject?: ReviewSheetReject;
  /** A second action that also needs a reason, next to `reject` (e.g. send back). */
  returnAction?: ReviewSheetReject;
  /** Open straight on the reason form (row action "Rechazar"). */
  startRejecting?: boolean;
  /** Blocks every footer action while the caller is busy (e.g. an upload). */
  busy?: boolean;
  /** Message shown above the footer; wins over errors raised by the actions. */
  error?: string | null;
  /** Maps a rejected `onConfirm` to the inline message. */
  errorMessage?: (error: unknown) => string;
  /**
   * Previous/next over the visible list. With it, a decision opens the next
   * item instead of closing the sheet (`navigation.advance`).
   */
  navigation?: QueueNavigation;
  /** Identity of the item shown; a change resets the reason and comment. */
  itemKey?: string | number;
}

type ReasonForm = "reject" | "return";

/**
 * Side sheet for reviewing one request. "Rechazar…" swaps the footer to a
 * required reason form that says who will read it: there is never a second
 * dialog. Actions resolve to close the sheet; a rejection keeps it open with
 * the message inline.
 */
export function ReviewSheet({
  open,
  onOpenChange,
  title,
  description,
  wide = false,
  children,
  approve,
  primary,
  reject,
  returnAction,
  startRejecting = false,
  busy = false,
  error: externalError = null,
  errorMessage,
  navigation,
  itemKey,
}: ReviewSheetProps) {
  const t = useTranslations("queues.requests.sheet");
  const base = useId();
  const initialForm: ReasonForm | null = startRejecting && reject !== undefined ? "reject" : null;
  const [form, setForm] = useState<ReasonForm | null>(initialForm);
  // Which action the typed reason belongs to: it never carries over to the other.
  const [reasonOwner, setReasonOwner] = useState<ReasonForm | null>(initialForm);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [shownKey, setShownKey] = useState(itemKey);

  // Moving to another item starts its review from scratch.
  if (shownKey !== itemKey) {
    setShownKey(itemKey);
    setForm(initialForm);
    setReasonOwner(initialForm);
    setReason("");
    setComment("");
    setAttempted(false);
    setActionError(null);
  }

  const locked = pending || busy;
  const trimmedReason = reason.trim();
  const reasonTooShort = trimmedReason.length < REVIEW_REASON_MIN;
  const reasonTooLong = trimmedReason.length > REVIEW_REASON_MAX;
  const reasonError =
    attempted && reasonTooShort
      ? t("reasonTooShort", { min: REVIEW_REASON_MIN })
      : reasonTooLong
        ? t("reasonTooLong", { max: REVIEW_REASON_MAX })
        : null;
  const error = externalError ?? actionError;
  const reasonAction = form === "reject" ? reject : form === "return" ? returnAction : undefined;

  function messageOf(caught: unknown, own?: (error: unknown) => string): string {
    if (own) return own(caught);
    if (errorMessage) return errorMessage(caught);
    return caught instanceof ApiError ? caught.message : t("unexpected");
  }

  async function run(action: () => void | Promise<void>, own?: (error: unknown) => string) {
    setPending(true);
    setActionError(null);
    try {
      await action();
      if (navigation) navigation.advance();
      else onOpenChange(false);
    } catch (caught) {
      setActionError(messageOf(caught, own));
    } finally {
      setPending(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (locked && !next) return;
    onOpenChange(next);
  }

  function openReasonForm(next: ReasonForm) {
    if (next !== reasonOwner) {
      setReason("");
      setAttempted(false);
      setReasonOwner(next);
    }
    setActionError(null);
    setForm(next);
  }

  function confirmReason() {
    if (!reasonAction) return;
    setAttempted(true);
    if (reasonTooShort || reasonTooLong) return;
    void run(() => reasonAction.onConfirm(trimmedReason), reasonAction.errorMessage);
  }

  function backToReview() {
    setForm(null);
    setAttempted(false);
    setActionError(null);
  }

  const reasonId = `${base}-reason`;
  const hintId = `${base}-reason-hint`;
  const commentId = `${base}-comment`;

  const reasonButton = (action: ReviewSheetReject, next: ReasonForm) => (
    <Button type="button" variant="outline" disabled={locked} onClick={() => openReasonForm(next)}>
      {action.label}
    </Button>
  );

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        className={`flex data-[side=right]:w-full flex-col gap-0 p-0 ${wide ? "data-[side=right]:sm:max-w-2xl" : "data-[side=right]:sm:max-w-md"}`}
      >
        {navigation ? <QueueSheetNav navigation={navigation} disabled={locked} /> : null}
        <SheetHeader className={`border-b ${navigation ? "pr-40" : "pr-14"}`}>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>

        <SheetFooter className="gap-3 border-t">
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {reasonAction ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={reasonId}>
                  {reasonAction.reasonLabel ?? t("reasonLabel")}
                  <span className="ml-0.5 text-destructive" aria-hidden="true">
                    *
                  </span>
                </Label>
                <Textarea
                  id={reasonId}
                  rows={3}
                  value={reason}
                  maxLength={REVIEW_REASON_MAX + 100}
                  disabled={locked}
                  aria-invalid={reasonError ? true : undefined}
                  aria-describedby={hintId}
                  onChange={(event) => setReason(event.target.value)}
                />
                <p
                  id={hintId}
                  className={`text-xs ${reasonError ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {reasonError ?? `${reasonAction.audience} ${t("reasonHint", { min: REVIEW_REASON_MIN, max: REVIEW_REASON_MAX })}`}
                </p>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button type="button" variant="outline" disabled={locked} onClick={backToReview}>
                  {t("back")}
                </Button>
                <Button
                  type="button"
                  variant={reasonAction.destructive === false ? "default" : "destructive-solid"}
                  loading={pending}
                  disabled={locked}
                  onClick={confirmReason}
                >
                  {reasonAction.confirmLabel}
                </Button>
              </div>
            </>
          ) : (
            <>
              {approve?.comment ? (
                <div className="space-y-1.5">
                  <Label htmlFor={commentId}>{approve.comment.label}</Label>
                  <Textarea
                    id={commentId}
                    rows={2}
                    value={comment}
                    maxLength={REVIEW_REASON_MAX}
                    disabled={locked}
                    onChange={(event) => setComment(event.target.value)}
                  />
                  {approve.comment.hint ? (
                    <p className="text-xs text-muted-foreground">{approve.comment.hint}</p>
                  ) : null}
                </div>
              ) : null}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                {reject && returnAction ? (
                  <div className="flex flex-col-reverse gap-2 sm:flex-row">
                    {reasonButton(reject, "reject")}
                    {reasonButton(returnAction, "return")}
                  </div>
                ) : reject ? (
                  reasonButton(reject, "reject")
                ) : returnAction ? (
                  reasonButton(returnAction, "return")
                ) : (
                  <Button type="button" variant="outline" disabled={locked} onClick={() => handleOpenChange(false)}>
                    {t("close")}
                  </Button>
                )}
                {primary ??
                  (approve ? (
                    <Button
                      type="button"
                      loading={pending}
                      disabled={locked || approve.disabled}
                      onClick={() => void run(() => approve.onConfirm(comment.trim() || undefined))}
                    >
                      {approve.label}
                    </Button>
                  ) : null)}
              </div>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
