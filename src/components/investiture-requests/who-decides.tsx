"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { InvestitureRequest } from "@/lib/api/investiture-requests";
import { getInitials } from "@/lib/utils";
import { DetailCard } from "./detail-card";

function Person({ name, role, you }: { name: string; role: string; you: boolean }) {
  const t = useTranslations("queues.investitures.detail.who");
  return (
    <li className="flex items-center gap-2.5">
      <Avatar aria-hidden="true">
        <AvatarFallback className="font-medium text-xs">{getInitials(name).slice(0, 2)}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-col leading-[18px]">
        <b className="break-words font-medium text-sm">{you ? t("you", { name }) : name}</b>
        <small className="text-muted-foreground text-xs leading-4">{role}</small>
      </span>
    </li>
  );
}

/** «Quién decide»: the Field and the district's pastors, as people. */
export function WhoDecides({
  request,
  district,
  viewerId,
  viewerName,
  viewerIsField,
  settingsHref,
  canReadWindow,
}: {
  request: InvestitureRequest;
  district: string;
  viewerId: string | null;
  viewerName: string | null;
  /** The viewer decides as the Field (director, assistant or an administrator acting as the Field). */
  viewerIsField: boolean;
  settingsHref: string;
  canReadWindow: boolean;
}) {
  const t = useTranslations("queues.investitures.detail.who");
  const fieldName = request.local_field_name?.trim()
    ? t("field", { name: request.local_field_name.trim() })
    : t("fieldBare");
  const pastors = (request.authorizers?.pastors ?? []).filter((pastor) => pastor.name?.trim());

  return (
    <DetailCard id="investiture-who-heading" title={t("title")}>
      <div className="px-4 py-3.5">
        <ul aria-label={t("list")} className="flex flex-col gap-3">
          {viewerIsField ? (
            <Person name={viewerName ?? t("youBare")} role={fieldName} you={viewerName !== null} />
          ) : (
            <Person name={fieldName} role={t("fieldRole")} you={false} />
          )}
          {pastors.map((pastor) => (
            <Person
              key={pastor.user_id}
              name={pastor.name!.trim()}
              role={t("pastorRole", { district })}
              you={viewerId !== null && pastor.user_id === viewerId}
            />
          ))}
        </ul>
        {request.authorizers ? (
          <p className="mt-3 text-[13px] text-muted-foreground leading-[18px]">
            {pastors.length > 0 ? t("noteWithPastors") : t("noteAlone", { district })}
          </p>
        ) : null}
        {canReadWindow ? (
          <p className="mt-3 text-[13px] leading-[18px]">
            <Link href={settingsHref} className="font-medium text-primary underline-offset-4 hover:underline">
              {t("settings")}
            </Link>
          </p>
        ) : null}
      </div>
    </DetailCard>
  );
}
