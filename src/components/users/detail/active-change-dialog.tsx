"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { patchUserAccessFlag } from "@/lib/users/detail-access";
import { userActionErrorKey } from "@/lib/users/action-errors";

interface ActiveChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  fullName: string;
  /** Current state; the dialog proposes the opposite. */
  active: boolean;
}

/**
 * Confirms turning «Cuenta activa» off or on. Failures say why: the target
 * outranks the viewer (403 `GUARD_PERMISSION_DENIED`) or it is the viewer's own
 * account (403 `ADMIN_USER_CANNOT_DEACTIVATE_SELF`).
 */
export function ActiveChangeDialog({
  open,
  onOpenChange,
  userId,
  fullName,
  active,
}: ActiveChangeDialogProps) {
  const t = useTranslations("people.userDetail");
  const tToasts = useTranslations("users.toasts");
  const router = useRouter();
  const copy = active ? "deactivate" : "reactivate";

  async function apply() {
    try {
      await patchUserAccessFlag(userId, { active: !active });
    } catch (error) {
      const reason = userActionErrorKey(error);
      // ConfirmDialog stays open and shows this message inline.
      throw new Error(
        reason === "generic" ? tToasts("access_update_failed") : t(`actionErrors.${reason}`),
      );
    }
    toast.success(tToasts("access_updated"));
    router.refresh();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(`${copy}.title`, { name: fullName })}
      description={t(`${copy}.description`)}
      confirmLabel={t(`${copy}.confirm`)}
      tone={active ? "destructive" : "default"}
      onConfirm={apply}
    />
  );
}
