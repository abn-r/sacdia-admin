"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deactivateRoleAction } from "@/lib/rbac/actions";
import { roleUsersHref } from "@/lib/rbac/role-usage";
import type { Role } from "@/lib/rbac/types";

export interface RoleDeactivateDialogProps {
  role: Role;
  label: string;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Deactivation is blocked while anyone holds the role: the list already knows
 * the count, and a 409 from the API (someone got the role meanwhile) answers
 * with its own count. Nothing is deactivated in either case.
 */
export function RoleDeactivateDialog({ role, label, onClose, onDone }: RoleDeactivateDialogProps) {
  const t = useTranslations("admin.roles.deactivate");
  const tToasts = useTranslations("rbac.toasts");
  const [blocked, setBlocked] = useState<number | null | undefined>(
    role.users_count && role.users_count > 0 ? role.users_count : undefined,
  );
  const [pending, setPending] = useState(false);
  const permCount = role.permissions_count ?? role.role_permissions.filter((item) => item.active !== false).length;

  async function confirm() {
    setPending(true);
    try {
      const result = await deactivateRoleAction(role.role_id);
      if (result.blocked) {
        setBlocked(result.blocked.usersCount ?? null);
        return;
      }
      if (result.error) {
        toast.error(result.error);
        onClose();
        return;
      }
      toast.success(tToasts("role_deactivated", { name: label }));
      onDone();
      onClose();
    } finally {
      setPending(false);
    }
  }

  const isBlocked = blocked !== undefined;
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isBlocked ? t("blockedTitle", { role: label }) : t("title", { role: label })}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              {isBlocked ? (
                <>
                  <p>
                    {blocked === null ? t("blockedUnknown") : t("blockedBody", { count: blocked })}
                  </p>
                  <Link className="text-primary text-sm underline-offset-4 hover:underline" href={roleUsersHref(role.role_name)}>
                    {t("viewPeople")}
                  </Link>
                </>
              ) : (
                <>
                  <p>{t("body", { count: permCount })}</p>
                  <p className="flex items-start gap-2 rounded-md bg-warning/15 px-3 py-2 text-sm">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    {t("noReactivate")}
                  </p>
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{isBlocked ? t("close") : t("cancel")}</AlertDialogCancel>
          {isBlocked ? null : (
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                void confirm();
              }}
            >
              {t("confirm")}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
