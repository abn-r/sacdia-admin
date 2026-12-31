"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CheckCircle2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  revokeAllAdminUserSessionsFromClient,
  setAdminUserPasswordFromClient,
} from "@/lib/api/admin-users";
import { passwordActionErrorKey } from "@/lib/users/action-errors";
import { generatePassword, validateNewPassword } from "@/lib/users/password";

interface PasswordResetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  fullName: string;
  /** Called after the follow-up closed the open sessions, so the sessions row reloads. */
  onSessionsClosed: () => void;
}

/**
 * Sets a new password for another person (`POST /admin/users/:id/password`).
 * The value only lives in this component's state while the dialog is open: it
 * is cleared when the password is saved and when the dialog closes, and it is
 * never logged. Closing the open sessions is offered AFTER the save, never
 * done on its own.
 */
export function PasswordResetDialog({
  open,
  onOpenChange,
  userId,
  fullName,
  onSessionsClosed,
}: PasswordResetDialogProps) {
  const t = useTranslations("people.userDetail");
  const router = useRouter();
  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;

  const [value, setValue] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  function reset() {
    setValue("");
    setFieldError(null);
    setFormError(null);
    setPending(false);
    setSaved(false);
  }

  function handleOpenChange(next: boolean) {
    if (pending) return;
    if (!next) reset();
    onOpenChange(next);
  }

  function handleChange(next: string) {
    setValue(next);
    if (fieldError) setFieldError(null);
  }

  function handleGenerate() {
    handleChange(generatePassword());
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const issue = validateNewPassword(value);
    if (issue) {
      setFieldError(t(`security.password.${issue}`));
      return;
    }
    setPending(true);
    setFormError(null);
    try {
      await setAdminUserPasswordFromClient(userId, value);
    } catch (error) {
      setFormError(t(`actionErrors.${passwordActionErrorKey(error)}`));
      setPending(false);
      return;
    }
    // The password is not needed any more: do not keep it in memory longer.
    setValue("");
    setPending(false);
    setSaved(true);
    toast.success(t("security.password.saved", { name: fullName }));
    router.refresh();
  }

  async function handleCloseSessions() {
    if (pending) return;
    setPending(true);
    setFormError(null);
    try {
      await revokeAllAdminUserSessionsFromClient(userId);
    } catch (error) {
      setFormError(t(`actionErrors.${passwordActionErrorKey(error)}`));
      setPending(false);
      return;
    }
    toast.success(t("security.password.sessionsClosed"));
    onSessionsClosed();
    router.refresh();
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        {saved ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 font-semibold tracking-tight">
                <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
                {t("security.password.doneTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("security.password.doneDescription", { name: fullName })}
              </DialogDescription>
            </DialogHeader>
            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => handleOpenChange(false)}
              >
                {t("security.password.done")}
              </Button>
              <Button type="button" loading={pending} onClick={() => void handleCloseSessions()}>
                {t("security.password.closeSessions")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="grid gap-6">
            <DialogHeader>
              <DialogTitle className="font-semibold tracking-tight">
                {t("security.password.dialogTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("security.password.dialogDescription", { name: fullName })}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor={fieldId}>{t("security.password.field")}</Label>
              <div className="flex gap-2">
                <Input
                  id={fieldId}
                  type="text"
                  value={value}
                  onChange={(event) => handleChange(event.target.value)}
                  autoComplete="new-password"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={pending}
                  aria-invalid={fieldError ? true : undefined}
                  aria-describedby={fieldError ? `${hintId} ${errorId}` : hintId}
                  className="font-mono"
                />
                {value ? (
                  <CopyButton
                    text={value}
                    ariaLabel={t("security.password.copy")}
                    size="icon-sm"
                    className="self-center"
                  />
                ) : null}
                <Button type="button" variant="outline" disabled={pending} onClick={handleGenerate}>
                  <RefreshCw aria-hidden="true" />
                  {t("security.password.generate")}
                </Button>
              </div>
              <p id={hintId} className="text-xs text-muted-foreground">
                {t("security.password.hint")}
              </p>
              {fieldError ? (
                <p id={errorId} role="alert" className="text-sm text-destructive">
                  {fieldError}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => handleOpenChange(false)}
              >
                {t("security.password.cancel")}
              </Button>
              <Button type="submit" loading={pending}>
                {t("security.password.save")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
