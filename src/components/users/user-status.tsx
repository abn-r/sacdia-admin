import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/ui/status-badge";
import type { UserStatus } from "@/lib/users/status";

/** Words of a status ("Activa", "Post-registro 2 de 3"…); the one source for chips and the summary cell. */
export function useUserStatusLabel(): (status: UserStatus) => string {
  const t = useTranslations("people.userDetail.status");
  return (status) =>
    status.key === "postRegistration"
      ? t("postRegistration", { step: status.step ?? 0 })
      : t(status.key);
}

/**
 * One current state per person. «Activa» is plain text (the normal state is not
 * marked); every other state is a chip, so the exceptions stand out in a long
 * column.
 */
export function UserStatusMark({
  status,
  size = "sm",
}: {
  status: UserStatus;
  size?: "xs" | "sm" | "default";
}) {
  const label = useUserStatusLabel()(status);
  if (status.key === "active") {
    return <span className="text-muted-foreground text-xs">{label}</span>;
  }
  return (
    <StatusBadge
      intent={status.intent}
      label={label}
      size={size}
      {...(status.key === "invitationPending" ? { icon: Mail } : {})}
    />
  );
}
