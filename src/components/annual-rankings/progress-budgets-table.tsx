"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Trash2 } from "lucide-react";

import { AnnualBudgetDeleteDialog } from "@/components/annual-rankings/annual-budget-delete-dialog";
import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AnnualRankingConfig } from "@/lib/api/annual-rankings";
import { useFormatNumber } from "@/lib/format-locale";

export type BudgetRow = {
  config: AnnualRankingConfig;
  scopeName: string;
  scopeKind: "union" | "local_field";
  clubTypeName: string;
  yearName: string;
  /** Axis points in order («450 + 550»). */
  axes: number[];
  /** Fields whose clubs use the budget today (delete dialog). */
  fieldsUsing: number;
  editHref: string;
};

/** Budgets of the level on screen; edit and delete only with `manage_budgets`. */
export function ProgressBudgetsTable({ rows, canManage }: { rows: BudgetRow[]; canManage: boolean }) {
  const t = useTranslations("evaluation.progress.annual.config");
  const formatNumber = useFormatNumber();
  const [deleting, setDeleting] = useState<BudgetRow | null>(null);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("colScope")}</TableHead>
            <TableHead>{t("colType")}</TableHead>
            <TableHead className="text-right">{t("colYear")}</TableHead>
            <TableHead className="text-right">{t("colMax")}</TableHead>
            <TableHead className="max-md:hidden">{t("colAxes")}</TableHead>
            {canManage ? <RowActionsHead /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.config.annual_ranking_config_id}>
              <TableCell>
                <span className="block font-medium">{row.scopeName}</span>
                <span className="block text-xs text-muted-foreground">
                  {row.scopeKind === "union" ? t("scopeUnion") : t("scopeField")}
                </span>
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  <ClubTypeLogo name={row.clubTypeName} height={16} />
                  {row.clubTypeName}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.yearName}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(row.config.max_points)}</TableCell>
              <TableCell className="text-muted-foreground tabular-nums max-md:hidden">
                {row.axes.map((points) => formatNumber(points)).join(" + ")}
              </TableCell>
              {canManage ? (
                <TableCell>
                  <RowActions
                    label={row.scopeName}
                    actions={[
                      { label: t("edit"), icon: Pencil, href: row.editHref },
                      { label: t("delete"), icon: Trash2, destructive: true, onSelect: () => setDeleting(row) },
                    ]}
                  />
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <AnnualBudgetDeleteDialog
        config={deleting?.config ?? null}
        scopeName={deleting?.scopeName ?? ""}
        clubTypeName={deleting?.clubTypeName ?? ""}
        yearName={deleting?.yearName ?? ""}
        fieldsUsing={deleting?.fieldsUsing ?? 0}
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      />
    </>
  );
}
