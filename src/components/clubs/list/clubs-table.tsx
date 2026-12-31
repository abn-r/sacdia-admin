"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Eye, Pencil } from "lucide-react";

import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { ClubStepCell, type ListYears } from "@/components/clubs/list/step-chip";
import { RowActions } from "@/components/shared/row-actions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ClubSignalKey } from "@/lib/api/clubs";
import { getClubListId, type ClubListItem } from "@/lib/clubs/fetch-list";
import {
  clubLocationLine,
  clubMembers,
  isSectionActive,
  sectionTypeName,
  type ClubGroups,
} from "@/lib/clubs/list-rows";
import { cn } from "@/lib/utils";

export type TableGroup = { key: "needs" | "ready" | "inactive"; clubs: ClubListItem[] };

function slotSections(club: ClubListItem) {
  return (club.club_sections ?? []).flatMap((section) => {
    const name = sectionTypeName(section);
    return name ? [{ club_type_name: name, active: isSectionActive(section) }] : [];
  });
}

function ClubRow({
  club,
  signal,
  years,
  canEdit,
  onOpen,
}: {
  club: ClubListItem;
  signal: ClubSignalKey;
  years: ListYears;
  canEdit: boolean;
  onOpen: (id: number) => void;
}) {
  const t = useTranslations("clubs.list");
    const id = getClubListId(club);
  const location = clubLocationLine(club);
  const active = club.active !== false;
  const members = clubMembers(club);

  return (
    <TableRow
      data-testid={id === null ? undefined : `club-row-${id}`}
      className={cn(
        id !== null && "cursor-pointer hover:bg-muted/30",
        "max-sm:flex max-sm:flex-wrap max-sm:items-start max-sm:gap-x-3 max-sm:gap-y-2 max-sm:px-4 max-sm:py-3",
      )}
      onClick={id === null ? undefined : () => onOpen(id)}
    >
      <TableCell className="pl-5 max-sm:order-1 max-sm:min-w-0 max-sm:flex-1 max-sm:p-0 max-sm:whitespace-normal">
        {id === null ? (
          <span className="block font-medium">{club.name}</span>
        ) : (
          <button
            type="button"
            className="block min-h-9 max-w-full rounded-sm text-left font-medium break-words outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:min-h-0"
            onClick={(event) => {
              // The row opens the sheet; keep a keyboard click from doing it twice.
              event.stopPropagation();
              onOpen(id);
            }}
          >
            {club.name}
          </button>
        )}
        {location ? (
          <span className="block text-[13px] text-muted-foreground break-words sm:max-w-[34ch] sm:truncate">
            {location}
          </span>
        ) : null}
      </TableCell>
      <TableCell className="whitespace-nowrap text-right sm:w-px max-sm:order-2 max-sm:shrink-0 max-sm:p-0">
        <ClubSectionsLogos sections={slotSections(club)} size={24} />
      </TableCell>
      <TableCell className="text-right text-sm tabular-nums max-sm:order-3 max-sm:shrink-0 max-sm:p-0 max-sm:whitespace-nowrap">
        {active ? (
          <>
            <span>{members}</span>
            <span className="sm:hidden"> {t("membersUnit", { count: members })}</span>
          </>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="max-sm:order-4 max-sm:basis-full max-sm:p-0">
        <ClubStepCell club={club} signal={signal} years={years} />
      </TableCell>
      <TableCell
        className="w-px text-right max-sm:hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="flex items-center justify-end gap-1">
          {canEdit && id !== null ? (
            <RowActions
              label={club.name ?? ""}
              actions={[
                { label: t("rowActions.view"), icon: Eye, href: `/dashboard/clubs/${id}` },
                { label: t("rowActions.edit"), icon: Pencil, href: `/dashboard/clubs/${id}/edit` },
              ]}
            />
          ) : null}
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </span>
      </TableCell>
    </TableRow>
  );
}

function GroupRow({ children }: { children: React.ReactNode }) {
  return (
    <TableRow className="bg-muted/50 hover:bg-muted/50 max-sm:block">
      <TableCell colSpan={5} className="px-5 py-2 font-medium text-muted-foreground text-xs max-sm:block">
        {children}
      </TableCell>
    </TableRow>
  );
}

/**
 * Rows of the list. «Todos» passes groups («Necesitan algo», «Listos» folded);
 * any other tab passes none and the rows come as the API ordered them. The
 * groups are of the page in view.
 */
export function ClubsTable({
  clubs,
  groups,
  signal,
  years,
  canEdit,
  readyOpen,
  onToggleReady,
  onOpen,
}: {
  clubs: ClubListItem[];
  groups: ClubGroups | null;
  signal: ClubSignalKey;
  years: ListYears;
  canEdit: boolean;
  readyOpen: boolean;
  onToggleReady: () => void;
  onOpen: (id: number) => void;
}) {
  const t = useTranslations("clubs.list");
  const rowProps = { signal, years, canEdit, onOpen };
  const keyOf = (club: ClubListItem, index: number) => `club-${getClubListId(club) ?? `idx-${index}`}`;

  return (
    <Table>
      <caption className="sr-only">{t("card.caption")}</caption>
      <TableHeader className="max-sm:hidden">
        <TableRow>
          <TableHead className="pl-5">{t("cols.club")}</TableHead>
          <TableHead className="text-right">{t("cols.sections")}</TableHead>
          <TableHead className="text-right">{t("cols.members")}</TableHead>
          <TableHead>{t("cols.next")}</TableHead>
          <TableHead className="w-px">
            <span className="sr-only">{t("cols.open")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups ? (
          <>
            {groups.needs.length > 0 ? (
              <Fragment>
                <GroupRow>
                  {t("groups.needs")} <span className="tabular-nums">{groups.needs.length}</span>
                </GroupRow>
                {groups.needs.map((club, i) => (
                  <ClubRow key={keyOf(club, i)} club={club} {...rowProps} />
                ))}
              </Fragment>
            ) : null}
            {groups.ready.length > 0 ? (
              <Fragment>
                <GroupRow>
                  <span className="inline-flex items-center gap-3">
                    <span>
                      {t("groups.ready")} <span className="tabular-nums">{groups.ready.length}</span>
                    </span>
                    <button
                      type="button"
                      aria-expanded={readyOpen}
                      onClick={onToggleReady}
                      className="rounded-sm font-medium text-primary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:min-h-10"
                    >
                      {readyOpen ? t("groups.hide") : t("groups.show")}
                    </button>
                  </span>
                </GroupRow>
                {readyOpen
                  ? groups.ready.map((club, i) => (
                      <ClubRow key={keyOf(club, i)} club={club} {...rowProps} />
                    ))
                  : null}
              </Fragment>
            ) : null}
            {groups.inactive.length > 0 ? (
              <Fragment>
                <GroupRow>
                  {t("groups.inactive")} <span className="tabular-nums">{groups.inactive.length}</span>
                </GroupRow>
                {groups.inactive.map((club, i) => (
                  <ClubRow key={keyOf(club, i)} club={club} {...rowProps} />
                ))}
              </Fragment>
            ) : null}
          </>
        ) : (
          clubs.map((club, i) => <ClubRow key={keyOf(club, i)} club={club} {...rowProps} />)
        )}
      </TableBody>
    </Table>
  );
}
