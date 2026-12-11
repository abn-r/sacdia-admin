import Link from "next/link";
import { AlertCircle, ChevronRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { HomeCard } from "@/components/dashboard/home-card";
import { HOME_TERRITORY_ANCHOR, useGapReasonText } from "@/components/dashboard/home-territory-field";
import { HomeWarningChip } from "@/components/dashboard/home-warning-chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { OperationsDashboardChild, OperationsDashboardData } from "@/lib/api/operations-dashboard";
import { clubsOf, homeChildLevel, rankChildrenByGap, type RankedChild } from "@/lib/dashboard/operations-home";

/**
 * Children one level down (supervise): reports, operating clubs and the gap.
 * Gaps first; each child drills to its own Inicio. No per-child queue column:
 * the API has no per-child count that matches Inicio's own (R4).
 *
 * Below `md` each child is one stacked row (the whole row is the link); from
 * `md` up it is a real table. Only one of the two is displayed, so assistive
 * technology reads the same figures once.
 */
export function HomeChildrenTable({
  data,
  scopeName,
  monthLabel,
  drillHref,
}: {
  data: OperationsDashboardData;
  scopeName: string;
  monthLabel: string | null;
  drillHref: (child: OperationsDashboardChild) => string;
}) {
  const t = useTranslations("dashboardHub.home.childrenTable");
  const tTerritory = useTranslations("dashboardHub.home.territory");
  const format = useFormatter();
  const gapText = useGapReasonText();
  const level = homeChildLevel(data.meta.scope);
  const hasMonth = monthLabel !== null;
  const ranked = rankChildrenByGap(data.children, hasMonth);

  const coverageOf = (child: OperationsDashboardChild) =>
    hasMonth && child.monthly_reports.coverage_pct !== null
      ? format.number(child.monthly_reports.coverage_pct / 100, { style: "percent", maximumFractionDigits: 1 })
      : "—";
  const reportsOf = (child: OperationsDashboardChild) =>
    tTerritory("valueOf", {
      value: child.monthly_reports.submitted_sections,
      total: child.monthly_reports.expected_sections,
    });
  const operationalOf = (child: OperationsDashboardChild) =>
    tTerritory("valueOf", { value: child.operations.operational_clubs, total: clubsOf(child) });

  const state = ({ gap }: RankedChild) =>
    gap.hasGap ? (
      <span className="inline-flex flex-col items-start gap-1">
        <HomeWarningChip icon={AlertCircle} label={t("withGap")} />
        <span className="text-xs text-muted-foreground">{gapText(gap.reasons)}</span>
      </span>
    ) : (
      <span className="text-sm text-muted-foreground">{gap.noClubs ? t("noClubs") : t("upToDate")}</span>
    );

  return (
    <HomeCard id={HOME_TERRITORY_ANCHOR} title={t("title", { level, scope: scopeName })} meta={t("meta")}>
      {ranked.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          <ul data-layout="stacked" className="-mx-1 divide-y divide-border md:hidden">
            {ranked.map((entry) => {
              const { child } = entry;
              return (
                <li key={child.id}>
                  <Link
                    href={drillHref(child)}
                    className="group flex flex-col gap-2 rounded-md px-1 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-medium break-words text-foreground group-hover:underline">
                          {child.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {t("clubs", { count: clubsOf(child) })}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm tabular-nums">
                        <span className="sr-only">
                          {hasMonth ? t("colReports", { month: monthLabel }) : t("colReportsNoMonth")}:{" "}
                        </span>
                        <span className="block font-medium text-foreground">{coverageOf(child)}</span>
                        {hasMonth ? <span className="block text-xs text-muted-foreground">{reportsOf(child)}</span> : null}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-start gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="tabular-nums">
                        {t("operationalShort", {
                          value: child.operations.operational_clubs,
                          total: clubsOf(child),
                        })}
                      </span>
                      {state(entry)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("colName", { level })}</TableHead>
                  <TableHead className="text-right">
                    {hasMonth ? t("colReports", { month: monthLabel }) : t("colReportsNoMonth")}
                  </TableHead>
                  <TableHead className="text-right">{t("colOperational")}</TableHead>
                  <TableHead>{t("colGap")}</TableHead>
                  <TableHead className="w-8">
                    <span className="sr-only">{t("colDrill")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ranked.map((entry) => {
                  const { child } = entry;
                  return (
                    <TableRow key={child.id}>
                      <TableCell className="min-w-40 whitespace-normal">
                        <Link
                          href={drillHref(child)}
                          className="inline-flex min-h-10 items-center rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          {child.name}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {t("clubs", { count: clubsOf(child) })}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className="block font-medium text-foreground">{coverageOf(child)}</span>
                        {hasMonth ? (
                          <span className="block text-xs text-muted-foreground">{reportsOf(child)}</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{operationalOf(child)}</TableCell>
                      <TableCell className="whitespace-normal">{state(entry)}</TableCell>
                      <TableCell>
                        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </HomeCard>
  );
}
