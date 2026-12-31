"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";

import { SettingsRow, SettingsSection } from "@/components/shared/settings-rows";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { PasswordResetDialog } from "@/components/users/detail/password-reset-dialog";
import { useRemote, type RemoteState } from "@/components/users/detail/use-remote";
import {
  getAdminUserMfaStatusFromClient,
  listAdminUserSessionsFromClient,
  resetAdminUserMfaFromClient,
  revokeAllAdminUserSessionsFromClient,
} from "@/lib/api/admin-users";
import { userActionErrorKey } from "@/lib/users/action-errors";
import { passwordRowStateOf } from "@/lib/users/sign-in-methods";
import type { AccountSecurityAccess } from "@/lib/users/viewer-access";

interface UserSecuritySectionProps {
  userId: string;
  fullName: string;
  /** `access_panel` of the target: only people who enter the panel have two-step verification. */
  hasPanelAccess: boolean;
  /** `sign_in_methods` of the detail; undefined while the backend does not send it. */
  signInMethods?: string[];
  access: AccountSecurityAccess;
}

/**
 * Password, two-step verification and open sessions of the person, as rows of
 * the Cuenta y seguridad tab. What the viewer cannot do is never rendered: it
 * is replaced by one row that says why (own account, same or higher tier,
 * territory roles). A family profile has no account, so no rows at all.
 */
export function UserSecuritySection({
  userId,
  fullName,
  hasPanelAccess,
  signInMethods,
  access,
}: UserSecuritySectionProps) {
  const t = useTranslations("people.userDetail.security");

  if (access.kind === "none") return null;

  return (
    <SettingsSection title={t("sectionTitle")} description={t("sectionDescription")}>
      {access.kind === "blocked" ? (
        <SettingsRow
          label={t("blockedLabel")}
          description={t(`blocked.${access.reason}`)}
          control={null}
        />
      ) : (
        <ManageRows
          userId={userId}
          fullName={fullName}
          hasPanelAccess={hasPanelAccess}
          signInMethods={signInMethods}
        />
      )}
    </SettingsSection>
  );
}

function ManageRows({
  userId,
  fullName,
  hasPanelAccess,
  signInMethods,
}: {
  userId: string;
  fullName: string;
  hasPanelAccess: boolean;
  signInMethods?: string[];
}) {
  const sessions = useRemote(userId, listAdminUserSessionsFromClient);
  return (
    <>
      <PasswordRow
        userId={userId}
        fullName={fullName}
        signInMethods={signInMethods}
        onSessionsClosed={sessions.reload}
      />
      {hasPanelAccess ? <MfaRow userId={userId} fullName={fullName} /> : null}
      <SessionsRow userId={userId} fullName={fullName} remote={sessions} />
    </>
  );
}

/**
 * Only a password can be reset. A Google or Apple only account says how the
 * person signs in instead of offering a reset that would fail.
 */
function PasswordRow({
  userId,
  fullName,
  signInMethods,
  onSessionsClosed,
}: {
  userId: string;
  fullName: string;
  signInMethods?: string[];
  onSessionsClosed: () => void;
}) {
  const t = useTranslations("people.userDetail.security.password");
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const row = passwordRowStateOf(signInMethods);

  if (row.kind !== "reset") {
    return (
      <SettingsRow
        label={t("label")}
        description={
          row.kind === "social"
            ? t("socialOnly", { providers: format.list(row.providers, { type: "conjunction" }) })
            : t("noMethod")
        }
        control={null}
      />
    );
  }

  return (
    <>
      <SettingsRow
        label={t("label")}
        description={t("description")}
        control={
          <Button type="button" variant="outline" onClick={() => setOpen(true)}>
            {t("action")}
          </Button>
        }
      />
      <PasswordResetDialog
        open={open}
        onOpenChange={setOpen}
        userId={userId}
        fullName={fullName}
        onSessionsClosed={onSessionsClosed}
      />
    </>
  );
}

function LoadStatus({ state, onRetry }: { state: RemoteState<unknown>; onRetry: () => void }) {
  const t = useTranslations("people.userDetail.security");
  if (state.kind === "loading") {
    return <span className="text-sm text-muted-foreground">{t("loading")}</span>;
  }
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onRetry}>
      {t("retry")}
    </Button>
  );
}

function MfaRow({ userId, fullName }: { userId: string; fullName: string }) {
  const t = useTranslations("people.userDetail.security.mfa");
  const tSecurity = useTranslations("people.userDetail.security");
  const tErrors = useTranslations("people.userDetail");
  const router = useRouter();
  const { state, reload } = useRemote(userId, getAdminUserMfaStatusFromClient);
  const [open, setOpen] = useState(false);

  async function reset() {
    try {
      await resetAdminUserMfaFromClient(userId);
    } catch (error) {
      throw new Error(tErrors(`actionErrors.${userActionErrorKey(error)}`));
    }
    toast.success(t("done"));
    reload();
    router.refresh();
  }

  const enabled = state.kind === "ready" && state.value;
  return (
    <>
      <SettingsRow
        label={t("label")}
        description={
          state.kind === "error"
            ? tSecurity("loadError")
            : state.kind === "ready"
              ? enabled
                ? t("active")
                : t("inactive")
              : undefined
        }
        control={
          state.kind === "ready" ? (
            <div className="flex items-center gap-3">
              <StatusBadge
                intent={enabled ? "success" : "neutral"}
                label={enabled ? t("chipActive") : t("chipInactive")}
              />
              {enabled ? (
                <Button type="button" variant="outline" onClick={() => setOpen(true)}>
                  {t("action")}
                </Button>
              ) : null}
            </div>
          ) : (
            <LoadStatus state={state} onRetry={reload} />
          )
        }
      />
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("confirmTitle")}
        description={t("confirmDescription", { name: fullName })}
        confirmLabel={t("confirm")}
        tone="destructive"
        onConfirm={reset}
      />
    </>
  );
}

function SessionsRow({
  userId,
  fullName,
  remote,
}: {
  userId: string;
  fullName: string;
  remote: { state: RemoteState<unknown[]>; reload: () => void };
}) {
  const t = useTranslations("people.userDetail.security.sessions");
  const tSecurity = useTranslations("people.userDetail.security");
  const tErrors = useTranslations("people.userDetail");
  const router = useRouter();
  const { state, reload } = remote;
  const [open, setOpen] = useState(false);

  async function closeAll() {
    try {
      await revokeAllAdminUserSessionsFromClient(userId);
    } catch (error) {
      throw new Error(tErrors(`actionErrors.${userActionErrorKey(error)}`));
    }
    toast.success(t("done"));
    reload();
    router.refresh();
  }

  const count = state.kind === "ready" ? state.value.length : 0;
  return (
    <>
      <SettingsRow
        label={t("label")}
        description={
          state.kind === "error"
            ? tSecurity("loadError")
            : state.kind === "ready"
              ? count > 0
                ? t("count", { count })
                : t("none")
              : undefined
        }
        control={
          state.kind === "ready" ? (
            count > 0 ? (
              <Button type="button" variant="outline" onClick={() => setOpen(true)}>
                {t("action")}
              </Button>
            ) : null
          ) : (
            <LoadStatus state={state} onRetry={reload} />
          )
        }
      />
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("confirmTitle", { count, name: fullName })}
        description={t("confirmDescription")}
        confirmLabel={t("confirm")}
        tone="destructive"
        onConfirm={closeAll}
      />
    </>
  );
}
