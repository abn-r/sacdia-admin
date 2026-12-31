"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SettingsRow, SettingsSection } from "@/components/shared/settings-rows";
import { Switch } from "@/components/ui/switch";
import { ActiveChangeDialog } from "@/components/users/detail/active-change-dialog";

interface UserAccessTogglesProps {
  userId: string;
  fullName: string;
  /** Current state of the account (`users.active`). */
  active: boolean;
  /** `users:update_admin`, and not the viewer's own account: hide (do not disable) otherwise. */
  canManage: boolean;
}

/**
 * «Cuenta activa», the only access switch left: the app and panel switches
 * gated nothing and were removed (QA R5-05). Each change asks for confirmation,
 * and a refusal (the target outranks the viewer) is explained in the dialog.
 */
export function UserAccessToggles({ userId, fullName, active, canManage }: UserAccessTogglesProps) {
  const t = useTranslations("people.userDetail.access");
  const [open, setOpen] = useState(false);

  if (!canManage) {
    return null;
  }

  return (
    <>
      <SettingsSection title={t("sectionTitle")} description={t("sectionDescription")}>
        <SettingsRow
          label={<label htmlFor="toggle-active">{t("activeLabel")}</label>}
          description={t("activeDescription")}
          control={
            <Switch
              id="toggle-active"
              aria-label={t("activeLabel")}
              checked={active}
              onCheckedChange={() => setOpen(true)}
            />
          }
        />
      </SettingsSection>
      <ActiveChangeDialog
        open={open}
        onOpenChange={setOpen}
        userId={userId}
        fullName={fullName}
        active={active}
      />
    </>
  );
}
