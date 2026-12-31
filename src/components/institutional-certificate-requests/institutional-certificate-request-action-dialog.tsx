"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { ReasonFieldHint } from "@/components/shared/reason-field-hint";
import { InstitutionalRequestInsignia } from "@/components/institutional-certificate-requests/institutional-request-insignia";
import {
  applicantNameOf,
  firstName,
  shortName,
} from "@/components/institutional-certificate-requests/institutional-request-model";
import {
  REJECT_REASON_KEYS,
  resolveDecisionError,
  type ResolvedDecisionError,
} from "@/components/institutional-certificate-requests/institutional-request-errors";
import { getActionErrorMessage } from "@/lib/api/action-error";
import { useFormatDate } from "@/lib/format-locale";
import { REVIEW_REASON_MAX, REVIEW_REASON_MIN } from "@/lib/review/reason";
import {
  approveInstitutionalCertificateRequest,
  rejectInstitutionalCertificateRequest,
  type InstitutionalCertificateRequest,
} from "@/lib/api/institutional-certificate-requests";

type Action = "approve" | "reject";

export const APPROVAL_COMMENT_MAX = 1000;

type FormValues = {
  comment: string;
  reason: string;
};

const QUICK_REASONS = ["illegible", "otherClass", "differentDate", "otherName"] as const;
type QuickReason = (typeof QUICK_REASONS)[number];

function trimOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export interface InstitutionalCertificateRequestActionDialogProps {
  open: boolean;
  action: Action;
  request: InstitutionalCertificateRequest;
  /** Text the rejection starts with (the cotejo writes it). */
  initialReason?: string;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  /** The way out of a conflict: reload the request as it is now. */
  onReload?: () => void;
  /** The way out of data that cannot pass: open the rejection with this reason written. */
  onRejectInstead?: (reason: string) => void;
}

/**
 * Validate (optional comment) or reject (quick reasons plus free text of 5 to 500).
 * A failed decision keeps the dialog open and says, in its own words, what
 * happened and what to do next; a toast would vanish before the reviewer can act.
 */
export function InstitutionalCertificateRequestActionDialog({
  open,
  action,
  request,
  initialReason = "",
  onOpenChange,
  onSuccess,
  onReload,
  onRejectInstead,
}: InstitutionalCertificateRequestActionDialogProps) {
  const t = useTranslations("institutional_certificate_requests.dialog");
  const tReasons = useTranslations("institutional_certificate_requests.reasons");
  const tErrors = useTranslations("institutional_certificate_requests.errors");
  const tEffect = useTranslations("institutional_certificate_requests.detail.effect");
  const formatDate = useFormatDate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failure, setFailure] = useState<{ resolved: ResolvedDecisionError; fallback: string } | null>(null);
  const isReject = action === "reject";

  const name = applicantNameOf(request);
  const addressee = firstName(name);
  const certificateDate = request.completed_at ? formatDate(request.completed_at) : "—";

  const schema = useMemo(
    () =>
      z.object({
        comment: z.string().max(APPROVAL_COMMENT_MAX, t("approve.tooLong", { max: APPROVAL_COMMENT_MAX })),
        reason: isReject
          ? z
              .string()
              .trim()
              .min(REVIEW_REASON_MIN, t("reject.tooShort", { min: REVIEW_REASON_MIN, max: REVIEW_REASON_MAX, name: addressee }))
              .max(REVIEW_REASON_MAX, t("reject.tooLong", { max: REVIEW_REASON_MAX }))
          : z.string(),
      }),
    [addressee, isReject, t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { comment: "", reason: initialReason },
  });

  // A reason written elsewhere (the cotejo, a way out of an error) lands in the field.
  useEffect(() => {
    if (open && isReject) form.setValue("reason", initialReason);
  }, [form, initialReason, isReject, open]);

  function handleClose(nextOpen: boolean) {
    if (isSubmitting) return;
    if (!nextOpen) {
      form.reset({ comment: "", reason: "" });
      setFailure(null);
    }
    onOpenChange(nextOpen);
  }

  function quickReason(id: QuickReason) {
    const text =
      id === "illegible"
        ? tReasons("illegible")
        : id === "otherClass"
          ? tReasons("otherClass", { class: request.class_name })
          : id === "differentDate"
            ? tReasons("differentDate", { date: certificateDate })
            : tReasons("otherName", { name });
    form.setValue("reason", text, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
    form.clearErrors("reason");
    setFailure(null);
  }

  const submit = form.handleSubmit(async (values) => {
    setIsSubmitting(true);
    setFailure(null);

    try {
      if (isReject) {
        await rejectInstitutionalCertificateRequest(request.request_id, {
          expected_revision: request.revision,
          reason: values.reason.trim(),
        });
        toast.success(t("rejected", { name: shortName(name) }));
      } else {
        await approveInstitutionalCertificateRequest(request.request_id, {
          expected_revision: request.revision,
          comment: trimOptional(values.comment),
        });
        // Approval = institutional validation approved, NOT "class registered"
        toast.success(t("approved", { name: shortName(name) }));
      }
      form.reset({ comment: "", reason: "" });
      onSuccess();
    } catch (error) {
      setFailure({ resolved: resolveDecisionError(error), fallback: getActionErrorMessage(error, t("generic")) });
    } finally {
      setIsSubmitting(false);
    }
  });

  function rejectReasonFor(key: keyof typeof REJECT_REASON_KEYS): string {
    return REJECT_REASON_KEYS[key] === "DATE_REQUIRED" ? tReasons("dateRequired") : tReasons("ageBelowMinimum");
  }

  function renderFailure() {
    if (!failure) return null;
    const { resolved } = failure;
    if (!resolved.known) {
      return (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{failure.fallback}</span>
        </div>
      );
    }
    const reasonKey = resolved.key in REJECT_REASON_KEYS ? (resolved.key as keyof typeof REJECT_REASON_KEYS) : null;
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {resolved.key === "AGE_BELOW_MINIMUM" && resolved.age !== undefined && resolved.minimumAge !== undefined
              ? tErrors("AGE_BELOW_MINIMUM_DETAIL", { name: addressee, age: resolved.age, min: resolved.minimumAge })
              : tErrors(resolved.key, { name: addressee })}
          </span>
        </div>
        {resolved.outcome === "reload" && onReload ? (
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={onReload}>
            {tErrors("actions.reload")}
          </Button>
        ) : null}
        {resolved.outcome === "reject" && reasonKey && onRejectInstead && !isReject ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => onRejectInstead(rejectReasonFor(reasonKey))}
          >
            {tErrors("actions.reject")}
          </Button>
        ) : null}
        {resolved.outcome === "profile" ? (
          <Button type="button" variant="outline" size="sm" className="self-start" asChild>
            <a href={`/dashboard/users/${request.user_id}`} target="_blank" rel="noreferrer">
              {tErrors("actions.profile")}
            </a>
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isReject ? t("reject.title") : t("approve.title")}</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <InstitutionalRequestInsignia assetCode={request.asset_code} label={request.class_name} size={32} />
          <div className="min-w-0">
            <p className="truncate font-medium text-sm">{name}</p>
            <DialogDescription className="text-xs">
              {t("summary", { class: request.class_name, date: certificateDate })}
            </DialogDescription>
          </div>
        </div>

        {!isReject ? (
          <p className="text-sm">
            {tEffect("text", { class: request.class_name, name: shortName(name), date: certificateDate })}
          </p>
        ) : null}

        {renderFailure()}

        <Form {...form}>
          <form onSubmit={submit} className="flex flex-col gap-4">
            {isReject ? (
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <Label htmlFor="institutional-reason">{t("reject.reasonLabel")}</Label>
                    <div role="group" aria-label={t("reject.quickLabel")} className="flex flex-wrap gap-1.5">
                      {QUICK_REASONS.map((quick) => (
                        <Button
                          key={quick}
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={isSubmitting}
                          onClick={() => quickReason(quick)}
                        >
                          {t(`quick.${quick}`)}
                        </Button>
                      ))}
                    </div>
                    <FormControl>
                      <Textarea
                        {...field}
                        id="institutional-reason"
                        rows={4}
                        aria-describedby="institutional-reason-hint"
                        maxLength={REVIEW_REASON_MAX}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <ReasonFieldHint
                      id="institutional-reason-hint"
                      value={field.value}
                      invalid={Boolean(form.formState.errors.reason)}
                      error={form.formState.errors.reason?.message}
                      hint={t("reject.hint", { name: addressee, min: REVIEW_REASON_MIN, max: REVIEW_REASON_MAX })}
                    />
                  </FormItem>
                )}
              />
            ) : (
              <FormField
                control={form.control}
                name="comment"
                render={({ field }) => (
                  <FormItem>
                    <Label htmlFor="institutional-comment">
                      {t("approve.commentLabel")} <span className="font-normal text-muted-foreground">{t("approve.optional")}</span>
                    </Label>
                    <FormControl>
                      <Textarea
                        {...field}
                        id="institutional-comment"
                        rows={3}
                        aria-describedby="institutional-comment-hint"
                        maxLength={APPROVAL_COMMENT_MAX}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <div id="institutional-comment-hint" className="flex items-start justify-between gap-3 text-xs">
                      {form.formState.errors.comment ? (
                        <span role="alert" className="text-destructive">
                          {form.formState.errors.comment.message}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{t("approve.hint")}</span>
                      )}
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        {t("approve.counter", { count: field.value.length, max: APPROVAL_COMMENT_MAX })}
                      </span>
                    </div>
                  </FormItem>
                )}
              />
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleClose(false)} disabled={isSubmitting}>
                {t("cancel")}
              </Button>
              <Button loading={isSubmitting} type="submit" variant={isReject ? "destructive" : "default"}>
                {isReject ? t("reject.cta") : t("approve.cta")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
