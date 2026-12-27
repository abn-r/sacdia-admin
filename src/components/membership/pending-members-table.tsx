"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Info, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { MembershipConsentVerifyDialog } from "@/components/membership/membership-consent-verify-dialog";
import {
  MembershipRequestSheet,
  membershipUserName,
} from "@/components/membership/membership-request-sheet";
import { useConsentErrorMessage } from "@/components/membership/use-consent-error-message";
import { CONSENT_QUEUE_KEY } from "@/components/membership/consent-queue-keys";
import {
  getConsentErrorCode,
  listMembershipRequestsFromClient,
  VERIFY_BLOCK_CODE,
  type MembershipRequest,
} from "@/lib/api/membership-requests";
import { useRoleLabel } from "@/lib/auth/role-labels";
import type { MembershipReviewMode } from "@/lib/auth/membership-review-mode";
import { QueueAge } from "@/components/review-queues/queue-age";
import { QueueFinding } from "@/components/review-queues/queue-finding";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { countLate, queueTiming } from "@/lib/review-queues/timing";

const HEAD = "h-9 px-3 text-xs font-medium text-muted-foreground";

/** The date the request really lapses: the computed one wins over the base timeout. */
function getEffectiveExpiry(req: MembershipRequest): string | null {
  return req.effective_expires_at ?? req.expires_at ?? null;
}

/** Membership requests expire on their own: the age cell counts down to that date. */
const timingOf = (req: MembershipRequest) =>
  queueTiming({ sentAt: req.created_at, expiresAt: getEffectiveExpiry(req) });

/** Clicks on these inside a row act on themselves, not on the row. */
const ROW_IGNORE = "button, a, input, label, [role='checkbox']";

interface PendingMembersTableProps {
  clubSectionId: number;
  initialRequests: MembershipRequest[];
  /**
   * `verify-only` (consent:verify without club_members:approve): rows only offer
   * the guardian-form sheet; approve and reject are not rendered.
   */
  mode?: MembershipReviewMode;
  /** Name of the section shown, for the finding ("2 pendientes en Campo Valle Alto"). */
  sectionLabel?: string;
}

type OpenState = { id: string; kind: "verify" | "review" } | null;

export function PendingMembersTable({
  clubSectionId,
  initialRequests,
  mode = "approve",
  sectionLabel,
}: PendingMembersTableProps) {
  const verifyOnly = mode === "verify-only";
  const t = useTranslations("membership");
  const tq = useTranslations("queues.requests.membership");
  const tConsent = useTranslations("membership.consent");
  const tk = useTranslations("queues.kit");
  const translateRole = useRoleLabel();
  const consentErrorMessage = useConsentErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [requests, setRequests] = useState<MembershipRequest[]>(initialRequests);
  const [staleSince, setStaleSince] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<OpenState>(null);
  // Last version of the open request, so the sheet keeps it while the list refreshes.
  const [openRow, setOpenRow] = useState<MembershipRequest | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const fresh = await listMembershipRequestsFromClient(clubSectionId);
      setRequests(fresh);
      setUpdatedAt(Date.now());
      setStaleSince(null);
    } catch {
      // Keep what is on screen and say so; never swap it for an empty list.
      setStaleSince(updatedAt);
    } finally {
      setRefreshing(false);
    }
  }, [clubSectionId, updatedAt]);

  const roleName = (role?: MembershipRequest["roles"]) => translateRole(role?.role_name ?? "member");

  function verifyState(req: MembershipRequest) {
    const consent = req.consent ?? null;
    const consentPending = consent?.status === "pending";
    // Nothing to verify until a guardian (or club custody) exists.
    const nothingToVerify = consent !== null && consent.guardianship_id === null;
    // Server verdict: the viewer registered/uploaded the minor or is their guardian.
    const verifyBlock = consent?.viewer_verify_block ?? null;
    return {
      consentPending,
      verifyDisabled: consentPending && (nothingToVerify || verifyBlock !== null),
      tooltip: verifyBlock
        ? consentErrorMessage(VERIFY_BLOCK_CODE[verifyBlock])
        : nothingToVerify
          ? tConsent("verify_no_guardian")
          : tConsent("verify_action"),
    };
  }

  /** What the row opens: the guardian-form dialog, the review sheet, or nothing. */
  function actionKind(req: MembershipRequest): "verify" | "review" | null {
    const { consentPending, verifyDisabled } = verifyState(req);
    if (consentPending) return verifyDisabled ? null : "verify";
    // An active member has nothing to approve or reject.
    return verifyOnly || req.consent_only ? null : "review";
  }

  function openRequest(id: string | null) {
    const row = id === null ? undefined : requests.find((req) => req.assignment_id === id);
    const kind = row ? actionKind(row) : null;
    if (id === null || !row || !kind) {
      setOpen(null);
      setOpenRow(null);
      return;
    }
    setOpen({ id, kind });
    setOpenRow(row);
  }

  // The sheet walks the rows that have something to open, in table order.
  const orderedIds = requests.filter((req) => actionKind(req) !== null).map((req) => req.assignment_id);
  const navigation = useQueueNavigation(orderedIds, open?.id ?? null, openRequest);
  const current = open ? (requests.find((req) => req.assignment_id === open.id) ?? openRow) : null;

  function actionFor(req: MembershipRequest) {
    const name = membershipUserName(req.users);
    const { consentPending, verifyDisabled, tooltip } = verifyState(req);
    if (consentPending) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* A disabled button does not emit pointer events: the span keeps the tooltip reachable. */}
            <span tabIndex={verifyDisabled ? 0 : undefined}>
              <Button
                size="sm"
                variant="soft"
                disabled={verifyDisabled}
                aria-label={`${tq("verifyAction")}: ${name}`}
                onClick={() => openRequest(req.assignment_id)}
              >
                {tq("verifyAction")}
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      );
    }
    if (verifyOnly || req.consent_only) return null;
    return (
      <Button
        size="sm"
        variant="soft"
        aria-label={`${tq("reviewAction")}: ${name}`}
        onClick={() => openRequest(req.assignment_id)}
      >
        {tq("reviewAction")}
      </Button>
    );
  }

  /** Only the exception is marked: a guardian form still to verify. */
  function exceptionMark(req: MembershipRequest) {
    if (req.consent?.status !== "pending") return null;
    return (
      <StatusBadge intent="warning" label={tq(req.consent_only ? "memberConsentOnly" : "consentPending")} />
    );
  }

  const hint = (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="img"
          aria-label={tConsent("expiry_extended_hint")}
          className="inline-flex text-muted-foreground"
        >
          <Info className="size-3.5" />
        </span>
      </TooltipTrigger>
      <TooltipContent>{tConsent("expiry_extended_hint")}</TooltipContent>
    </Tooltip>
  );

  if (requests.length === 0) {
    return (
      <div className="space-y-4">
        {staleSince !== null ? <StaleDataNotice at={staleSince} onRetry={() => void refresh()} /> : null}
        <EmptyState
          icon={UserPlus}
          title={t(verifyOnly ? "table.empty_title_verify_only" : "table.empty_title")}
          description={t(verifyOnly ? "table.empty_description_verify_only" : "table.empty_description")}
        />
      </div>
    );
  }

  /** The form left the list: verified, returned or already handled by someone else. */
  function handleConsentDone() {
    openRequest(null);
    // Sidebar count is server-rendered.
    router.refresh();
    void refresh();
    // The coordinator's aggregate queue (not mounted here) now holds a stale
    // row: mark it so returning to it refetches.
    void queryClient.invalidateQueries({ queryKey: CONSENT_QUEUE_KEY });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        <QueueFinding
          pending={requests.length}
          late={countLate(requests, timingOf)}
          scopeName={sectionLabel ?? null}
        />
      </p>

      {staleSince !== null ? <StaleDataNotice at={staleSince} onRetry={() => void refresh()} /> : null}

      <DataTableShell aria-busy={refreshing}>
        <Table className="max-md:block">
          <TableHeader className="max-md:sr-only">
            <TableRow>
              <TableHead className={HEAD}>{t("table.col_member")}</TableHead>
              <TableHead className={HEAD}>{t("table.col_role")}</TableHead>
              <TableHead className={HEAD}>
                <span className="sr-only">{tq("columns.mark")}</span>
              </TableHead>
              <TableHead className={`${HEAD} text-right`}>{tk("columns.sent")}</TableHead>
              <TableHead data-testid="actions-head" className={`${HEAD} text-right`}>
                <span className="sr-only">{t("table.col_actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="max-md:block">
            {requests.map((req) => {
              const consentPending = req.consent?.status === "pending";
              return (
                <TableRow
                  key={req.assignment_id}
                  data-state={open?.id === req.assignment_id ? "selected" : undefined}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest(ROW_IGNORE)) return;
                    if (actionKind(req) !== null) openRequest(req.assignment_id);
                  }}
                  className={`${actionKind(req) !== null ? "cursor-pointer " : ""}hover:bg-muted/30 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-1 max-md:px-4 max-md:py-3`}
                >
                  <TableCell className="min-w-32 px-3 py-2.5 align-middle whitespace-normal max-md:order-1 max-md:min-w-0 max-md:flex-1 max-md:p-0">
                    <p className="text-sm font-medium leading-snug">{membershipUserName(req.users)}</p>
                    <p className="mt-1 text-xs break-all text-muted-foreground">{req.users?.email ?? "—"}</p>
                    {typeof req.declared_age === "number" ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t("table.declared_age", { count: req.declared_age })}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 align-middle text-sm max-md:order-4 max-md:p-0 max-md:text-[13px] max-md:text-muted-foreground">
                    {roleName(req.roles)}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 align-middle max-md:order-3 max-md:w-full max-md:p-0 max-md:empty:hidden">
                    {exceptionMark(req)}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 text-right align-middle text-sm max-md:order-5 max-md:p-0 max-md:text-[13px]">
                    <div className="flex items-center justify-end gap-1.5">
                      {consentPending && !req.consent_only && hint}
                      <QueueAge timing={timingOf(req)} />
                    </div>
                  </TableCell>
                  <TableCell data-testid="actions-cell" className="px-3 py-2.5 text-right align-middle max-md:order-2 max-md:p-0">
                    <div className="flex justify-end">{actionFor(req)}</div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </DataTableShell>

      {current && open?.kind === "verify" && (
        <MembershipConsentVerifyDialog
          open
          clubSectionId={clubSectionId}
          request={current}
          canApprove={!verifyOnly}
          onOpenChange={(next) => {
            if (!next) openRequest(null);
          }}
          onRejected={() => {
            openRequest(null);
            router.refresh();
            void refresh();
          }}
          onSuccess={handleConsentDone}
          onVerifyError={(error) => {
            if (getConsentErrorCode(error) === "MR_NOT_FOUND") handleConsentDone();
          }}
        />
      )}

      {current && open?.kind === "review" && (
        <MembershipRequestSheet
          clubSectionId={clubSectionId}
          request={current}
          canReview={!verifyOnly}
          navigation={navigation}
          onOpenChange={(next) => {
            if (!next) openRequest(null);
          }}
          onDone={() => {
            // Sidebar count is server-rendered.
            router.refresh();
            void refresh();
          }}
        />
      )}
    </div>
  );
}
