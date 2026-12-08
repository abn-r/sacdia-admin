import { UserRound, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { DetailHeader } from "@/components/shared/detail-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { UserActionsMenu } from "@/components/users/detail/user-actions-menu";
import { UserAvatar } from "@/components/users/user-avatar";
import { UserStatusMark } from "@/components/users/user-status";
import type { UserStatus } from "@/lib/users/status";

interface UserProfileHeaderProps {
  userId: string;
  fullName: string;
  usersLabel: string;
  imageSrc: string | null | undefined;
  /** Null when the birthday is unknown. */
  age: number | null;
  isMinor: boolean;
  isFamilyProfile: boolean;
  status: UserStatus;
  active: boolean;
  canChangeActive: boolean;
  canResendInvitation: boolean;
}

/**
 * Lean header: avatar (its own aspect ratio, never stretched), name, age with
 * the minor / family-profile mark, the one current status, breadcrumbs and the
 * actions menu. Club, class, account and contact live in the summary cells.
 */
export function UserProfileHeader({
  userId,
  fullName,
  usersLabel,
  imageSrc,
  age,
  isMinor,
  isFamilyProfile,
  status,
  active,
  canChangeActive,
  canResendInvitation,
}: UserProfileHeaderProps) {
  const t = useTranslations("people.userDetail.header");
  return (
    <DetailHeader
      breadcrumbs={[{ label: usersLabel, href: "/dashboard/users" }, { label: fullName }]}
      media={
        <UserAvatar
          src={imageSrc}
          name={fullName}
          size={56}
          className="rounded-xl"
          priority
        />
      }
      title={fullName}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          {age !== null ? <span>{t("ageYears", { count: age })}</span> : null}
          {isFamilyProfile ? (
            <StatusBadge intent="neutral" size="xs" icon={UserRound} label={t("familyProfile")} />
          ) : isMinor ? (
            <StatusBadge intent="neutral" size="xs" icon={Users} label={t("minor")} />
          ) : null}
          <UserStatusMark status={status} size="xs" />
        </span>
      }
      actions={
        <UserActionsMenu
          userId={userId}
          fullName={fullName}
          active={active}
          canChangeActive={canChangeActive}
          canResendInvitation={canResendInvitation}
        />
      }
    />
  );
}
