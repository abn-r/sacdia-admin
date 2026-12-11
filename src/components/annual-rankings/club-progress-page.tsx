import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ClipboardList } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { ProgressBar } from "@/components/annual-rankings/progress-bar";
import { TierChip, tierPosition } from "@/components/annual-rankings/tier-chip";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import {
  StackedBar,
  SummaryField,
  SummaryFieldList,
  SummaryFieldListItem,
} from "@/components/shared/summary-field";
import { StatusBadge } from "@/components/ui/status-badge";
import { sectionScoreState, type TierThreshold } from "@/lib/annual-rankings/progress-scope";
import type {
  AnnualRankingComponentProgress,
  AnnualRankingPendingItem,
  AnnualRankingSectionProgress,
} from "@/lib/api/annual-rankings";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import type { SectionRankingItem } from "@/lib/api/section-rankings";
import { useFormatDate, useFormatNumber } from "@/lib/format-locale";
import { breakdownComponents, pendingKind, type PendingKind } from "@/lib/progress/annual";

export type ClubSectionsBlock = { ok: true; items: SectionRankingItem[] } | { ok: false; error: ErrorStateFromError };

export type ClubProgressPageProps = {
  /** `null`: the API has no progress for it (unknown section or no budget that year). */
  data: AnnualRankingSectionProgress | null;
  yearName: string;
  /** Union or field that owns the budget, when known. */
  budgetScopeName: string | null;
  /** Tier lower bounds for this club's maximum, best first. */
  thresholds: TierThreshold[];
  /** Formation of every section of the club. */
  sections: ClubSectionsBlock;
  clubTypeNames: Record<number, string>;
};

const PENDING_INTENT: Record<PendingKind, "neutral" | "warning" | "info"> = {
  unsent: "neutral",
  validation: "info",
  union: "info",
  review: "warning",
};

function missingPoints(component: AnnualRankingComponentProgress): number {
  return Math.max(0, component.max_points - component.earned_points);
}

function PendingList({ items, yearName }: { items: AnnualRankingPendingItem[]; yearName: string }) {
  const t = useTranslations("evaluation.progress.annual");
  const formatDate = useFormatDate();
  return (
    <section aria-labelledby="club-pending" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 id="club-pending" className="text-sm font-semibold">
          {t("club.pendingTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("club.pendingMeta", { year: yearName })}</p>
      </div>
      <DataTableShell>
        {items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t("breakdown.pendingEmpty")}</p>
        ) : (
          <ul className="divide-y">
            {items.map((item, index) => {
              const kind = pendingKind(item.status);
              return (
                <li key={`${item.type}-${item.title}-${index}`} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium">{item.title}</span>
                    {item.due_date ? (
                      <span className="block text-muted-foreground">
                        {t("breakdown.dueDate", { date: formatDate(item.due_date, { day: "numeric", month: "short", year: "numeric" }) })}
                      </span>
                    ) : null}
                  </span>
                  <StatusBadge intent={PENDING_INTENT[kind]} label={t(`breakdown.pending.${kind}`)} size="sm" className="shrink-0" />
                </li>
              );
            })}
          </ul>
        )}
      </DataTableShell>
    </section>
  );
}

function ClubSections({
  block,
  yearName,
  clubTypeNames,
}: {
  block: ClubSectionsBlock;
  yearName: string;
  clubTypeNames: Record<number, string>;
}) {
  const t = useTranslations("evaluation.progress.annual");
  const formatNumber = useFormatNumber();
  const formatDateTime = useFormatDate();
  const latest = block.ok
    ? block.items
        .map((item) => item.composite_calculated_at)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1)
    : undefined;
  const pct = (value: number | null) => (value === null ? "—" : `${formatNumber(value, { maximumFractionDigits: 0 })} %`);

  return (
    <section aria-labelledby="club-sections" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 id="club-sections" className="text-sm font-semibold">
          {t("club.sectionsTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {latest
            ? t("club.sectionsMeta", { year: yearName, date: formatDateTime(latest) })
            : t("club.sectionsMetaNoDate", { year: yearName })}
        </p>
      </div>
      <DataTableShell>
        {!block.ok ? (
          <ErrorState
            variant="inline"
            kind={block.error.kind}
            {...(block.error.detail ? { detail: block.error.detail } : {})}
            retry
            className="px-4"
          />
        ) : block.items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t("club.sectionsEmpty")}</p>
        ) : (
          <ul className="divide-y">
            {block.items.map((item) => {
              const typeName =
                (item.club_type_id !== null ? clubTypeNames[item.club_type_id] : undefined) ?? item.section_name;
              return (
                <li key={item.club_section_id} className="space-y-1.5 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <ClubTypeLogo name={typeName} />
                    <span className="min-w-0 flex-1 truncate font-medium">{typeName}</span>
                    {item.composite_score_pct !== null ? (
                      <>
                        <ProgressBar
                          value={item.composite_score_pct}
                          tone={item.composite_score_pct < 50 ? "gap" : "default"}
                          label={t("sections.progressLabel", { club: typeName, pct: pct(item.composite_score_pct) })}
                          className="w-24"
                        />
                        <span className="w-12 shrink-0 text-right text-sm tabular-nums">{pct(item.composite_score_pct)}</span>
                      </>
                    ) : (
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {t(sectionScoreState(item) === "noMembers" ? "sectionState.noMembers" : "sectionState.notCalculated")}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {item.composition
                      ? t("club.composition", {
                          classes: pct(item.composition.class_pct),
                          investiture: pct(item.composition.investiture_pct),
                          camporees: pct(item.composition.camporee_pct),
                          members: item.active_enrollment_count,
                        })
                      : t("club.compositionMissing", { members: item.active_enrollment_count })}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </DataTableShell>
    </section>
  );
}

function AxisGroup({ title, earned, max, children }: { title: string; earned: number; max: number; children: ReactNode }) {
  const t = useTranslations("evaluation.progress.annual.club");
  const formatNumber = useFormatNumber();
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">
          {t.rich("axisPoints", {
            earned: formatNumber(earned),
            max: formatNumber(max),
            b: (chunks) => <span className="font-semibold text-foreground tabular-nums">{chunks}</span>,
          })}
        </p>
      </div>
      <DataTableShell>
        <ul className="divide-y">{children}</ul>
      </DataTableShell>
    </section>
  );
}

function ComponentRow({ component }: { component: AnnualRankingComponentProgress }) {
  const formatNumber = useFormatNumber();
  return (
    <li className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <span className="min-w-0 text-sm font-medium sm:w-56 sm:shrink-0">{component.label}</span>
      <ProgressBar value={component.progress_percentage} label={component.label} className="sm:flex-1" />
      <span className="text-sm tabular-nums text-muted-foreground sm:w-24 sm:shrink-0 sm:text-right">
        <span className="font-semibold text-foreground">{formatNumber(component.earned_points)}</span> /{" "}
        {formatNumber(component.max_points)}
      </span>
    </li>
  );
}

/**
 * Club page of «Progreso anual»: points of one section against its budget,
 * where the missing points are, what is pending in the folder and the
 * formation of every section of the club. Live data.
 */
export function ClubProgressPage({
  data,
  yearName,
  budgetScopeName,
  thresholds,
  sections,
  clubTypeNames,
}: ClubProgressPageProps) {
  const t = useTranslations("evaluation.progress.annual");
  const formatNumber = useFormatNumber();

  if (!data) {
    return (
      <EmptyState
        icon={ClipboardList}
        title={t("club.unavailableTitle")}
        description={t("club.unavailableDescription", { year: yearName })}
      />
    );
  }

  const pct = formatNumber(data.progress_percentage, { maximumFractionDigits: 1 });
  const components = breakdownComponents(data);
  const missing = [...components]
    .filter((component) => missingPoints(component) > 0)
    .sort((a, b) => missingPoints(b) - missingPoints(a))
    .slice(0, 4);
  const markers = data.max_points > 0
    ? thresholds
        .filter((tier) => tier.fromPoints !== null)
        .map((tier) => ({ key: tier.slug, label: tier.name, at: (tier.fromPoints ?? 0) / data.max_points }))
    : [];
  const ascending = [...thresholds].reverse().filter((tier) => tier.fromPoints !== null);
  const axes = data.axes.filter((axis) => axis.components.length > 0);

  return (
    <div className="space-y-6">
      <SummaryField
        title={t("club.fieldTitle", { year: yearName })}
        meta={budgetScopeName ? t("club.fieldMeta", { scope: budgetScopeName }) : undefined}
        lead={{
          value: t("club.leadOf", { earned: formatNumber(data.current_points), max: formatNumber(data.max_points) }),
          text: t("club.leadText", { pct }),
        }}
        bar={
          <StackedBar
            total={data.max_points}
            segments={[{ key: "points", label: t("fieldTable.colPoints"), value: data.current_points, tone: "ramp-2" }]}
            markers={markers}
            ariaLabel={t("club.barLabel", {
              earned: formatNumber(data.current_points),
              max: formatNumber(data.max_points),
              pct,
            })}
          />
        }
        aside={{
          title: t("club.missingTitle"),
          children:
            missing.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">{t("club.missingNone")}</p>
            ) : (
              <SummaryFieldList>
                {missing.map((component) => (
                  <SummaryFieldListItem
                    key={component.key}
                    label={component.label}
                    value={
                      <>
                        {t("breakdown.pointsOf", {
                          earned: formatNumber(component.earned_points),
                          max: formatNumber(component.max_points),
                        })}
                        <span className="ml-3 font-semibold text-foreground">−{formatNumber(missingPoints(component))}</span>
                      </>
                    }
                  />
                ))}
              </SummaryFieldList>
            ),
        }}
        foot={t("club.pendingCount", { count: data.pending_items.length })}
      >
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <TierChip name={data.current_tier?.name ?? null} position={tierPosition(thresholds, data.current_tier)} />
          <span className="text-muted-foreground">
            {data.next_tier && data.next_tier.points_to_reach !== null
              ? t.rich("club.missing", {
                  points: formatNumber(data.next_tier.points_to_reach),
                  tier: data.next_tier.name,
                  b: (chunks) => <span className="font-semibold text-foreground">{chunks}</span>,
                })
              : t("club.top")}
          </span>
        </div>
        {ascending.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {ascending
              .map((tier) => t("club.thresholdItem", { tier: tier.name, points: formatNumber(tier.fromPoints ?? 0) }))
              .join(" · ")}
          </p>
        ) : null}
      </SummaryField>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {axes.length > 0 ? (
            axes.map((axis) => (
              <AxisGroup key={axis.key} title={axis.label} earned={axis.earned_points} max={axis.max_points}>
                {axis.components.map((component) => (
                  <ComponentRow key={component.key} component={component} />
                ))}
              </AxisGroup>
            ))
          ) : components.length > 0 ? (
            <AxisGroup title={t("breakdown.componentsTitle")} earned={data.current_points} max={data.max_points}>
              {components.map((component) => (
                <ComponentRow key={component.key} component={component} />
              ))}
            </AxisGroup>
          ) : (
            <p className="text-sm text-muted-foreground">{t("breakdown.componentsEmpty")}</p>
          )}
        </div>
        <div className="space-y-6">
          <PendingList items={data.pending_items} yearName={yearName} />
          <ClubSections block={sections} yearName={yearName} clubTypeNames={clubTypeNames} />
        </div>
      </div>
    </div>
  );
}
