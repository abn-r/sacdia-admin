import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Lock, Plus, Settings2 } from "lucide-react";

import { ProgressBudgetsTable, type BudgetRow } from "@/components/annual-rankings/progress-budgets-table";
import { ProgressPanel } from "@/components/annual-rankings/progress-panel";
import { TierChip } from "@/components/annual-rankings/tier-chip";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import {
  BarLegend,
  StackedBar,
  SummaryField,
  SummaryFieldList,
  SummaryFieldListItem,
  type BarSegment,
} from "@/components/shared/summary-field";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TierThreshold } from "@/lib/annual-rankings/progress-scope";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import { useFormatNumber } from "@/lib/format-locale";

export type BudgetAxis = { key: string; label: string; points: number };

export type ConfigFieldView =
  | {
      kind: "field";
      /** Budget that applies in the field; `null` = none. */
      applied: { points: number; source: "union" | "local_field"; unionName: string; axes: BudgetAxis[] } | null;
      union: { name: string; points: number | null } | null;
      /** Points of the field's own budget (only exists while its union has none). */
      ownPoints: number | null;
    }
  | {
      kind: "union";
      budget: { points: number; axes: BudgetAxis[] } | null;
      /** What each field of the union uses. */
      fields: { id: number; name: string; use: "union" | "own" | "none"; points: number | null }[];
    }
  | {
      kind: "aggregate";
      configured: number;
      total: number;
      childLevel: "division" | "union";
      children: { id: number; name: string; configured: number; total: number }[];
    };

export type ConfigTabView =
  | { kind: "error"; error: ErrorStateFromError }
  | {
      kind: "ready";
      field: ConfigFieldView;
      budgets: BudgetRow[];
      tiers: TierThreshold[];
      /** Points the «Sobre N pts» column uses; `applied` says if it is the budget of this level. */
      tierBase: { points: number; applied: boolean };
    };

export type ProgressConfigTabProps = {
  clubTypeName: string;
  yearName: string;
  territoryName: string;
  canManageBudgets: boolean;
  canEditTiers: boolean;
  newBudgetHref: string;
  tiersHref: string;
  tabs: ReactNode;
  view: ConfigTabView;
};

function axisLabelKey(key: string): "administrative" | "operational" | null {
  return key === "administrative" || key === "operational" ? key : null;
}

function ConfigField({
  view,
  clubTypeName,
  yearName,
  territoryName,
}: {
  view: ConfigFieldView;
  clubTypeName: string;
  yearName: string;
  territoryName: string;
}) {
  const t = useTranslations("evaluation.progress.annual.config");
  const tAxes = useTranslations("evaluation.progress.annual.budgetForm.axes");
  const formatNumber = useFormatNumber();
  const foot = t("foot");

  const axisBar = (axes: BudgetAxis[], max: number) => {
    const segments: BarSegment[] = axes.map((axis, index) => {
      const key = axisLabelKey(axis.key);
      return {
        key: axis.key,
        label: key ? tAxes(key) : axis.label,
        value: axis.points,
        tone: index === 0 ? "ramp-1" : "ramp-3",
      };
    });
    return {
      bar: (
        <StackedBar
          segments={segments}
          ariaLabel={t("axesLabel", {
            max: formatNumber(max),
            detail: segments.map((segment) => `${segment.label} ${formatNumber(segment.value)}`).join(", "),
          })}
        />
      ),
      legend: <BarLegend items={segments.map((segment) => ({ ...segment, value: formatNumber(segment.value) }))} />,
    };
  };

  if (view.kind === "aggregate") {
    const segments: BarSegment[] = [
      { key: "with", label: t("withBudget"), value: view.configured, tone: "ramp-1" },
      { key: "without", label: t("withoutBudget"), value: Math.max(0, view.total - view.configured), tone: "gap" },
    ];
    return (
      <SummaryField
        title={t("aggTitle", { type: clubTypeName, year: yearName })}
        meta={territoryName}
        lead={{ value: t("aggLead", { configured: formatNumber(view.configured), total: formatNumber(view.total) }), text: t("aggText") }}
        bar={
          <StackedBar
            segments={segments}
            ariaLabel={t("aggBarLabel", { configured: formatNumber(view.configured), total: formatNumber(view.total) })}
          />
        }
        legend={<BarLegend items={segments.map((segment) => ({ ...segment, value: formatNumber(segment.value) }))} />}
        aside={{
          title: view.childLevel === "division" ? t("byDivision") : t("byUnion"),
          children: (
            <SummaryFieldList>
              {view.children.map((child) => {
                const missing = Math.max(0, child.total - child.configured);
                return (
                  <SummaryFieldListItem
                    key={child.id}
                    label={child.name}
                    value={
                      missing === 0 ? (
                        <StatusBadge intent="success" label={t("completeChip")} size="sm" />
                      ) : (
                        <StatusBadge intent="warning" label={t("missingChip", { missing, total: child.total })} size="sm" />
                      )
                    }
                  />
                );
              })}
            </SummaryFieldList>
          ),
        }}
        foot={t("aggFoot")}
      />
    );
  }

  if (view.kind === "union") {
    const axes = view.budget ? axisBar(view.budget.axes, view.budget.points) : null;
    return (
      <SummaryField
        title={t("fieldTitle", { territory: territoryName })}
        meta={t("fieldMeta", { type: clubTypeName, year: yearName })}
        lead={
          view.budget
            ? { value: t("pts", { points: formatNumber(view.budget.points) }), text: t("unionWide") }
            : { value: t("noBudget") }
        }
        bar={axes?.bar}
        legend={axes?.legend}
        aside={{
          title: t("perFieldTitle"),
          children: (
            <SummaryFieldList>
              {view.fields.map((field) => (
                <SummaryFieldListItem
                  key={field.id}
                  label={field.name}
                  value={
                    field.use === "union"
                      ? t("sourceFieldUsesUnion")
                      : field.use === "own" && field.points !== null
                        ? t("sourceFieldOwn", { points: formatNumber(field.points) })
                        : t("sourceNone")
                  }
                />
              ))}
            </SummaryFieldList>
          ),
        }}
        foot={foot}
      />
    );
  }

  const axes = view.applied ? axisBar(view.applied.axes, view.applied.points) : null;
  return (
    <SummaryField
      title={t("fieldTitle", { territory: territoryName })}
      meta={t("fieldMeta", { type: clubTypeName, year: yearName })}
      lead={
        view.applied
          ? {
              value: t("pts", { points: formatNumber(view.applied.points) }),
              text: view.applied.source === "union" ? t("inherited", { union: view.applied.unionName }) : t("ownField"),
            }
          : { value: t("noBudget") }
      }
      bar={axes?.bar}
      legend={axes?.legend}
      aside={{
        title: t("sourceTitle"),
        children: (
          <SummaryFieldList>
            {view.union ? (
              <SummaryFieldListItem
                label={view.union.name}
                value={
                  view.union.points !== null
                    ? t("sourceUnionActive", { points: formatNumber(view.union.points) })
                    : t("sourceNone")
                }
              />
            ) : null}
            <SummaryFieldListItem
              label={territoryName}
              value={
                view.applied?.source === "union"
                  ? t("sourceFieldUsesUnion")
                  : view.ownPoints !== null
                    ? t("sourceFieldOwn", { points: formatNumber(view.ownPoints) })
                    : t("sourceNone")
              }
            />
          </SummaryFieldList>
        ),
      }}
      foot={foot}
    />
  );
}

/** Configuración: the budget that applies at this level, the budgets here and the national recognitions. */
export function ProgressConfigTab({
  clubTypeName,
  yearName,
  territoryName,
  canManageBudgets,
  canEditTiers,
  newBudgetHref,
  tiersHref,
  tabs,
  view,
}: ProgressConfigTabProps) {
  const t = useTranslations("evaluation.progress.annual.config");
  const formatNumber = useFormatNumber();

  if (view.kind === "error") {
    return (
      <div className="space-y-6">
        {tabs}
        <ErrorState kind={view.error.kind} {...(view.error.detail ? { detail: view.error.detail } : {})} retry />
      </div>
    );
  }

  const lastTier = view.tiers.at(-1);
  return (
    <div className="space-y-6">
      <ConfigField view={view.field} clubTypeName={clubTypeName} yearName={yearName} territoryName={territoryName} />
      {tabs}
      <ProgressPanel
        title={canManageBudgets ? t("budgetsTitleWriter") : t("budgetsTitleReader")}
        meta={t("budgetsMeta", { count: view.budgets.length })}
        action={
          canManageBudgets ? (
            <Button asChild size="sm">
              <Link href={newBudgetHref}>
                <Plus aria-hidden />
                {t("newBudget")}
              </Link>
            </Button>
          ) : null
        }
        note={
          canManageBudgets ? null : (
            <>
              <Lock className="size-3.5 shrink-0" aria-hidden />
              {t("readOnlyBudgets")}
            </>
          )
        }
      >
        {view.budgets.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Settings2}
              title={t("budgetsEmptyTitle")}
              description={canManageBudgets ? t("budgetsEmptyWriter") : t("budgetsEmptyReader")}
            />
          </div>
        ) : (
          <ProgressBudgetsTable rows={view.budgets} canManage={canManageBudgets} />
        )}
      </ProgressPanel>
      <ProgressPanel
        title={t("tiersTitle")}
        meta={
          view.tierBase.applied
            ? t("tiersMetaApplied", { points: formatNumber(view.tierBase.points) })
            : t("tiersMetaExample", { points: formatNumber(view.tierBase.points) })
        }
        action={
          canEditTiers ? (
            <Button asChild size="sm" variant="outline">
              <Link href={tiersHref}>{t("editTiers")}</Link>
            </Button>
          ) : null
        }
        note={
          canEditTiers ? null : (
            <>
              <Lock className="size-3.5 shrink-0" aria-hidden />
              {t("readOnlyTiers")}
            </>
          )
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("colTier")}</TableHead>
              <TableHead className="text-right">{t("colFrom")}</TableHead>
              <TableHead className="text-right">{t("colOver", { points: formatNumber(view.tierBase.points) })}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {view.tiers.map((tier, index) => (
              <TableRow key={tier.slug}>
                <TableCell>
                  <TierChip name={tier.name} position={index} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{t("fromPct", { pct: formatNumber(tier.fromPct) })}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {tier.fromPoints === null ? "—" : t("fromPoints", { points: formatNumber(tier.fromPoints) })}
                </TableCell>
              </TableRow>
            ))}
            {lastTier ? (
              <TableRow>
                <TableCell>
                  <TierChip name={null} />
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {t("belowPct", { pct: formatNumber(lastTier.fromPct) })}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {lastTier.fromPoints === null ? "—" : t("belowPoints", { points: formatNumber(lastTier.fromPoints) })}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </ProgressPanel>
    </div>
  );
}
