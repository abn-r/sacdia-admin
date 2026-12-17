"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarX2,
  CheckCircle2,
  Clock,
  FileSearch,
  Info,
  Lock,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ErrorState } from "@/components/shared/error-state";
import { Segmented } from "@/components/shared/segmented";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  classifyServiceCredentialError,
  SERVICE_CREDENTIALS_KEY,
  SERVICE_CREDENTIALS_LIST_KEY,
  serviceCredentialDetailKey,
  ServiceCredentialStatusBadge,
  todayIsoDate,
  useRoleLabel,
  useSectionName,
  useServiceCredentialErrorMessage,
  useShortDate,
} from "@/components/service-credentials/service-credential-shared";
import { SignedFilePreview } from "@/components/service-credentials/signed-file-preview";
import {
  SERVICE_CREDENTIAL_REASON_MAX,
  SERVICE_CREDENTIAL_REASON_MIN,
  approveServiceCredential,
  getServiceCredentialReview,
  rejectServiceCredential,
  type ServiceCredentialOther,
  type ServiceCredentialReviewDetail,
} from "@/lib/api/service-credentials";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import { useFormatDate } from "@/lib/format-locale";
import {
  dayAfter,
  daysAgo,
  validityOf,
  vigenciaDate,
  waitingDays,
  addYears,
  type VigenciaChoice,
} from "@/lib/service-credentials/view";
import { cn } from "@/lib/utils";

type Props = {
  credentialId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Previous/next over the rows of the current page; a decision opens the next one. */
  navigation?: QueueNavigation;
  /** The reviewer sees 2 or more local fields: the facts list names the field. */
  showField?: boolean;
  /** «Ver esa constancia»: switch the sheet to another constancia of the person. */
  onSelect?: (id: string) => void;
};

const SCREEN_ID = "service-credentials-review";
const BLOCK_HEAD = "flex items-baseline justify-between gap-3 text-sm font-semibold text-foreground";
const REASON_KEYS = ["unreadable", "missingSignature", "nameMismatch", "notTenHours"] as const;

function displayName(detail: ServiceCredentialReviewDetail): string {
  return detail.user.name?.trim() || detail.user.user_id;
}

const bold = (chunks: ReactNode) => <b className="font-medium text-foreground">{chunks}</b>;

/**
 * Side sheet: the current state in one sentence, the document, the facts, the
 * person's other constancias and, at the foot, the decision. The detail is
 * always refetched on open (`gcTime: 0`): its signed file URL lives 15 minutes.
 */
export function ServiceCredentialReviewSheet({ credentialId, open, onOpenChange, navigation, showField = false, onSelect }: Props) {
  const t = useTranslations("service_credentials");
  const shortDate = useShortDate();
  const roleLabel = useRoleLabel();
  const sectionName = useSectionName();
  const errorMessage = useServiceCredentialErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { canCapability } = useScreenAccess();
  const canApprove = canCapability(SCREEN_ID, "approve");
  const canReject = canCapability(SCREEN_ID, "reject");

  const [vigencia, setVigencia] = useState<VigenciaChoice>("none");
  const [customDate, setCustomDate] = useState("");
  const [expiresError, setExpiresError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Reject happens inside the sheet: the reason is required and replaces the footer actions.
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonTouched, setReasonTouched] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  const [shownId, setShownId] = useState(credentialId);
  // Moving to another constancia starts its review from scratch.
  if (shownId !== credentialId) {
    setShownId(credentialId);
    resetLocalState();
  }

  const query = useQuery({
    queryKey: serviceCredentialDetailKey(credentialId ?? ""),
    queryFn: () => getServiceCredentialReview(credentialId as string),
    enabled: open && credentialId !== null,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });
  const detail = query.data;

  function resetLocalState() {
    setVigencia("none");
    setCustomDate("");
    setExpiresError(null);
    setActionError(null);
    setRejecting(false);
    setReason("");
    setReasonTouched(false);
    setRejectError(null);
  }

  function handleOpenChange(next: boolean) {
    if (!next) resetLocalState();
    onOpenChange(next);
  }

  function refreshList() {
    void queryClient.invalidateQueries({ queryKey: SERVICE_CREDENTIALS_LIST_KEY });
    // Sidebar count is server-rendered.
    router.refresh();
  }

  /** After a decision: on to the next constancia, or close when none is left. */
  function afterDecision() {
    if (navigation) {
      resetLocalState();
      navigation.advance();
    } else {
      handleOpenChange(false);
    }
  }

  /** 404: gone from the scope, close. 409: someone reviewed it, reload the detail. */
  function handleStaleError(error: unknown): boolean {
    const kind = classifyServiceCredentialError(error);
    if (kind === "other") return false;
    toast.error(errorMessage(error));
    refreshList();
    if (kind === "notFound") {
      handleOpenChange(false);
    } else {
      setRejecting(false);
      void queryClient.invalidateQueries({ queryKey: SERVICE_CREDENTIALS_KEY });
    }
    return true;
  }

  const approve = useMutation({
    mutationFn: (input: { id: string; expires_at?: string }) =>
      approveServiceCredential(input.id, input.expires_at ? { expires_at: input.expires_at } : {}),
    onSuccess: () => {
      toast.success(t("toasts.approved"));
      refreshList();
      afterDecision();
    },
    onError: (error) => {
      if (!handleStaleError(error)) setActionError(errorMessage(error));
    },
  });

  const reject = useMutation({
    mutationFn: (input: { id: string; reason: string }) =>
      rejectServiceCredential(input.id, input.reason),
    onSuccess: () => {
      toast.success(t("toasts.rejected"));
      refreshList();
      afterDecision();
    },
    onError: (error) => {
      if (!handleStaleError(error)) setRejectError(errorMessage(error));
    },
  });

  const today = todayIsoDate();

  function handleApprove() {
    if (!detail) return;
    setActionError(null);
    if (vigencia === "date" && (!customDate || customDate <= today)) {
      setExpiresError(t("detail.approve.expiresPast"));
      return;
    }
    setExpiresError(null);
    const expires = vigenciaDate(vigencia, customDate, today);
    approve.mutate({ id: detail.credential_id, ...(expires ? { expires_at: expires } : {}) });
  }

  const pending = detail?.status === "PENDING_REVIEW";
  const trimmedReason = reason.trim();
  const reasonInvalid =
    trimmedReason.length < SERVICE_CREDENTIAL_REASON_MIN || trimmedReason.length > SERVICE_CREDENTIAL_REASON_MAX;
  const reasonError = rejectError
    ? rejectError
    : trimmedReason.length > SERVICE_CREDENTIAL_REASON_MAX
      ? t("detail.reject.reasonTooLong", { max: SERVICE_CREDENTIAL_REASON_MAX })
      : reasonTouched && trimmedReason.length < SERVICE_CREDENTIAL_REASON_MIN
        ? t("detail.reject.reasonTooShort", { min: SERVICE_CREDENTIAL_REASON_MIN })
        : null;

  function handleReject() {
    if (!detail) return;
    setReasonTouched(true);
    if (reasonInvalid) return;
    setRejectError(null);
    reject.mutate({ id: detail.credential_id, reason: trimmedReason });
  }
  const busy = approve.isPending || reject.isPending;
  const more = Boolean(navigation?.position && navigation.position.total > 1);

  const roles = detail ? (detail.owner_roles ?? []).map((slug) => roleLabel(slug)) : [];
  const subtitle = detail
    ? [roles.join(", "), detail.club_name, sectionName(detail.club_type)].filter(Boolean).join(" · ")
    : "";

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        className="flex flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[672px]"
      >
        {navigation ? <QueueSheetNav navigation={navigation} disabled={busy || viewerOpen} /> : null}
        <SheetHeader className={cn("gap-1.5 border-b px-5 pt-4 pb-4", navigation ? "pr-40" : "pr-14")}>
          <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
            <FileSearch aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate">{t("detail.title")}</span>
          </p>
          <SheetTitle className="font-semibold text-lg tracking-tight">
            {detail ? displayName(detail) : t("detail.title")}
          </SheetTitle>
          <SheetDescription>{subtitle || null}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {query.isPending ? (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ) : query.isError || !detail ? (
            <ErrorState
              {...errorStateFromError(query.error)}
              variant="inline"
              title={t("detail.loadFailed")}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <>
              <NowSentence detail={detail} today={today} />

              <section className="space-y-2" aria-label={t("detail.blocks.document")}>
                <h3 className={BLOCK_HEAD}>{t("detail.blocks.document")}</h3>
                <SignedFilePreview
                  url={detail.file_url}
                  mimeType={detail.mime_type}
                  fileName={detail.file_name}
                  personName={displayName(detail)}
                  onEnlargedChange={setViewerOpen}
                />
              </section>

              <section className="space-y-2" aria-label={t("detail.blocks.data")}>
                <h3 className={BLOCK_HEAD}>{t("detail.blocks.data")}</h3>
                <Facts detail={detail} today={today} roles={roles} showField={showField} sectionName={sectionName(detail.club_type)} />
              </section>

              <section className="space-y-2" aria-label={t("detail.blocks.others")}>
                <h3 className={BLOCK_HEAD}>
                  <span>{t("detail.blocks.others")}</span>
                  <span className="font-normal text-muted-foreground tabular-nums">
                    {(detail.other_credentials ?? []).length || ""}
                  </span>
                </h3>
                <Others items={detail.other_credentials ?? []} today={today} onSelect={onSelect} />
              </section>

              {actionError ? (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{actionError}</AlertDescription>
                </Alert>
              ) : null}
            </>
          )}
        </div>

        {detail && !pending ? (
          <SheetFooter className="mt-0 border-t px-5 py-3">
            <p className="flex items-start gap-2 text-muted-foreground text-xs">
              <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>{t("detail.decided")}</span>
            </p>
          </SheetFooter>
        ) : null}

        {detail && pending && (canApprove || canReject) ? (
          <SheetFooter className="mt-0 gap-3 border-t px-5 py-3">
            {rejecting ? (
              <>
                <Field data-invalid={reasonError ? true : undefined}>
                  <FieldLabel htmlFor="service-credential-reject-reason">
                    {t("detail.reject.reasonLabel")}
                    <span className="font-normal text-muted-foreground">{t("detail.reject.reasonNote")}</span>
                  </FieldLabel>
                  <div role="group" aria-label={t("detail.reject.reasonsLabel")} className="flex flex-wrap gap-1.5">
                    {REASON_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        disabled={reject.isPending}
                        onClick={() => {
                          const text = t(`detail.reject.reasons.${key}`);
                          setReason((current) => (current.trim() ? `${current.trim()} ${text}` : text));
                          setRejectError(null);
                        }}
                        className="rounded-full border bg-background px-2.5 py-1 text-xs text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
                      >
                        {t(`detail.reject.reasons.${key}`)}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    id="service-credential-reject-reason"
                    rows={3}
                    value={reason}
                    maxLength={SERVICE_CREDENTIAL_REASON_MAX + 100}
                    aria-invalid={reasonError ? true : undefined}
                    aria-describedby="service-credential-reject-reason-hint"
                    onChange={(event) => {
                      setReason(event.target.value);
                      setRejectError(null);
                    }}
                    onBlur={() => {
                      if (reason.trim().length > 0) setReasonTouched(true);
                    }}
                    disabled={reject.isPending}
                    autoFocus
                  />
                  <div className="flex items-start justify-between gap-3">
                    <FieldDescription id="service-credential-reject-reason-hint">
                      {t("detail.reject.reasonHint", {
                        min: SERVICE_CREDENTIAL_REASON_MIN,
                        max: SERVICE_CREDENTIAL_REASON_MAX,
                      })}
                    </FieldDescription>
                    <span
                      className={cn(
                        "shrink-0 text-xs tabular-nums",
                        trimmedReason.length > SERVICE_CREDENTIAL_REASON_MAX ? "text-destructive" : "text-muted-foreground",
                      )}
                      data-testid="reason-counter"
                    >
                      {t("detail.reject.counter", { count: trimmedReason.length, max: SERVICE_CREDENTIAL_REASON_MAX })}
                    </span>
                  </div>
                  {reasonError ? <FieldError>{reasonError}</FieldError> : null}
                </Field>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={reject.isPending}
                    onClick={() => {
                      setRejecting(false);
                      setReasonTouched(false);
                      setRejectError(null);
                    }}
                  >
                    {t("detail.reject.cancel")}
                  </Button>
                  <Button type="button" variant="destructive-solid" loading={reject.isPending} onClick={handleReject}>
                    {t("detail.reject.confirm")}
                  </Button>
                </div>
              </>
            ) : (
              <>
                {canApprove ? (
                  <Field data-invalid={expiresError ? true : undefined}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span id="service-credential-vigencia-label" className="font-medium text-sm">
                        {t("detail.approve.expiresLabel")}
                      </span>
                      <Segmented<VigenciaChoice>
                        size="sm"
                        labelledBy="service-credential-vigencia-label"
                        value={vigencia}
                        disabled={busy}
                        onChange={(next) => {
                          setVigencia(next);
                          setExpiresError(null);
                        }}
                        options={[
                          { value: "none", label: t("detail.approve.expires.none") },
                          { value: "1", label: t("detail.approve.expires.y1") },
                          { value: "2", label: t("detail.approve.expires.y2") },
                          { value: "date", label: t("detail.approve.expires.date") },
                        ]}
                      />
                      {vigencia === "1" || vigencia === "2" ? (
                        <span className="text-muted-foreground text-xs" data-testid="vigencia-until">
                          {t("detail.approve.until", { date: shortDate(addYears(today, Number(vigencia))) })}
                        </span>
                      ) : null}
                      {vigencia === "date" ? (
                        <Input
                          id="service-credential-expires-at"
                          type="date"
                          aria-label={t("detail.approve.dateLabel")}
                          value={customDate}
                          min={dayAfter(today)}
                          aria-invalid={expiresError ? true : undefined}
                          aria-describedby={expiresError ? "service-credential-expires-error" : undefined}
                          onChange={(event) => {
                            setCustomDate(event.target.value);
                            setExpiresError(null);
                          }}
                          disabled={busy}
                          className="h-8 w-auto"
                        />
                      ) : null}
                    </div>
                    {expiresError ? <FieldError id="service-credential-expires-error">{expiresError}</FieldError> : null}
                  </Field>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  {canReject ? (
                    <Button type="button" variant="outline" disabled={busy} onClick={() => setRejecting(true)}>
                      {t("detail.reject.action")}
                    </Button>
                  ) : (
                    <span />
                  )}
                  {canApprove ? (
                    <Button type="button" loading={approve.isPending} disabled={busy} onClick={handleApprove}>
                      <CheckCircle2 aria-hidden />
                      {more ? t("detail.approve.actionNext") : t("detail.approve.action")}
                    </Button>
                  ) : null}
                </div>
              </>
            )}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

/** The ONE current state in words, with what follows; never the whole path. */
function NowSentence({ detail, today }: { detail: ServiceCredentialReviewDetail; today: string }) {
  const t = useTranslations("service_credentials.detail.now");
  const shortDate = useShortDate();
  let Icon: LucideIcon = Clock;
  let tone = "text-muted-foreground";
  let main: ReactNode;
  let note: ReactNode = null;

  if (detail.status === "PENDING_REVIEW") {
    const ago = t("ago", { days: waitingDays(detail.created_at) });
    main = t.rich("pending", { ago, b: bold });
    note = t("pendingNote", { date: shortDate(detail.created_at) });
  } else if (detail.status === "REJECTED") {
    Icon = XCircle;
    tone = "text-destructive";
    const decidedOn = shortDate(detail.reviewed_at);
    const reasonText = detail.decision_reason ?? "";
    main = detail.reviewer_name
      ? t.rich("rejected", { date: decidedOn, name: detail.reviewer_name, reason: reasonText, b: bold })
      : t.rich("rejectedNoName", { date: decidedOn, reason: reasonText, b: bold });
    const after = detail.next;
    note = !after
      ? t("afterNone", { ago: t("ago", { days: detail.reviewed_at ? daysAgo(detail.reviewed_at, today) : 0 }) })
      : after.status === "PENDING_REVIEW"
        ? t("afterPending", { date: shortDate(after.submitted_at) })
        : after.status === "APPROVED"
          ? t("afterApproved", { date: shortDate(after.submitted_at) })
          : t("afterRejected", { date: shortDate(after.submitted_at) });
  } else {
    const v = validityOf(detail, today);
    const date = shortDate(detail.reviewed_at);
    const head = detail.reviewer_name ? t("approvedHead", { date, name: detail.reviewer_name }) : t("approvedHeadNoName", { date });
    if (v?.kind === "expired" && v.expiresAt) {
      Icon = CalendarX2;
      tone = "text-destructive";
      main = t.rich("expired", { date: shortDate(v.expiresAt), days: v.days, b: bold });
      note = t("expiredNote", { head });
    } else if (v?.kind === "expiring" && v.expiresAt) {
      Icon = Clock;
      tone = "text-warning";
      main = t.rich("expiring", { date: shortDate(v.expiresAt), days: v.days, b: bold });
      note = t("expiringNote", { head });
    } else {
      Icon = CheckCircle2;
      tone = "text-success";
      main = t.rich("valid", { head, b: bold });
      note = v?.expiresAt ? t("validUntil", { date: shortDate(v.expiresAt) }) : t("validNone");
    }
  }

  return (
    <div className="flex items-start gap-2.5 rounded-lg bg-muted/60 px-3.5 py-3 text-sm" data-testid="sheet-now">
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone)} />
      <p className="min-w-0">
        {main}
        {note ? <small className="mt-0.5 block text-muted-foreground text-xs">{note}</small> : null}
      </p>
    </div>
  );
}

function Facts({
  detail,
  today,
  roles,
  showField,
  sectionName,
}: {
  detail: ServiceCredentialReviewDetail;
  today: string;
  roles: string[];
  showField: boolean;
  sectionName: string | null;
}) {
  const t = useTranslations("service_credentials");
  const formatDate = useFormatDate();
  const roleLabel = useRoleLabel();
  const pending = detail.status === "PENDING_REVIEW";
  const v = validityOf(detail, today);
  const rows: { key: string; label: string; value: ReactNode }[] = [
    { key: "type", label: t("detail.facts.type"), value: t("detail.facts.typeValue") },
    { key: "completed", label: t("detail.facts.completed"), value: formatDate(detail.completed_at) },
    {
      key: "submitted",
      label: t("detail.facts.submitted"),
      value: (
        <>
          {formatDate(detail.created_at)}
          {pending ? (
            <span className="font-normal text-muted-foreground"> · {t("detail.now.ago", { days: waitingDays(detail.created_at) })}</span>
          ) : null}
        </>
      ),
    },
  ];
  if (roles.length > 0) rows.push({ key: "role", label: t("detail.facts.role"), value: roles.join(", ") });
  rows.push({
    key: "club",
    label: t("detail.facts.club"),
    value: [detail.club_name, sectionName].filter(Boolean).join(" · ") || "—",
  });
  if (showField && detail.local_field_name) {
    rows.push({ key: "field", label: t("detail.facts.field"), value: detail.local_field_name });
  }
  if (!pending) {
    const approved = detail.status === "APPROVED";
    rows.push({
      key: "by",
      label: approved ? t("detail.facts.approvedBy") : t("detail.facts.rejectedBy"),
      value: (
        <>
          {detail.reviewer_name ?? roleLabel(detail.reviewer_role)}
          {detail.reviewer_name && detail.reviewer_role ? (
            <span className="block font-normal text-muted-foreground text-xs">{roleLabel(detail.reviewer_role)}</span>
          ) : null}
        </>
      ),
    });
    rows.push({ key: "decided", label: t("detail.facts.decidedOn"), value: formatDate(detail.reviewed_at ?? "") });
  }
  if (v) {
    rows.push({
      key: "validity",
      label: t("detail.facts.validity"),
      value:
        v.kind === "none" || !v.expiresAt ? (
          t("validity.none")
        ) : (
          <>
            {formatDate(v.expiresAt)}
            {v.kind === "expiring" ? (
              <span className="font-normal text-muted-foreground"> · {t("validity.expiresIn", { days: v.days })}</span>
            ) : v.kind === "expired" ? (
              <span className="font-normal text-muted-foreground"> · {t("validity.ago", { days: v.days })}</span>
            ) : null}
          </>
        ),
    });
  }

  return (
    <dl className="divide-y overflow-hidden rounded-xl bg-card shadow-card">
      {rows.map((row) => (
        <div key={row.key} className="flex items-baseline justify-between gap-4 px-3.5 py-2 text-sm">
          <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 text-right font-medium text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** «Sus otras constancias»: one per row, newest first; «Ver esa constancia» switches the sheet. */
function Others({
  items,
  today,
  onSelect,
}: {
  items: ServiceCredentialOther[];
  today: string;
  onSelect: ((id: string) => void) | undefined;
}) {
  const t = useTranslations("service_credentials.detail");
  const shortDate = useShortDate();
  if (items.length === 0) {
    return (
      <p className="flex items-start gap-2 text-muted-foreground text-sm">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{t("others.first")}</span>
      </p>
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-card">
      {items.map((other) => {
        const who = other.reviewer_name;
        const line =
          other.status === "PENDING_REVIEW"
            ? t("others.pendingSince", { ago: t("now.ago", { days: daysAgo(other.submitted_at, today) }) })
            : other.status === "APPROVED"
              ? who
                ? t("others.approvedBy", { date: shortDate(other.reviewed_at), name: who })
                : t("others.approvedOn", { date: shortDate(other.reviewed_at) })
              : who
                ? t("others.rejectedBy", { date: shortDate(other.reviewed_at), name: who })
                : t("others.rejectedOn", { date: shortDate(other.reviewed_at) });
        return (
          <li key={other.credential_id} className="space-y-1 px-3.5 py-2.5" data-testid={`other-${other.credential_id}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-foreground text-sm">{t("others.sentOn", { date: shortDate(other.submitted_at) })}</span>
              <ServiceCredentialStatusBadge status={other.status} />
            </div>
            <p className="text-muted-foreground text-xs">{line}</p>
            {other.decision_reason ? <p className="text-foreground text-sm">«{other.decision_reason}»</p> : null}
            {onSelect ? (
              <Button type="button" variant="link" size="xs" className="h-auto p-0" onClick={() => onSelect(other.credential_id)}>
                {t("others.view")}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
