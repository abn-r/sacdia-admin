"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import type { ReportSectionOption } from "@/lib/periodic-reports/report-sections";
import { cn } from "@/lib/utils";

/**
 * Switches between the reports of the sections of the same club and period.
 * Each option is a link to that report; with a single section there is
 * nothing to switch and nothing renders.
 */
export function ReportSectionSwitch({
  kind,
  options,
  currentReportId,
  clubId,
}: {
  kind: "quarterly" | "annual";
  options: ReportSectionOption[];
  currentReportId: number;
  /** Keeps the "back to the club" trail when the report was opened from the club. */
  clubId?: number | null;
}) {
  const t = useTranslations("periodicReports.document");
  if (options.length < 2) return null;

  return (
    <nav aria-label={t("sectionSwitchLabel")} className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5">
      {options.map((option) => {
        const active = option.reportId === currentReportId;
        return (
          <Link
            key={option.reportId}
            href={`/dashboard/reports/${kind}/${option.reportId}${clubId ? `?club=${clubId}` : ""}`}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm transition-colors",
              active
                ? "bg-card font-semibold text-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LogoMark src={option.logoSrc} size={16} />
            {option.name}
          </Link>
        );
      })}
    </nav>
  );
}
