"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Check, LayoutGrid, Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ClubLocationMap, clubCoordinates, mapsApiKey } from "@/components/clubs/detail/club-location-map";
import { clubLocationName } from "@/components/clubs/detail/location";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { SectionToggle } from "@/components/clubs/detail/section-toggle";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { sectionLogoSrc, uniqueMemberCount } from "@/lib/clubs/detail-members";
import {
  isClubSectionActive,
  isDirectorRole,
  type ClubDetailPayload,
  type ClubSectionRaw,
  type SectionMembersGroup,
} from "@/lib/clubs/types";
import { localeToBcp47, useFormatCurrency, useFormatDate, useFormatNumber } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

interface GeneralTabProps {
  data: ClubDetailPayload;
  /** Next ecclesiastical year, for the disable-section confirmation. */
  nextYear?: string | null;
  /** clubs:update: "Editar" beside the club data. */
  canEdit?: boolean;
}

/** Small label above a grouped card, with an optional element on the right. */
function GroupLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-7 items-center justify-between gap-2 px-0.5">
      <h2 className="font-semibold text-[13px] text-muted-foreground leading-[18px]">{children}</h2>
      {aside}
    </div>
  );
}

/** One label/value row: label on the left, value on the right. */
function ValueRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 px-3.5 py-2.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 text-right", value ? "font-medium" : "text-muted-foreground")}>
        {value ?? "—"}
      </dd>
    </div>
  );
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** "Domingo · 09:00" from the section's meeting columns; English day keys are translated. */
export function meetingLabel(section: ClubSectionRaw | undefined, locale: string): string | null {
  const day = section?.meeting_day?.[0]?.day?.trim() ?? "";
  const time = section?.meeting_time?.[0]?.time?.trim().slice(0, 5) ?? "";
  let dayLabel = day;
  const index = WEEKDAYS.indexOf(day.toLowerCase());
  if (index >= 0) {
    // 2023-01-01 was a Sunday.
    dayLabel = new Intl.DateTimeFormat(localeToBcp47(locale), { weekday: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2023, 0, 1 + index)),
    );
  }
  if (dayLabel) dayLabel = dayLabel.charAt(0).toLocaleUpperCase(locale) + dayLabel.slice(1);
  if (!dayLabel && !day) return null;
  return [dayLabel, time].filter(Boolean).join(" · ") || null;
}

function directorNames(group: SectionMembersGroup): string | null {
  const names = group.members
    .filter((member) => isDirectorRole(member.role) && member.active !== false)
    .map((member) => member.name.trim())
    .filter(Boolean);
  return names.length > 0 ? [...new Set(names)].join(", ") : null;
}

/**
 * The club's own data with where it meets (map), then one row per section:
 * state, meeting, director, members, fee and souls target, with the enable /
 * disable control at the end of the row.
 */
export function GeneralTab({ data, nextYear = null, canEdit = false }: GeneralTabProps) {
  const t = useTranslations("clubs.detail.general");
  const tNew = useTranslations("people.clubDetail.general");
  const locale = useLocale();
  const formatCurrency = useFormatCurrency();
  const formatNumber = useFormatNumber();
  const formatDate = useFormatDate();
  const { club, sectionMemberGroups } = data;
  const groups = [...sectionMemberGroups].sort(
    (left, right) => Number(isClubSectionActive(right)) - Number(isClubSectionActive(left)),
  );
  const rawById = new Map(
    (data.sections ?? [])
      .filter((section) => typeof section.club_section_id === "number")
      .map((section) => [section.club_section_id as number, section]),
  );
  const description = club.description?.trim() || null;
  const coords = clubCoordinates(club.coordinates);
  const apiKey = mapsApiKey();
  const showMap = coords !== null && apiKey !== null;
  const registered = club.created_at
    ? formatDate(club.created_at, { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <div className="space-y-6">
      <section>
        <GroupLabel
          aside={
            canEdit ? (
              <Button asChild variant="ghost" size="xs" className="-my-1 text-muted-foreground">
                <Link prefetch={false} href={`/dashboard/clubs/${data.clubId}/edit`}>
                  <Pencil aria-hidden="true" />
                  {tNew("edit")}
                </Link>
              </Button>
            ) : null
          }
        >
          {t("clubInfoTitle")}
        </GroupLabel>
        <div
          className={cn(
            "grid overflow-hidden rounded-xl bg-card shadow-card",
            showMap && "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]",
          )}
        >
          <div className="flex flex-col">
            <dl className="divide-y">
              <ValueRow
                label={t("labelLocalField")}
                value={clubLocationName(club.local_field, club.local_fields) ?? null}
              />
              <ValueRow
                label={t("labelDistrict")}
                value={clubLocationName(club.district, club.districts) ?? null}
              />
              <ValueRow label={t("labelChurch")} value={clubLocationName(club.church, club.churches) ?? null} />
              <ValueRow label={t("labelAddress")} value={club.address?.trim() || null} />
              <ValueRow label={tNew("registered")} value={registered} />
            </dl>
            <div className="flex flex-col gap-1 border-t px-3.5 pt-2.5 pb-3.5 text-sm">
              <span className="text-muted-foreground">{t("labelDescription")}</span>
              <p
                className={cn(
                  "max-w-[64ch] whitespace-pre-line break-words leading-5",
                  description ? "" : "text-muted-foreground",
                )}
              >
                {description ?? tNew("noDescription")}
              </p>
            </div>
          </div>
          {showMap ? (
            <div className="border-t lg:border-t-0 lg:border-l">
              <ClubLocationMap coords={coords} apiKey={apiKey} />
            </div>
          ) : null}
        </div>
      </section>

      <section>
        <GroupLabel aside={<span className="text-muted-foreground text-xs">{tNew("sectionsHint")}</span>}>
          {tNew("sectionsHeading")}
        </GroupLabel>
        {groups.length === 0 ? (
          <EmptyState icon={LayoutGrid} title={t("noSections")} />
        ) : (
          <DataTableShell>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tNew("section")}</TableHead>
                  <TableHead className="w-36">{t("labelStatus")}</TableHead>
                  <TableHead className="w-40">{tNew("meeting")}</TableHead>
                  <TableHead className="w-44">{tNew("director")}</TableHead>
                  <TableHead className="w-24 text-right">{t("labelMembers")}</TableHead>
                  <TableHead className="w-28 text-right">{t("labelFee")}</TableHead>
                  <TableHead className="w-32 text-right">{t("labelSoulsTarget")}</TableHead>
                  {data.canToggleSections ? (
                    <TableHead className="w-24 text-right">
                      <span className="sr-only">{tNew("actions")}</span>
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const active = isClubSectionActive(group);
                  const meeting = meetingLabel(rawById.get(group.sectionId), locale);
                  const director = directorNames(group);
                  const muted = active ? undefined : "opacity-60";
                  return (
                    <TableRow key={group.sectionId}>
                      <TableCell className={muted}>
                        <span className="inline-flex items-center gap-2 font-medium">
                          <LogoMark src={sectionLogoSrc(group)} size={24} />
                          {group.sectionName}
                        </span>
                      </TableCell>
                      <TableCell>
                        {active ? (
                          <StatusBadge intent="success" icon={Check} label={tNew("sectionActive")} />
                        ) : (
                          <StatusBadge intent="neutral" icon={null} label={tNew("sectionInactive")} />
                        )}
                      </TableCell>
                      <TableCell className={cn("text-muted-foreground", muted)}>{meeting ?? "—"}</TableCell>
                      <TableCell className={cn(director ? "" : "text-muted-foreground", muted)}>
                        {director ?? "—"}
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", muted)}>
                        {formatNumber(uniqueMemberCount(group.members))}
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", muted)}>
                        {group.fee != null ? formatCurrency(group.fee) : "—"}
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", muted)}>
                        {group.soulsTarget != null ? formatNumber(group.soulsTarget) : "—"}
                      </TableCell>
                      {data.canToggleSections ? (
                        <TableCell className="text-right">
                          <SectionToggle clubId={data.clubId} group={group} nextYear={nextYear} />
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataTableShell>
        )}
      </section>
    </div>
  );
}
