"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ReasonDialog } from "@/components/shared/reason-dialog";
import {
  approveCamporeeClub,
  approveCamporeeMember,
  approveUnionCamporeeClub,
  approveUnionCamporeeMember,
  rejectCamporeeClub,
  rejectCamporeeMember,
  rejectUnionCamporeeClub,
  rejectUnionCamporeeMember,
  type CamporeeClub,
  type CamporeeMember,
} from "@/lib/api/camporees";

export type PendingTarget =
  | { type: "member"; row: CamporeeMember; name: string }
  | { type: "club"; row: CamporeeClub; name: string };

/**
 * Approve / reject a late registration: the confirm and reason dialogs plus the
 * API calls. Shared by the full queue and the "Por atender" block.
 */
export function usePendingDecisions({
  camporeeId,
  isUnionCamporee,
  onChanged,
}: {
  camporeeId: number;
  isUnionCamporee: boolean;
  /** Called after an approval or rejection so counts and lists refresh. */
  onChanged: () => void;
}): {
  requestApprove: (target: PendingTarget) => void;
  requestReject: (target: PendingTarget) => void;
  dialogs: ReactNode;
} {
  const t = useTranslations("evaluation.camporees.pending");
  const tm = useTranslations("camporees.membersPanel");
  const tc = useTranslations("camporees");
  const tcl = useTranslations("camporees.clubsPanel");
  const [approving, setApproving] = useState<PendingTarget | null>(null);
  const [rejecting, setRejecting] = useState<PendingTarget | null>(null);

  async function approve(target: PendingTarget) {
    try {
      if (target.type === "member") {
        const id = target.row.camporee_member_id;
        if (!id) throw new Error(tm("errorNoMemberId"));
        if (isUnionCamporee) await approveUnionCamporeeMember(camporeeId, id);
        else await approveCamporeeMember(camporeeId, id);
      } else if (isUnionCamporee) {
        await approveUnionCamporeeClub(camporeeId, target.row.camporee_club_id);
      } else {
        await approveCamporeeClub(camporeeId, target.row.camporee_club_id);
      }
    } catch (error) {
      throw new Error(
        error instanceof Error && error.message.trim()
          ? error.message
          : target.type === "member"
            ? tc("errors.approve_member")
            : tc("errors.approve_club"),
      );
    }
    toast.success(
      target.type === "member"
        ? tm("approvedWithName", { name: target.name })
        : tcl("approvedWithName", { name: target.name }),
    );
    onChanged();
  }

  async function reject(target: PendingTarget, reason: string) {
    try {
      const payload = { rejection_reason: reason };
      if (target.type === "member") {
        const id = target.row.camporee_member_id;
        if (!id) throw new Error(tm("errorNoMemberId"));
        if (isUnionCamporee) await rejectUnionCamporeeMember(camporeeId, id, payload);
        else await rejectCamporeeMember(camporeeId, id, payload);
      } else if (isUnionCamporee) {
        await rejectUnionCamporeeClub(camporeeId, target.row.camporee_club_id, payload);
      } else {
        await rejectCamporeeClub(camporeeId, target.row.camporee_club_id, payload);
      }
    } catch (error) {
      toast.error(error instanceof Error && error.message.trim() ? error.message : t("rejectFailed"));
      return;
    }
    toast.success(t("rejected", { name: target.name }));
    setRejecting(null);
    onChanged();
  }

  const dialogs = (
    <>
      <ConfirmDialog
        open={approving !== null}
        onOpenChange={(open) => {
          if (!open) setApproving(null);
        }}
        title={t("approveTitle", { name: approving?.name ?? "" })}
        description={t("approveDescription")}
        confirmLabel={t("approve")}
        onConfirm={async () => {
          if (approving) await approve(approving);
        }}
      />
      <ReasonDialog
        open={rejecting !== null}
        onOpenChange={(open) => {
          if (!open) setRejecting(null);
        }}
        title={t("rejectTitle", { name: rejecting?.name ?? "" })}
        description={t("rejectDescription")}
        confirmLabel={t("reject")}
        onConfirm={async (reason) => {
          if (rejecting) await reject(rejecting, reason);
        }}
      />
    </>
  );

  return { requestApprove: setApproving, requestReject: setRejecting, dialogs };
}
