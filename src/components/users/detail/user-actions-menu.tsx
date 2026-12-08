"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActiveChangeDialog } from "@/components/users/detail/active-change-dialog";
import { useResendInvitation } from "@/components/users/detail/resend-invitation-button";

interface UserActionsMenuProps {
  userId: string;
  fullName: string;
  active: boolean;
  /** `users:update_admin` and not the viewer's own account. */
  canChangeActive: boolean;
  /** Pending invitation AND the person has an email AND `users:create`. */
  canResendInvitation: boolean;
}

/**
 * «⋯» of the profile header. Only what the viewer can really do: with nothing
 * to offer, the menu does not render at all.
 *
 * Seam for phase 2: password reset, MFA reset and "close sessions" join this
 * menu as extra items (and edit personal data as the first one).
 */
export function UserActionsMenu({
  userId,
  fullName,
  active,
  canChangeActive,
  canResendInvitation,
}: UserActionsMenuProps) {
  const t = useTranslations("people.userDetail");
  const tPost = useTranslations("users.postRegistration");
  const [activeDialog, setActiveDialog] = useState(false);
  const { resend } = useResendInvitation(userId);

  if (!canChangeActive && !canResendInvitation) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label={t("header.moreActions")}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canResendInvitation ? (
            <DropdownMenuItem onSelect={() => void resend()}>
              {tPost("resend_invitation")}
            </DropdownMenuItem>
          ) : null}
          {canChangeActive ? (
            <DropdownMenuItem
              variant={active ? "destructive" : "default"}
              onSelect={() => setActiveDialog(true)}
            >
              {t(active ? "actions.deactivate" : "actions.reactivate")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {canChangeActive ? (
        <ActiveChangeDialog
          open={activeDialog}
          onOpenChange={setActiveDialog}
          userId={userId}
          fullName={fullName}
          active={active}
        />
      ) : null}
    </>
  );
}
