import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, ChevronRight, ClipboardList, Settings2, Trophy } from "lucide-react";

import { ProgressBar } from "@/components/annual-rankings/progress-bar";
import { ProgressPanel } from "@/components/annual-rankings/progress-panel";
import { TierChip, tierPosition } from "@/components/annual-rankings/tier-chip";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import {
  BarLegend,
  StackedBar,
  SummaryField,
  SummaryFieldList,
  SummaryFieldListItem,
  type BarLegendItem,
  type BarSegment,
  type BarTone,
} from "@/components/shared/summary-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CLOSE_TO_NEXT_POINTS,
  countFieldRecognitions,
  fieldCloseToNext,
  recognizedCount,
  sortRowsByProgress,
  uncalculatedCount,
  type CloseToNext,
  type ProgressLevel,
} from "@/lib/annual-rankings/progress-scope";
import type { TerritoryProgressRow, TierCounts } from "@/lib/api/annual-progress-summary";
import type { AnnualRankingLeaderboardRow, AnnualRankingWithoutFolder } from "@/lib/api/annual-rankings";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import { useFormatNumber } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

export type TierRef = { slug: string; name: string };

/** Counts of the level on screen (territory-summary `parent` or a division row). */
export type AggregateCounts = {
  fields_count: number;
  configured_fields_count: number;
  sections_count: number;
  evaluated_count: number;
  without_evaluated_folder_count: number;
  by_tier: TierCounts | null;
};

export type ClubsTabView =
  | {
      kind: "aggregate";
      /** Level of the rows of the table. */
      childLevel: Exclude<ProgressLevel, "all">;
      counts: AggregateCounts;
      children: TerritoryProgressRow[];
      /** Link of each child row, by id. */
      childHrefs: Record<number, string>;
      /** `null`: the API gives no list at this level (a division seen from the whole system). */
      close: CloseToNext[] | null;
    }
  | {
      kind: "field";
      rows: AnnualRankingLeaderboardRow[];
      withoutFolder: AnnualRankingWithoutFolder[];
      /** Budget that applies in the field; `null` = none. */
      budget: { maxPoints: number; scopeName: string } | null;
      /** Club page of each section, by section id. */
      clubHrefs: Record<number, string>;
      configHref: string | null;
      canManageBudgets: boolean;
    }
  | { kind: "error"; error: ErrorStateFromError };

export type ProgressClubsTabProps = {
  clubTypeName: string;
  yearName: string;
  territoryName: string;
  /** Tiers best first; their order sets the bar colors. */
  tiers: readonly TierRef[];
  /** The tab list, rendered between the summary field and the panel. */
  tabs: ReactNode;
  view: ClubsTabView;
};

const TIER_TONES: BarTone[] = ["ramp-1", "ramp-2", "ramp-3", "ramp-4"];

function tierTone(index: number): BarTone {
  return TIER_TONES[Math.min(index, TIER_TONES.length - 1)] ?? "ramp-4";
}

/** Tier slugs best first: the catalog order, then any slug the counts carry that the catalog lacks. */
function orderedTiers(tiers: readonly TierRef[], byTier: TierCounts | null): TierRef[] {
  const extra = Object.keys(byTier ?? {})
    .filter((slug) => slug !== "none" && !tiers.some((tier) => tier.slug === slug))
    .map((slug) => ({ slug, name: slug }));
  return [...tiers, ...extra];
}

function useRecognitionBar(tiers: readonly TierRef[]) {
  const t = useTranslations("evaluation.progress.annual");
  const formatNumber = useFormatNumber();
  return (byTier: TierCounts | null, evaluated: number, noFolder: number) => {
    const ordered = orderedTiers(tiers, byTier);
    const segments: BarSegment[] = ordered.map((tier, index) => ({
      key: tier.slug,
      label: tier.name,
      value: byTier?.[tier.slug] ?? 0,
      tone: tierTone(index),
    }));
    const uncalculated = uncalculatedCount(evaluated, byTier);
    segments.push({ key: "none", label: t("recognition.none"), value: byTier?.none ?? 0, tone: "none" });
    if (uncalculated > 0) {
      segments.push({ key: "uncalculated", label: t("clubsField.uncalculated"), value: uncalculated, tone: "none" });
    }
    segments.push({ key: "no-folder", label: t("clubsField.noFolder"), value: noFolder, tone: "track" });
    const legend: BarLegendItem[] = segments
      // Tiers always show (a zero is information); the rest only when present.
      .filter((segment) => ordered.some((tier) => tier.slug === segment.key) || segment.value > 0)
      .map((segment) => ({ ...segment, value: formatNumber(segment.value) }));
    const detail = segments
      .filter((segment) => segment.value > 0)
      .map((segment) => `${segment.label} ${formatNumber(segment.value)}`)
      .join(", ");
    return { segments, legend, detail };
  };
}

function CloseList({ items, aggregated }: { items: CloseToNext[]; aggregated: boolean }) {
  const t = useTranslations("evaluation.progress.annual.clubsField");
  const formatNumber = useFormatNumber();
  if (items.length === 0) {
    return <p className="py-2 text-sm text-muted-foreground">{t("closeEmpty", { points: CLOSE_TO_NEXT_POINTS })}</p>;
  }
  return (
    <SummaryFieldList>
      {items.slice(0, 4).map((item) => (
        <SummaryFieldListItem
          key={item.sectionId}
          label={item.clubName}
          sub={aggregated ? item.fieldName : undefined}
          value={
            <>
              <span className="text-muted-foreground">{t("closeItem", { tier: item.nextTierName ?? item.nextTierSlug })}</span>
              <span className="ml-3 font-semibold text-foreground">{t("closePoints", { points: formatNumber(item.pointsToReach) })}</span>
            </>
          }
        />
      ))}
    </SummaryFieldList>
  );
}

export function ProgressClubsTab({ clubTypeName, yearName, territoryName, tiers, tabs, view }: ProgressClubsTabProps) {
  const t = useTranslations("evaluation.progress.annual");
  const formatNumber = useFormatNumber();
  const recognitionBar = useRecognitionBar(tiers);
  const title = t("clubsField.title", { type: clubTypeName, territory: territoryName });

  if (view.kind === "error") {
    return (
      <div className="space-y-6">
        <ErrorState kind={view.error.kind} {...(view.error.detail ? { detail: view.error.detail } : {})} retry />
        {tabs}
      </div>
    );
  }

  if (view.kind === "aggregate") {
    const { counts } = view;
    const recognized = recognizedCount(counts.by_tier);
    const bar = recognitionBar(counts.by_tier, counts.evaluated_count, counts.without_evaluated_folder_count);
    const clear = counts.evaluated_count === 0;
    const meta = t("clubsField.metaAggregate", {
      year: yearName,
      fields: counts.fields_count,
      configured: counts.configured_fields_count,
    });

    return (
      <div className="space-y-6">
        <SummaryField
          title={title}
          meta={meta}
          lead={
            clear
              ? { value: t("clubsField.leadOf", { recognized: 0, total: formatNumber(counts.sections_count) }), text: t("clubsField.clearText") }
              : {
                  value: t("clubsField.leadOf", { recognized: formatNumber(recognized), total: formatNumber(counts.sections_count) }),
                  text: t("clubsField.leadText"),
                }
          }
          bar={
            clear ? null : (
              <StackedBar
                segments={bar.segments}
                ariaLabel={t("clubsField.barLabel", {
                  recognized: formatNumber(recognized),
                  total: formatNumber(counts.sections_count),
                  detail: bar.detail,
                })}
              />
            )
          }
          legend={clear ? null : <BarLegend items={bar.legend} />}
          aside={
            clear
              ? undefined
              : {
                  title: t("clubsField.closeTitle", { points: CLOSE_TO_NEXT_POINTS }),
                  children:
                    view.close === null ? (
                      <p className="py-2 text-sm text-muted-foreground">{t("clubsField.closeUnavailable")}</p>
                    ) : (
                      <CloseList items={view.close} aggregated />
                    ),
                }
          }
          foot={
            clear
              ? t("clubsField.clearFoot", { year: yearName })
              : counts.without_evaluated_folder_count > 0
                ? t("clubsField.footNoFolder", { count: counts.without_evaluated_folder_count })
                : t("clubsField.footAllEvaluated")
          }
        />
        {tabs}
        <ChildProgressTable
          childLevel={view.childLevel}
          territoryName={territoryName}
          rows={view.children}
          hrefs={view.childHrefs}
        />
      </div>
    );
  }

  // Field level: live counts from the leaderboard.
  const evaluatedRows = sortRowsByProgress(view.rows);
  const { byTier, evaluated } = countFieldRecognitions(evaluatedRows);
  const total = evaluated + view.withoutFolder.length;
  const recognized = recognizedCount(byTier);
  const bar = recognitionBar(byTier, evaluated, view.withoutFolder.length);
  const close = fieldCloseToNext(evaluatedRows);

  if (!view.budget) {
    return (
      <div className="space-y-6">
        <SummaryField
          variant="single"
          title={title}
          meta={yearName}
          lead={{ value: t("clubsField.noBudgetLead") }}
          foot={t("clubsField.noBudgetFoot", { type: clubTypeName, year: yearName })}
        />
        {tabs}
        <EmptyState
          icon={Settings2}
          title={t("fieldTable.noBudgetTitle", { field: territoryName, type: clubTypeName, year: yearName })}
          description={view.canManageBudgets ? t("fieldTable.noBudgetWriter") : t("fieldTable.noBudgetReader")}
        >
          {view.configHref ? (
            <Button asChild variant="outline">
              <Link href={view.configHref}>{t("fieldTable.goToConfig")}</Link>
            </Button>
          ) : null}
        </EmptyState>
      </div>
    );
  }

  const clear = evaluated === 0;
  return (
    <div className="space-y-6">
      <SummaryField
        title={title}
        meta={t("clubsField.metaField", {
          year: yearName,
          max: formatNumber(view.budget.maxPoints),
          scope: view.budget.scopeName,
        })}
        lead={
          clear
            ? { value: t("clubsField.leadOf", { recognized: 0, total: formatNumber(total) }), text: t("clubsField.clearText") }
            : {
                value: t("clubsField.leadOf", { recognized: formatNumber(recognized), total: formatNumber(total) }),
                text: t("clubsField.leadText"),
              }
        }
        bar={
          clear ? null : (
            <StackedBar
              segments={bar.segments}
              ariaLabel={t("clubsField.barLabel", {
                recognized: formatNumber(recognized),
                total: formatNumber(total),
                detail: bar.detail,
              })}
            />
          )
        }
        legend={clear ? null : <BarLegend items={bar.legend} />}
        aside={
          clear
            ? undefined
            : { title: t("clubsField.closeTitle", { points: CLOSE_TO_NEXT_POINTS }), children: <CloseList items={close} aggregated={false} /> }
        }
        foot={
          clear
            ? t("clubsField.clearFoot", { year: yearName })
            : view.withoutFolder.length > 0
              ? t("clubsField.footNoFolder", { count: view.withoutFolder.length })
              : t("clubsField.footAllEvaluated")
        }
      />
      {tabs}
      {total === 0 ? (
        <EmptyState
          icon={Trophy}
          title={t("fieldTable.emptyTitle", { type: clubTypeName, field: territoryName })}
          description={t("fieldTable.emptyDescription")}
        />
      ) : (
        <FieldClubsTable
          clubTypeName={clubTypeName}
          fieldName={territoryName}
          yearName={yearName}
          rows={evaluatedRows}
          withoutFolder={view.withoutFolder}
          hrefs={view.clubHrefs}
          tiers={tiers}
        />
      )}
    </div>
  );
}

/** Tinted budget status: success when every field has one, warning otherwise. */
function BudgetBadge({ ok, label }: { ok: boolean; label: string }) {
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  return (
    <Badge variant={ok ? "soft-success" : "soft-warning"} className="gap-1">
      <Icon className="size-3 shrink-0" aria-hidden />
      {label}
    </Badge>
  );
}

function BudgetChip({ row }: { row: TerritoryProgressRow }) {
  const t = useTranslations("evaluation.progress.annual.childTable");
  if (row.level === "local_field") {
    return <BudgetBadge ok={row.configured} label={row.configured ? t("budgetHas") : t("budgetNone")} />;
  }
  if (row.fields_count > 0 && row.configured_fields_count >= row.fields_count) {
    return <BudgetBadge ok label={t("budgetAll")} />;
  }
  if (row.configured_fields_count === 0) return <BudgetBadge ok={false} label={t("budgetNone")} />;
  return (
    <BudgetBadge
      ok={false}
      label={t("budgetPartial", { configured: row.configured_fields_count, total: row.fields_count })}
    />
  );
}

function ChildProgressTable({
  childLevel,
  territoryName,
  rows,
  hrefs,
}: {
  childLevel: Exclude<ProgressLevel, "all">;
  territoryName: string;
  rows: TerritoryProgressRow[];
  hrefs: Record<number, string>;
}) {
  const t = useTranslations("evaluation.progress.annual");
  const formatNumber = useFormatNumber();
  const childrenLabel = t(`levels.plural.${childLevel}`);
  const showFieldsSub = childLevel !== "local_field";

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title={t("childTable.emptyTitle")}
        description={t("childTable.emptyDescription", { children: childrenLabel.toLowerCase() })}
      />
    );
  }

  return (
    <ProgressPanel
      title={t("childTable.title", { children: childrenLabel, territory: territoryName })}
      meta={t("childTable.hint")}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t(`levels.singular.${childLevel}`)}</TableHead>
            <TableHead className="text-right">{t("childTable.colClubs")}</TableHead>
            <TableHead>{t("childTable.colRecognized")}</TableHead>
            <TableHead className="text-right max-md:hidden">{t("childTable.colGold")}</TableHead>
            <TableHead className="max-md:hidden">{t("childTable.colBudget")}</TableHead>
            <TableHead className="text-right max-md:hidden">{t("childTable.colNoFolder")}</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">{t("childTable.colOpen")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const recognized = recognizedCount(row.by_tier);
            const hasBudget = row.level === "local_field" ? row.configured : row.configured_fields_count > 0;
            const href = hrefs[row.id];
            return (
              <TableRow key={row.id} className="relative hover:bg-muted/50">
                <TableCell>
                  {href ? (
                    <Link
                      href={href}
                      className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
                    >
                      {row.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{row.name}</span>
                  )}
                  {showFieldsSub ? (
                    <span className="block text-xs text-muted-foreground">
                      {t("childTable.fieldsSub", { count: row.fields_count })}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(row.clubs_count)}</TableCell>
                <TableCell className="min-w-40">
                  {hasBudget && row.clubs_count > 0 ? (
                    <div className="flex items-center gap-3">
                      <ProgressBar
                        value={(recognized / row.clubs_count) * 100}
                        label={t("childTable.recognizedOf", {
                          recognized: formatNumber(recognized),
                          total: formatNumber(row.clubs_count),
                        })}
                        className="min-w-16 flex-1"
                      />
                      <span className="shrink-0 text-sm tabular-nums">
                        {t("childTable.recognizedOf", { recognized: formatNumber(recognized), total: formatNumber(row.clubs_count) })}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums max-md:hidden">
                  {row.gold_or_better_count === null ? "—" : formatNumber(row.gold_or_better_count)}
                </TableCell>
                <TableCell className="max-md:hidden">
                  <BudgetChip row={row} />
                </TableCell>
                <TableCell className="text-right tabular-nums max-md:hidden">
                  {formatNumber(row.without_evaluated_folder_count)}
                </TableCell>
                <TableCell>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </ProgressPanel>
  );
}

function FieldClubsTable({
  clubTypeName,
  fieldName,
  yearName,
  rows,
  withoutFolder,
  hrefs,
  tiers,
}: {
  clubTypeName: string;
  fieldName: string;
  yearName: string;
  rows: AnnualRankingLeaderboardRow[];
  withoutFolder: AnnualRankingWithoutFolder[];
  hrefs: Record<number, string>;
  /** Active tiers, best first: the chip icon goes by position. */
  tiers: readonly TierRef[];
}) {
  const t = useTranslations("evaluation.progress.annual");
  const formatNumber = useFormatNumber();

  return (
    <ProgressPanel
      title={t("fieldTable.title", { type: clubTypeName, field: fieldName })}
      meta={t("fieldTable.meta", { count: rows.length })}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fieldTable.colClub")}</TableHead>
            <TableHead className="text-right">{t("fieldTable.colPoints")}</TableHead>
            <TableHead className="max-md:hidden">{t("fieldTable.colProgress")}</TableHead>
            <TableHead>{t("fieldTable.colRecognition")}</TableHead>
            <TableHead className="max-md:hidden">{t("fieldTable.colNext")}</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">{t("childTable.colOpen")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const toNext = row.next_tier?.points_to_reach ?? null;
            const close = toNext !== null && toNext <= CLOSE_TO_NEXT_POINTS;
            const href = hrefs[row.club_section_id];
            return (
              <TableRow key={row.club_section_id} className="relative hover:bg-muted/50">
                <TableCell>
                  {href ? (
                    <Link
                      href={href}
                      className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
                    >
                      {row.club_name}
                    </Link>
                  ) : (
                    <span className="font-medium">{row.club_name}</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <span className="font-semibold">{formatNumber(row.current_points)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t("fieldTable.pointsOf", { max: formatNumber(row.max_points) })}
                  </span>
                </TableCell>
                <TableCell className="min-w-40 max-md:hidden">
                  <div className="flex items-center gap-3">
                    <ProgressBar
                      value={row.progress_percentage}
                      label={t("fieldTable.progressLabel", { club: row.club_name, pct: formatNumber(row.progress_percentage, { maximumFractionDigits: 1 }) })}
                      className="min-w-16 flex-1"
                    />
                    <span className="w-14 shrink-0 text-right text-sm tabular-nums">
                      {formatNumber(row.progress_percentage, { maximumFractionDigits: 1 })} %
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <TierChip name={row.current_tier?.name ?? null} position={tierPosition(tiers, row.current_tier)} />
                </TableCell>
                <TableCell className={cn("text-sm max-md:hidden", close ? "font-medium text-primary-soft-foreground" : "text-muted-foreground")}>
                  {row.next_tier && toNext !== null
                    ? t("fieldTable.missing", { tier: row.next_tier.name, points: formatNumber(toNext) })
                    : t("fieldTable.top")}
                </TableCell>
                <TableCell>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </TableCell>
              </TableRow>
            );
          })}
          {withoutFolder.length > 0 ? (
            <>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableCell colSpan={6} className="text-sm font-semibold">
                  {t("fieldTable.noFolderGroup")}{" "}
                  <span className="font-normal text-muted-foreground tabular-nums">{formatNumber(withoutFolder.length)}</span>
                </TableCell>
              </TableRow>
              {withoutFolder.map((item) => (
                <TableRow key={`nf-${item.club_section_id}`} className="text-muted-foreground">
                  <TableCell>
                    <span className="font-medium">{item.club_name}</span>
                    <span className="block text-xs md:hidden">{t("fieldTable.noFolderRow", { year: yearName })}</span>
                  </TableCell>
                  <TableCell colSpan={5} className="text-sm max-md:hidden">
                    {t("fieldTable.noFolderRow", { year: yearName })}
                  </TableCell>
                </TableRow>
              ))}
            </>
          ) : null}
        </TableBody>
      </Table>
    </ProgressPanel>
  );
}
