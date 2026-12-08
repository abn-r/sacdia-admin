import type { ReactNode } from "react";
import { Building2, Mail, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { InvestitureStatesSheet } from "@/components/users/detail/investiture-states-sheet";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { StatusBadge } from "@/components/ui/status-badge";
import { useUserStatusLabel } from "@/components/users/user-status";
import type { UserContact } from "@/lib/users/contact";
import { userStatusGroup, type UserStatus } from "@/lib/users/status";
import { cn } from "@/lib/utils";

export interface SummaryClub {
  clubName: string | null;
  sectionName: string | null;
  roleName: string | null;
  logoSrc: string | null;
}

export interface SummaryClass {
  name: string | null;
  logoSrc: string | null;
  yearLabel: string | null;
  /** Investiture status code. */
  status: string;
}

interface UserSummaryCellsProps {
  club: SummaryClub | null;
  currentClass: SummaryClass | null;
  status: UserStatus;
  isFamilyProfile: boolean;
  /** Formatted registration date, shown while the API carries no last access. */
  registeredOn: string | null;
  contact: UserContact;
}

function Cell({
  label,
  warn = false,
  children,
}: {
  label: string;
  /** Something to complete: the whole card gets a hairline ring (never a side stripe). */
  warn?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl bg-card p-3.5 shadow-card",
        warn && "ring-1 ring-warning/60",
      )}
    >
      <span className="text-muted-foreground text-xs">{label}</span>
      {children}
    </div>
  );
}

function Main({
  media,
  title,
  detail,
}: {
  media?: ReactNode;
  title: string;
  detail?: string | null;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {media}
      <div className="min-w-0">
        <b className="block truncate font-semibold text-sm leading-[1.2rem]">{title}</b>
        {detail ? <small className="block truncate text-muted-foreground text-xs">{detail}</small> : null}
      </div>
    </div>
  );
}

/**
 * The four cells under the header (mockup `summary`): club and cargo, current
 * class with its investiture state, account, contact. Same skeleton as the club
 * detail summary.
 */
export function UserSummaryCells({
  club,
  currentClass,
  status,
  isFamilyProfile,
  registeredOn,
  contact,
}: UserSummaryCellsProps) {
  const t = useTranslations("people.userDetail.summary");
  const statusLabel = useUserStatusLabel();
  const group = userStatusGroup(status);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Cell label={t("club")}>
        {club?.clubName ? (
          <Main
            media={
              club.logoSrc ? (
                <LogoMark src={club.logoSrc} size={32} />
              ) : (
                <Building2 aria-hidden="true" className="size-6 shrink-0 text-muted-foreground" />
              )
            }
            title={club.clubName}
            detail={[club.sectionName, club.roleName].filter(Boolean).join(" · ") || null}
          />
        ) : (
          <Main title={t("noClub")} detail={t("noClubHint")} />
        )}
      </Cell>

      <Cell label={t("class")}>
        {currentClass ? (
          <>
            <Main
              media={currentClass.logoSrc ? <LogoMark src={currentClass.logoSrc} size={32} /> : null}
              title={currentClass.name ?? t("classUnknown")}
              detail={currentClass.yearLabel}
            />
            <InvestitureStatesSheet status={currentClass.status} />
          </>
        ) : (
          <Main title={t("noClass")} detail={t("noClassHint")} />
        )}
      </Cell>

      <Cell label={t("account")} warn={group === "todo"}>
        <Main
          title={statusLabel(status)}
          detail={isFamilyProfile ? t("familyAccount") : registeredOn ? t("registeredOn", { date: registeredOn }) : null}
        />
        <StatusBadge
          intent={status.intent}
          size="sm"
          label={t(`accountGroup.${group}`)}
          className="self-start"
        />
      </Cell>

      {contact.kind === "email" ? (
        <Cell label={t("contact")}>
          <Main
            media={<Mail aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
            title={contact.email}
          />
        </Cell>
      ) : (
        <Cell label={t("contactViaGuardian")}>
          {contact.kind === "guardian" ? (
            <Main
              media={<Users aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
              title={contact.guardian.name}
              detail={[contact.guardian.relationship, contact.guardian.email].filter(Boolean).join(" · ") || null}
            />
          ) : (
            <Main
              media={<Users aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
              title={t("noContact")}
              detail={t("noContactHint")}
            />
          )}
        </Cell>
      )}
    </div>
  );
}
