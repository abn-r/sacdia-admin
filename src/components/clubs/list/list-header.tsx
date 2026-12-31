"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertCircle, Building2, ChevronDown, Lock, Plus } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ClubsSignalsMeta } from "@/lib/clubs/fetch-list";
import type { ListActionAccess, ReadOnlyKind } from "@/lib/clubs/list-access";

export type ListPlace = {
  fieldName: string | null;
  clubs: number;
  /** `false`: the count is of every club, not only the active ones. */
  clubsAreActive: boolean;
  sections: number;
  members: number;
};

function CreateSplit({
  create,
  bulkImport,
}: {
  create: ListActionAccess;
  bulkImport: ListActionAccess;
}) {
  const t = useTranslations("clubs.list.create");
  if (create === "hidden" && bulkImport === "hidden") return null;

  const reasonId = "clubs-create-reason";
  const createLocked = create !== "enabled";

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end max-sm:w-full">
      <div className="flex max-sm:w-full">
        {createLocked ? (
          <Button
            type="button"
            disabled
            aria-describedby={reasonId}
            className="rounded-r-none max-sm:flex-1"
          >
            <Plus aria-hidden />
            {t("button")}
          </Button>
        ) : (
          <Button asChild className="rounded-r-none max-sm:flex-1">
            <Link href="/dashboard/clubs/new">
              <Plus aria-hidden />
              {t("button")}
            </Link>
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant={createLocked ? "outline" : "default"}
              size="icon"
              aria-label={t("menuLabel")}
              className={createLocked ? "rounded-l-none" : "rounded-l-none border-l-primary-foreground/25"}
            >
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            {bulkImport === "enabled" ? (
              <DropdownMenuItem asChild>
                <Link href="/dashboard/clubs/import">{t("import")}</Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem disabled>
                {t("import")}
                <span className="ml-auto pl-3 text-muted-foreground text-xs">{t("adminOnly")}</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {createLocked ? (
        <small id={reasonId} className="text-muted-foreground text-xs">
          {t("adminOnly")}
        </small>
      ) : null}
    </div>
  );
}

/**
 * Title, the one finding sentence, the place line and «Crear club». The
 * sentence is normal text with a muted warning icon, and only when the API has
 * something to say: no summary block and no big figures.
 */
export function ListHeader({
  finding,
  nextYear,
  place,
  create,
  bulkImport,
  readOnly,
}: {
  finding: ClubsSignalsMeta["finding"] | null;
  nextYear: string | null;
  place: ListPlace | null;
  create: ListActionAccess;
  bulkImport: ListActionAccess;
  readOnly: ReadOnlyKind | null;
}) {
  const t = useTranslations("clubs.list");

  const parts: string[] = [];
  if (finding) {
    if (finding.sectionsNoDirectorNextYear > 0 && nextYear) {
      parts.push(
        t("finding.noDirectorNextYear", {
          count: finding.sectionsNoDirectorNextYear,
          year: nextYear,
        }),
      );
    }
    if (finding.toEnrollPeople > 0) {
      parts.push(t("finding.toEnroll", { count: finding.toEnrollPeople }));
    }
  }

  const description =
    parts.length > 0 || place ? (
      <span className="flex flex-col gap-1.5">
        {parts.length > 0 ? (
          <span className="flex items-center gap-2 text-foreground tabular-nums">
            <AlertCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {parts.join(" · ")}
          </span>
        ) : null}
        {place ? (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            {place.fieldName ? (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-3.5 shrink-0" aria-hidden />
                <b className="font-medium text-foreground">{place.fieldName}</b>
              </span>
            ) : null}
            <span>
              {t(place.clubsAreActive ? "place.clubs" : "place.clubsAll", { count: place.clubs })}
            </span>
            <span>{t("place.sections", { count: place.sections })}</span>
            <span>{t("place.members", { count: place.members })}</span>
          </span>
        ) : null}
      </span>
    ) : undefined;

  return (
    <div className="space-y-3">
      <PageHeader
        title={t("title")}
        {...(description ? { description } : {})}
        actions={<CreateSplit create={create} bulkImport={bulkImport} />}
      />
      {readOnly ? (
        <p className="flex items-center gap-2 text-muted-foreground text-sm">
          <Lock className="size-3.5 shrink-0" aria-hidden />
          <span>{t(`readOnly.${readOnly}`)}</span>
        </p>
      ) : null}
    </div>
  );
}
