"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ClipboardList, Clock, FilePen, FileX, FolderOpen, Medal, type LucideIcon } from "lucide-react";

import type { YearEndBlocker, YearEndBlockerKey, YearEndYear } from "@/lib/api/year-end";
import { blockerHref, blockerTarget, closingMonth, type BlockerTarget } from "@/lib/year-end/overview";
import { cn } from "@/lib/utils";

import { useYearEndFormat } from "./use-year-end-format";

const ICON: Record<YearEndBlockerKey, LucideIcon> = {
  not_opened: FileX,
  late: Clock,
  no_data: FilePen,
  folders: FolderOpen,
  investitures: Medal,
  enrollments: ClipboardList,
};

const TONE: Record<YearEndBlockerKey, string> = {
  not_opened: "text-warning-soft-foreground",
  late: "text-destructive",
  no_data: "text-warning-soft-foreground",
  folders: "text-warning-soft-foreground",
  investitures: "text-warning-soft-foreground",
  enrollments: "text-info",
};

/**
 * «Conviene resolver antes»: what the closing will settle as it is, with the
 * countdown and a link to the screen where each thing is resolved.
 */
export function YearEndBlockers({
  year,
  blockers,
  daysLeft,
  links,
}: {
  year: YearEndYear;
  blockers: readonly YearEndBlocker[];
  daysLeft: number;
  links: Record<BlockerTarget, boolean>;
}) {
  const t = useTranslations("year_end.blockers");
  const tField = useTranslations("year_end.field");
  const { day, month } = useYearEndFormat();
  const closing = closingMonth(year);
  const monthName = closing ? month(closing.month) : "";
  const left = daysLeft > 0 ? tField("daysLeft", { count: daysLeft }) : tField("lastDay");
  const shown = blockers.filter((blocker) => blocker.count > 0);

  return (
    <section aria-labelledby="year-end-blockers" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="year-end-blockers" className="font-semibold text-base text-foreground tracking-tight">
          {t("title")}
        </h2>
        <span className="text-muted-foreground text-sm">
          {shown.length > 0 ? t("meta", { left }) : left.charAt(0).toUpperCase() + left.slice(1)}
        </span>
      </div>
      <div className="rounded-xl bg-card shadow-card">
        {shown.length === 0 ? (
          <p className="px-4 py-3 text-muted-foreground text-sm">{t("empty", { month: monthName })}</p>
        ) : (
          <ul className="divide-y">
            {shown.map((blocker) => {
              const Icon = ICON[blocker.key];
              const target = blockerTarget(blocker.key);
              const values = { count: blocker.count, month: monthName, date: day(year.end_date) };
              return (
                <li key={blocker.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                  <Icon className={cn("size-4 shrink-0 sm:mt-0", TONE[blocker.key])} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-foreground text-sm">{t(`${blocker.key}.title`, values)}</span>
                    <span className="block text-muted-foreground text-xs">{t(`${blocker.key}.text`, values)}</span>
                  </span>
                  {links[target] ? (
                    <Link
                      href={blockerHref(blocker.key, closing)}
                      className="shrink-0 rounded-sm font-medium text-primary text-sm hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {t(`links.${target}`)}
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
