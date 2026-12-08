"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { getApiErrorCode } from "@/lib/api/action-error";
import { resendAdminUserInvitationFromClient } from "@/lib/api/admin-users";
import { useToastError } from "@/lib/feedback/toast-retry";

/**
 * Resends the pending invitation. Outcomes: 409 refreshes (already accepted),
 * 429 and 503 explain, 400 `ADMIN_USER_INVITATION_NOT_APPLICABLE` (no email) and
 * 403 (the target's tier is equal or above the actor's) say why.
 */
export function useResendInvitation(userId: string) {
  const t = useTranslations("users.postRegistration");
  const router = useRouter();
  const toastError = useToastError();
  const [pending, setPending] = useState(false);

  async function resend() {
    setPending(true);
    try {
      await resendAdminUserInvitationFromClient(userId);
      toast.success(t("resend_invitation_success"));
    } catch (error) {
      const code = getApiErrorCode(error);
      if (code === "ADMIN_USER_INVITATION_NOT_APPLICABLE") {
        toast.error(t("resend_invitation_not_applicable"));
      } else if (code === "GUARD_PERMISSION_DENIED" || (error instanceof ApiError && error.status === 403)) {
        toast.error(t("resend_invitation_forbidden"));
      } else if (error instanceof ApiError && error.status === 409) {
        toast.error(t("resend_invitation_already_accepted"));
        // The invitation is no longer pending: reload so the action goes away.
        router.refresh();
      } else if (error instanceof ApiError && error.status === 429) {
        toast.error(t("resend_invitation_rate_limited"));
      } else if (error instanceof ApiError && error.status === 503) {
        toast.error(t("resend_invitation_unavailable"));
      } else {
        toastError({
          title: t("resend_invitation_failed"),
          onRetry: () => void resend(),
        });
      }
    } finally {
      setPending(false);
    }
  }

  return { resend, pending };
}

interface ResendInvitationButtonProps {
  userId: string;
  className?: string;
}

export function ResendInvitationButton({ userId, className }: ResendInvitationButtonProps) {
  const t = useTranslations("users.postRegistration");
  const { resend, pending } = useResendInvitation(userId);

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={className}
      loading={pending}
      onClick={() => void resend()}
    >
      <Mail className="size-4" />
      {t("resend_invitation")}
    </Button>
  );
}
