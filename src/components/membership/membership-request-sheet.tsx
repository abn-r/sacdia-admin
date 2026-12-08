"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ReviewSheet } from "@/components/requests/review-sheet";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { useConsentErrorMessage } from "@/components/membership/use-consent-error-message";
import {
  approveMembershipRequest,
  getConsentErrorCode,
  rejectMembershipRequest,
  type MembershipRequest,
} from "@/lib/api/membership-requests";
import { ApiError } from "@/lib/api/client";
import { useFormatDate, useFormatDateTime } from "@/lib/format-locale";
import { useRoleLabel } from "@/lib/auth/role-labels";

export function membershipUserName(user?: MembershipRequest["users"]): string {
  if (!user) return "—";
  const parts = [user.name, user.paternal_last_name, user.maternal_last_name].filter(Boolean);
  if (parts.length > 0) return parts.join(" ");
  return user.email ?? "—";
}

interface MembershipRequestSheetProps {
  clubSectionId: number;
  request: MembershipRequest;
  /** Only reviewers with club_members:approve can approve or reject. */
  canReview: boolean;
  /** Open straight on the reason form. */
  startRejecting?: boolean;
  /** Previous/next over the table rows; a decision then opens the next one. */
  navigation?: QueueNavigation;
  onOpenChange: (open: boolean) => void;
  /** The list changed (approved, rejected or found stale): refresh it. */
  onDone: () => void;
}

/**
 * Side sheet for a membership request that needs no guardian form (adults and
 * minors whose form is already verified). Rejecting happens inside it.
 */
export function MembershipRequestSheet({
  clubSectionId,
  request,
  canReview,
  startRejecting = false,
  navigation,
  onOpenChange,
  onDone,
}: MembershipRequestSheetProps) {
  const t = useTranslations("membership");
  const tq = useTranslations("queues.requests.membership.sheet");
  const translateRole = useRoleLabel();
  const formatDate = useFormatDate();
  const formatDateTime = useFormatDateTime();
  const consentErrorMessage = useConsentErrorMessage();
  const name = membershipUserName(request.users);
  const expiry = request.effective_expires_at ?? request.expires_at ?? null;
  const tAge = useTranslations("queues.requests.membership.sheet.ageConfirm");
  const needsAgeConfirmation = request.age_confirmation_required === true;
  const declaredAge = request.declared_age ?? null;
  const [ageDialogOpen, setAgeDialogOpen] = useState(false);
  const [ageChecked, setAgeChecked] = useState(false);
  const [ageBusy, setAgeBusy] = useState(false);
  const [ageError, setAgeError] = useState<string | null>(null);
  const [shownId, setShownId] = useState(request.assignment_id);

  // Moving to another request starts its review from scratch.
  if (shownId !== request.assignment_id) {
    setShownId(request.assignment_id);
    setAgeDialogOpen(false);
    setAgeChecked(false);
    setAgeBusy(false);
    setAgeError(null);
  }

  /** Stale list: the server wants the age confirmed. Re-sync, say so, close. */
  function handleAgeConfirmationRequired() {
    toast.error(consentErrorMessage("MR_DECLARED_AGE_CONFIRMATION_REQUIRED"));
    onDone();
    onOpenChange(false);
  }

  async function confirmWithAge() {
    setAgeBusy(true);
    setAgeError(null);
    try {
      await approveMembershipRequest(clubSectionId, request.assignment_id, true);
      toast.success(t("toasts.approved", { name }));
      setAgeDialogOpen(false);
      onDone();
      if (navigation) navigation.advance();
      else onOpenChange(false);
    } catch (error) {
      setAgeDialogOpen(false);
      if (getConsentErrorCode(error) === "MR_DECLARED_AGE_CONFIRMATION_REQUIRED") {
        handleAgeConfirmationRequired();
      } else {
        if (getConsentErrorCode(error)) onDone();
        setAgeError(messageOf(error));
      }
    } finally {
      setAgeBusy(false);
    }
  }

  function messageOf(error: unknown): string {
    if (getConsentErrorCode(error)) return consentErrorMessage(error, "approve");
    return error instanceof ApiError ? error.message : t("errors.approve");
  }

  return (
    <ReviewSheet
      open
      onOpenChange={onOpenChange}
      {...(navigation ? { navigation } : {})}
      itemKey={request.assignment_id}
      title={tq("title", { name })}
      description={tq("description", { date: request.created_at ? formatDate(request.created_at) : "—" })}
      startRejecting={startRejecting}
      errorMessage={messageOf}
      error={ageError}
      busy={ageBusy}
      {...(canReview
        ? {
            ...(needsAgeConfirmation
              ? {
                  primary: (
                    <Button
                      type="button"
                      disabled={ageBusy}
                      onClick={() => {
                        setAgeChecked(false);
                        setAgeError(null);
                        setAgeDialogOpen(true);
                      }}
                    >
                      {tq("approve")}
                    </Button>
                  ),
                }
              : {}),
            approve: {
              label: tq("approve"),
              onConfirm: async () => {
                try {
                  await approveMembershipRequest(clubSectionId, request.assignment_id);
                } catch (error) {
                  if (getConsentErrorCode(error) === "MR_DECLARED_AGE_CONFIRMATION_REQUIRED") {
                    handleAgeConfirmationRequired();
                    return;
                  }
                  // A stale list (e.g. consent not verified yet): re-sync, then explain.
                  if (getConsentErrorCode(error)) onDone();
                  throw error;
                }
                toast.success(t("toasts.approved", { name }));
                onDone();
              },
            },
            reject: {
              label: tq("rejectAction"),
              confirmLabel: tq("rejectConfirm"),
              audience: tq("rejectAudience"),
              onConfirm: async (reason: string) => {
                await rejectMembershipRequest(clubSectionId, request.assignment_id, reason);
                toast.success(t("toasts.rejected", { name }));
                onDone();
              },
            },
          }
        : {})}
    >
      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">{tq("person")}</dt>
          <dd className="mt-0.5">
            {name}
            {request.users?.email ? <span className="block text-muted-foreground">{request.users.email}</span> : null}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{tq("role")}</dt>
          <dd className="mt-0.5">{translateRole(request.roles?.role_name ?? "member")}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{tq("expires")}</dt>
          <dd className="mt-0.5 tabular-nums">{expiry ? formatDateTime(expiry) : "—"}</dd>
        </div>
        {request.consent?.status === "verified" ? (
          <div>
            <dt className="text-xs text-muted-foreground">{tq("guardianForm")}</dt>
            <dd className="mt-0.5">{tq("guardianFormVerified")}</dd>
          </div>
        ) : null}
      </dl>
      <AlertDialog
        open={ageDialogOpen}
        onOpenChange={(next) => {
          if (!ageBusy) setAgeDialogOpen(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tAge("title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {declaredAge !== null
                ? tAge("description", { name, age: declaredAge })
                : tAge("descriptionNoAge", { name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-start gap-2">
            <Checkbox
              id="declared-age-confirmed"
              checked={ageChecked}
              disabled={ageBusy}
              onCheckedChange={(checked) => setAgeChecked(checked === true)}
              className="mt-0.5"
            />
            <Label htmlFor="declared-age-confirmed" className="text-sm leading-snug">
              {tAge("checkbox")}
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={ageBusy}>{tAge("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!ageChecked || ageBusy}
              onClick={(event) => {
                event.preventDefault();
                void confirmWithAge();
              }}
            >
              {tAge("confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ReviewSheet>
  );
}
