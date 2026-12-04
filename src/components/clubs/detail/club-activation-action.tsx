"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deactivateClubAction, reactivateClubAction } from "@/lib/clubs/actions";

interface ClubActivationActionProps {
  clubId: number;
  clubName: string;
  active: boolean;
}

/**
 * Deactivate or reactivate the club (`clubs:delete`: super-admin and the local
 * field). Nothing is deleted, so both directions confirm and both are undone
 * by the other.
 */
export function ClubActivationAction({ clubId, clubName, active }: ClubActivationActionProps) {
  const t = useTranslations("people.clubDetail.activation");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const copy = active ? "deactivate" : "reactivate";

  async function apply() {
    setPending(true);
    try {
      const result = active
        ? await deactivateClubAction(clubId)
        : await reactivateClubAction(clubId);
      if (result.error) {
        throw new Error(result.error);
      }
      if (result.success) {
        toast.success(result.success);
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={active ? "destructive" : "outline"}
        onClick={() => setOpen(true)}
      >
        {t(copy)}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t(`${copy}Title`, { name: clubName })}
        description={t(`${copy}Description`)}
        confirmLabel={t(`${copy}Confirm`)}
        tone={active ? "destructive" : "default"}
        pending={pending}
        onConfirm={apply}
      />
    </>
  );
}
