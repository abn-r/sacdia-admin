"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight, GraduationCap } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { ProgressBar } from "@/components/annual-rankings/progress-bar";
import { ProgressPanel } from "@/components/annual-rankings/progress-panel";
import { SectionProgressSheet } from "@/components/annual-rankings/section-progress-sheet";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import {
  BarLegend,
  StackedBar,
  SummaryField,
  SummaryFieldList,
  type BarSegment,
} from "@/components/shared/summary-field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import type { SectionRankingItem, SectionRankingsSummary } from "@/lib/api/section-rankings";
import { sectionScoreState } from "@/lib/annual-rankings/progress-scope";
import { useFormatDate, useFormatNumber } from "@/lib/format-locale";

export type SectionsTabView =
  | {
      kind: "list";
      items: SectionRankingItem[];
      summary: SectionRankingsSummary;
      total: number;
      page: number;
      totalPages: number;
      limit: number;
      /** Show «{tipo} · {campo}» under each club (more than one field on screen). */
      multiField: boolean;
    }
  /** Above a union: pick one first (sections are reviewed per union). */
  | { kind: "pick"; unions: { id: number; name: string; sub?: string; href: string }[] }
  | { kind: "error"; error: ErrorStateFromError };

export type ProgressSectionsTabProps = {
  clubTypeName: string;
  /** Club type names by id, for the sub line and the sheet. */
  clubTypeNames: Record<number, string>;
  yearName: string;
  territoryName: string;
  /** Club page of a section: `/dashboard/annual-folders/rankings/{id}?year_id=`. */
  clubHrefBase: { yearId: number };
  tabs: ReactNode;
  view: SectionsTabView;
};

/** A section under 50 % needs support: its meter uses the attention color. */
export const SECTION_SUPPORT_PCT = 50;

export function sectionClubHref(sectionId: number, yearId: number): string {
  return `/dashboard/annual-folders/rankings/${sectionId}?year_id=${yearId}`;
}

/**
 * Secciones: average formation progress (classes, investiture, camporees) of
 * each club section. Never a per-member score: that lives in Unidades.
 */
export function ProgressSectionsTab({
  clubTypeName,
  clubTypeNames,
  yearName,
  territoryName,
  clubHrefBase,
  tabs,
  view,
}: ProgressSectionsTabProps) {
  const t = useTranslations("evaluation.progress.annual.sections");
  const tState = useTranslations("evaluation.progress.annual.sectionState");
  const formatNumber = useFormatNumber();
  const formatDate = useFormatDate();
  const [open, setOpen] = useState<SectionRankingItem | null>(null);

  if (view.kind === "error") {
    return (
      <div className="space-y-6">
        {tabs}
        <ErrorState kind={view.error.kind} {...(view.error.detail ? { detail: view.error.detail } : {})} retry />
      </div>
    );
  }

  if (view.kind === "pick") {
    return (
      <div className="space-y-6">
        {tabs}
        <ProgressPanel title={t("pickTitle")}>
          <div className="space-y-3 p-4 sm:p-5">
            <p className="text-sm text-muted-foreground">{t("pickDescription", { territory: territoryName })}</p>
            {view.unions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("pickEmpty")}</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {view.unions.map((union) => (
                  <li key={union.id}>
                    <Link
                      href={union.href}
                      className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{union.name}</span>
                        {union.sub ? <span className="block truncate text-xs text-muted-foreground">{union.sub}</span> : null}
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </ProgressPanel>
      </div>
    );
  }

  const { summary } = view;
  const scored = summary.at_least_70 + summary.from_50_to_69 + summary.below_50;
  const latest = view.items
    .map((item) => item.composite_calculated_at)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const needSupport = view.items
    .filter((item) => item.composite_score_pct !== null && item.composite_score_pct < SECTION_SUPPORT_PCT)
    .slice(0, 4);
  const segments: BarSegment[] = [
    { key: "70", label: t("band70"), value: summary.at_least_70, tone: "ramp-1" },
    { key: "50", label: t("band50"), value: summary.from_50_to_69, tone: "ramp-3" },
    { key: "low", label: t("bandLow"), value: summary.below_50, tone: "gap" },
    { key: "none", label: t("withoutScore"), value: summary.without_score, tone: "none" },
  ];
  const clear = view.total === 0 || (scored === 0 && summary.avg_pct === null);

  function subLine(item: SectionRankingItem): string | null {
    if (view.kind !== "list" || !view.multiField) return null;
    const type = item.club_type_id !== null ? clubTypeNames[item.club_type_id] : null;
    return [type, item.local_field_name].filter(Boolean).join(" · ") || null;
  }

  return (
    <div className="space-y-6">
      <SummaryField
        title={t("fieldTitle", { type: clubTypeName, territory: territoryName })}
        meta={t("fieldMeta", { year: yearName, count: view.total })}
        lead={
          clear
            ? { value: t("clearTitle") }
            : {
                value: `${formatNumber(summary.avg_pct ?? 0, { maximumFractionDigits: 0 })} %`,
                text: t("leadText"),
              }
        }
        bar={
          clear ? null : (
            <StackedBar
              segments={segments}
              ariaLabel={t("barLabel", {
                atLeast70: summary.at_least_70,
                mid: summary.from_50_to_69,
                below: summary.below_50,
                none: summary.without_score,
              })}
            />
          )
        }
        legend={
          clear ? null : (
            <BarLegend
              items={segments
                .filter((segment) => segment.key !== "none" || segment.value > 0)
                .map((segment) => ({ ...segment, value: formatNumber(segment.value) }))}
            />
          )
        }
        aside={
          clear
            ? undefined
            : {
                title: t("needsSupport"),
                children:
                  needSupport.length === 0 ? (
                    <p className="py-2 text-sm text-muted-foreground">{t("needsSupportEmpty")}</p>
                  ) : (
                    <SummaryFieldList>
                      {needSupport.map((item) => (
                        <li key={item.club_section_id}>
                          <button
                            type="button"
                            onClick={() => setOpen(item)}
                            className="flex min-h-11 w-full items-center justify-between gap-4 rounded-sm py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-foreground">
                                {item.club_name ?? item.section_name}
                              </span>
                              {subLine(item) ? (
                                <span className="block truncate text-xs text-muted-foreground">{subLine(item)}</span>
                              ) : null}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums text-foreground">
                              {formatNumber(item.composite_score_pct ?? 0, { maximumFractionDigits: 0 })} %
                            </span>
                          </button>
                        </li>
                      ))}
                    </SummaryFieldList>
                  ),
              }
        }
        foot={
          <>
            <span>{t("foot")}</span>
            {latest ? <span>{t("calculatedAt", { date: formatDate(latest) })}</span> : null}
          </>
        }
      />
      {tabs}
      {clear ? (
        <EmptyState icon={GraduationCap} title={t("clearTitle")} description={t("clearDescription", { year: yearName })} />
      ) : (
        <ProgressPanel title={t("tableTitle", { territory: territoryName })} meta={t("tableMeta")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colSection")}</TableHead>
                <TableHead>{t("colProgress")}</TableHead>
                <TableHead className="text-right max-md:hidden">{t("colMembers")}</TableHead>
                <TableHead className="max-md:hidden">{t("colCalculated")}</TableHead>
                <TableHead className="w-10">
                  <span className="sr-only">{t("colOpen")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.items.map((item) => {
                const pct = item.composite_score_pct;
                const name = item.club_name ?? item.section_name;
                return (
                  <TableRow key={item.club_section_id} className="relative hover:bg-muted/50">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <ClubTypeLogo
                          name={(item.club_type_id !== null ? clubTypeNames[item.club_type_id] : undefined) ?? item.section_name}
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setOpen(item)}
                            aria-label={t("openSection", { club: name })}
                            className="text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
                          >
                            {name}
                          </button>
                          {subLine(item) ? <span className="block text-xs text-muted-foreground">{subLine(item)}</span> : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="min-w-40">
                      {pct === null ? (
                        <span className="text-sm text-muted-foreground">
                          {tState(sectionScoreState(item) === "noMembers" ? "noMembers" : "notCalculated")}
                        </span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <ProgressBar
                            value={pct}
                            tone={pct < SECTION_SUPPORT_PCT ? "gap" : "default"}
                            label={t("progressLabel", { club: name, pct: formatNumber(pct, { maximumFractionDigits: 0 }) })}
                            className="min-w-16 flex-1"
                          />
                          <span className="w-12 shrink-0 text-right text-sm tabular-nums">
                            {formatNumber(pct, { maximumFractionDigits: 0 })} %
                          </span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums max-md:hidden">
                      {formatNumber(item.active_enrollment_count)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-md:hidden">
                      {item.composite_calculated_at ? formatDate(item.composite_calculated_at) : "—"}
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {view.totalPages > 1 ? (
            <div className="border-t px-4 py-3">
              <DataTablePagination
                page={view.page}
                totalPages={view.totalPages}
                total={view.total}
                limit={view.limit}
                limitOptions={[view.limit]}
              />
            </div>
          ) : null}
        </ProgressPanel>
      )}
      <SectionProgressSheet
        item={open}
        onOpenChange={(next) => {
          if (!next) setOpen(null);
        }}
        clubTypeName={open?.club_type_id != null ? (clubTypeNames[open.club_type_id] ?? clubTypeName) : clubTypeName}
        yearName={yearName}
        clubHref={open ? sectionClubHref(open.club_section_id, clubHrefBase.yearId) : null}
      />
    </div>
  );
}
