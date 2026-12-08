"use client";

import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ExceptionStatus } from "@/components/shared/exception-status";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import type { CamporeeClub, CamporeeMember, PendingApprovals } from "@/lib/api/camporees";
import {
  usePendingDecisions,
  type PendingTarget as Target,
} from "@/components/camporees/camporee-pending-decisions";
import { normalizeCamporeeClubs } from "@/lib/camporees/club-display";
import { normalizeCamporeeMembers } from "@/lib/camporees/member-display";

type InsuranceKey = "verified" | "pending" | "expired" | "none";

function insuranceKey(status?: string | null): InsuranceKey {
  if (!status) return "none";
  const normalized = status.toLowerCase();
  if (["verified", "activo", "active"].includes(normalized)) return "verified";
  if (["expired", "vencido"].includes(normalized)) return "expired";
  return "pending";
}

export interface CamporeePendingQueueProps {
  camporeeId: number;
  isUnionCamporee: boolean;
  pending: PendingApprovals;
  /** Called after an approval or rejection so counts and lists refresh. */
  onChanged: () => void;
  /**
   * Who may approve or reject. Late approvals of a local camporee belong to
   * its organizer (union and division only read them); default true.
   */
  canDecide?: boolean;
}

/**
 * What waits for approval, first thing in Inscripciones. Approving confirms
 * (the registration starts to count for payments and the agenda); rejecting
 * asks for a reason that stays in the audit trail.
 */
export function CamporeePendingQueue({
  camporeeId,
  isUnionCamporee,
  pending,
  onChanged,
  canDecide = true,
}: CamporeePendingQueueProps) {
  const t = useTranslations("evaluation.camporees.pending");
  const tm = useTranslations("camporees.membersPanel");
  const tcl = useTranslations("camporees.clubsPanel");
  const { requestApprove, requestReject, dialogs } = usePendingDecisions({
    camporeeId,
    isUnionCamporee,
    onChanged,
  });

  const members = normalizeCamporeeMembers(pending.members).map(
    (row): Target => ({ type: "member", row, name: row.name?.trim() || row.user_id }),
  );
  const clubs = normalizeCamporeeClubs(pending.clubs).map(
    (row): Target => ({
      type: "club",
      row,
      name: row.section_name ?? row.club_name ?? String(row.camporee_club_id),
    }),
  );

  const insuranceLabels: Record<InsuranceKey, string> = {
    verified: tm("insuranceVerified"),
    pending: tm("insurancePending"),
    expired: tm("insuranceExpired"),
    none: tm("insuranceNone"),
  };

  if (members.length === 0 && clubs.length === 0) {
    return <EmptyState icon={Users} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  function decisionButtons(target: Target) {
    if (!canDecide) return null;
    return (
      <>
        <Button variant="outline" size="sm" onClick={() => requestReject(target)}>
          {t("reject")}
        </Button>
        <Button size="sm" onClick={() => requestApprove(target)}>
          {t("approve")}
        </Button>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {members.length > 0 && (
        <section aria-labelledby="pending-members" className="space-y-2">
          <h3 id="pending-members" className="text-sm font-medium">
            {t("membersTitle", { count: members.length })}
          </h3>
          <DataTableShell>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                    {tm("colMember")}
                  </TableHead>
                  <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                    {tm("colClub")}
                  </TableHead>
                  <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                    {tm("colInsurance")}
                  </TableHead>
                  <RowActionsHead className="h-9 w-56 px-3" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((target) => {
                  const member = target.row as CamporeeMember;
                  return (
                    <TableRow key={member.user_id}>
                      <TableCell className="px-3 py-2.5 text-sm font-medium">{target.name}</TableCell>
                      <TableCell className="px-3 py-2.5 text-sm text-muted-foreground">
                        {member.club_name ?? "—"}
                      </TableCell>
                      <TableCell className="px-3 py-2.5">
                        <ExceptionStatus
                          value={insuranceKey(member.insurance_status)}
                          normal={["verified"]}
                          labels={insuranceLabels}
                          intents={{ pending: "warning", expired: "destructive", none: "warning" }}
                        />
                      </TableCell>
                      <TableCell className="px-3 py-2.5">
                        <RowActions
                          label={target.name}
                          actions={[]}
                          primary={member.camporee_member_id ? decisionButtons(target) : undefined}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTableShell>
        </section>
      )}

      {clubs.length > 0 && (
        <section aria-labelledby="pending-clubs" className="space-y-2">
          <h3 id="pending-clubs" className="text-sm font-medium">
            {t("clubsTitle", { count: clubs.length })}
          </h3>
          <DataTableShell>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                    {tcl("colSection")}
                  </TableHead>
                  <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                    {tcl("colRegisteredBy")}
                  </TableHead>
                  <RowActionsHead className="h-9 w-56 px-3" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {clubs.map((target) => {
                  const club = target.row as CamporeeClub;
                  return (
                    <TableRow key={club.camporee_club_id}>
                      <TableCell className="px-3 py-2.5 text-sm">
                        <span className="font-medium">{target.name}</span>
                        {club.club_name && club.section_name && (
                          <span className="block text-xs text-muted-foreground">{club.club_name}</span>
                        )}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-sm text-muted-foreground">
                        {club.registered_by_name ?? "—"}
                      </TableCell>
                      <TableCell className="px-3 py-2.5">
                        <RowActions label={target.name} actions={[]} primary={decisionButtons(target)} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTableShell>
        </section>
      )}

      {dialogs}
    </div>
  );
}
