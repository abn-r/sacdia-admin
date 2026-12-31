"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, ChevronRight, Globe } from "lucide-react";

import {
  CoverageBar,
  CoverageLegend,
  MiniCoverage,
  MobileLabel,
  RT,
  useCoordinationDates,
} from "@/components/coordination/coordination-ui";
import { SummaryField, SummaryFieldList } from "@/components/shared/summary-field";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CoordinationFieldRollup } from "@/lib/api/coordination";
import {
  fieldsNeedingAttention,
  personName,
  territoryTotals,
  type CoverageCounts,
} from "@/lib/coordination/coverage";
import { cn } from "@/lib/utils";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;
const HEAD = "h-auto min-h-9 px-3 py-1.5 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4";
const CELL = "px-3 py-2.5 align-middle text-sm first:pl-4 last:pr-4";

function countsOf(field: CoordinationFieldRollup): CoverageCounts {
  return { total: field.sections, with: field.with_coordinator, onlyAll: field.general_only, none: field.without };
}

function FieldRow({ field, href }: { field: CoordinationFieldRollup; href: string }) {
  const t = useTranslations("coordination.territory");
  const router = useRouter();
  const { long } = useCoordinationDates();
  return (
    <TableRow
      className={cn(RT.row, "cursor-pointer")}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) return;
        router.push(href, { scroll: false });
      }}
      data-testid={`coordination-field-${field.local_field_id}`}
    >
      <TableHead scope="row" className={cn(CELL, RT.main, "h-auto")}>
        <Link
          href={href}
          scroll={false}
          className="rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {field.name}
        </Link>
        {field.zones_active === 0 ? (
          <span className="block font-normal text-muted-foreground text-xs">{t("noZones")}</span>
        ) : null}
      </TableHead>
      <TableCell className={cn(CELL, RT.sub, "hidden text-right tabular-nums md:table-cell")}>
        <MobileLabel>{t("colZones")}</MobileLabel>
        {field.zones_active}
      </TableCell>
      <TableCell className={cn(CELL, RT.sub, "hidden text-right tabular-nums md:table-cell")}>
        <MobileLabel>{t("colFree")}</MobileLabel>
        <span className={cn(field.free_districts > 0 && "font-medium text-warning")}>{field.free_districts}</span>
      </TableCell>
      <TableCell className={cn(CELL, RT.fig)}>
        <MiniCoverage counts={countsOf(field)} />
      </TableCell>
      <TableCell className={cn(CELL, RT.sub, "hidden text-right tabular-nums sm:table-cell")}>
        <MobileLabel>{t("colNone")}</MobileLabel>
        <span className={cn(field.without > 0 && "font-medium text-warning")}>{field.without}</span>
      </TableCell>
      <TableCell className={cn(CELL, RT.sub, "hidden max-sm:flex max-sm:basis-full max-sm:flex-wrap max-sm:items-center lg:table-cell")}>
        <MobileLabel>{t("colGeneral")}</MobileLabel>
        {field.general ? (
          <span className="flex flex-col">
            <span className="font-medium text-foreground">{personName(field.general)}</span>
            {field.general.start_date ? (
              <span className="text-muted-foreground text-xs">{t("since", { date: long(field.general.start_date) })}</span>
            ) : null}
          </span>
        ) : (
          <Badge variant="soft-warning">
            <AlertCircle aria-hidden />
            {t("nobody")}
          </Badge>
        )}
      </TableCell>
      <TableCell className={cn(CELL, RT.hide, "w-10 text-muted-foreground")}>
        <ChevronRight className="size-4" aria-hidden />
      </TableCell>
    </TableRow>
  );
}

/** Union, division, administration and super admin: coverage of the territory and its table of fields. */
export function CoordinationTerritory({
  name,
  fields,
  today,
  groupByUnion,
  hrefOf,
}: {
  name: string;
  fields: CoordinationFieldRollup[];
  today: string;
  groupByUnion: boolean;
  hrefOf: (field: CoordinationFieldRollup) => string;
}) {
  const t = useTranslations("coordination");
  const { long } = useCoordinationDates();
  const totals = territoryTotals(fields);
  const counts: CoverageCounts = { total: totals.sections, with: totals.with, onlyAll: totals.onlyAll, none: totals.none };
  const attention = fieldsNeedingAttention(fields);

  const unions = new Map<string, { name: string; fields: CoordinationFieldRollup[] }>();
  for (const field of fields) {
    const key = String(field.union_id ?? "none");
    if (!unions.has(key)) unions.set(key, { name: field.union_name ?? "", fields: [] });
    unions.get(key)!.fields.push(field);
  }
  const groups = [...unions.values()].sort((a, b) => a.name.localeCompare(b.name));
  const sorted = (list: CoordinationFieldRollup[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <SummaryField
        title={t("territory.title", { name })}
        meta={t("summary.today", { date: long(today) })}
        lead={{
          value: t("summary.ofTotal", { with: counts.with, total: counts.total }),
          text: t("territory.leadText", { count: totals.fields }),
        }}
        bar={
          <CoverageBar
            counts={counts}
            ariaLabel={t("summary.barLabel", { with: counts.with, onlyAll: counts.onlyAll, none: counts.none })}
          />
        }
        legend={<CoverageLegend counts={counts} />}
        aside={{
          title: t("territory.attentionTitle"),
          children:
            attention.length > 0 ? (
              <SummaryFieldList>
                {attention.map((field) => (
                  <li key={field.local_field_id} className="flex items-center justify-between gap-4 py-2 text-sm">
                    <Link
                      href={hrefOf(field)}
                      scroll={false}
                      className="min-w-0 truncate rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {field.name}
                    </Link>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {field.without > 0
                        ? t.rich("territory.attentionNone", { count: field.without, b })
                        : !field.general
                          ? t("territory.attentionGeneral")
                          : t("territory.attentionZones")}
                    </span>
                  </li>
                ))}
              </SummaryFieldList>
            ) : (
              <p className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle2 className="size-4 text-success" aria-hidden />
                {t("territory.allOk")}
              </p>
            ),
        }}
      >
        <p className="flex items-start gap-2 text-sm text-foreground">
          <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>
            {totals.withoutGeneral > 0
              ? t.rich("territory.withoutGeneral", { count: totals.withoutGeneral, total: totals.fields, b })
              : t("territory.allGeneral")}
            {totals.withoutZones > 0 ? t("territory.withoutZones", { count: totals.withoutZones }) : null}
            {"."}
          </span>
        </p>
      </SummaryField>

      <section aria-labelledby="coordination-fields-title" className="overflow-hidden rounded-xl bg-card shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b px-4 py-3">
          <h2 id="coordination-fields-title" className="font-semibold text-base text-foreground tracking-tight">
            {t("territory.tableTitle")}
          </h2>
          <span className="text-muted-foreground text-xs">{t("territory.tableMeta")}</span>
        </div>
        <Table className={RT.table}>
          <caption className="sr-only">{t("territory.caption", { name })}</caption>
          <TableHeader className={RT.header}>
            <TableRow className="hover:bg-transparent">
              <TableHead className={HEAD}>{t("territory.colField")}</TableHead>
              <TableHead className={cn(HEAD, "hidden text-right md:table-cell")}>{t("territory.colZones")}</TableHead>
              <TableHead className={cn(HEAD, "hidden text-right md:table-cell")}>{t("territory.colFree")}</TableHead>
              <TableHead className={HEAD}>{t("territory.colWith")}</TableHead>
              <TableHead className={cn(HEAD, "hidden text-right sm:table-cell")}>{t("territory.colNone")}</TableHead>
              <TableHead className={cn(HEAD, "hidden lg:table-cell")}>{t("territory.colGeneral")}</TableHead>
              <TableHead className={HEAD}>
                <span className="sr-only">{t("territory.colOpen")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className={RT.body}>
            {groupByUnion
              ? groups.map((group) => {
                  const sub = territoryTotals(group.fields);
                  return (
                    <Fragment key={group.name}>
                      <TableRow className={cn(RT.groupRow, "bg-muted/40 hover:bg-muted/40")}>
                        <TableHead
                          scope="colgroup"
                          colSpan={7}
                          className={cn(CELL, "h-auto whitespace-normal font-medium text-foreground max-sm:block max-sm:flex-1 max-sm:p-0!")}
                        >
                          {group.name}{" "}
                          <span className="font-normal text-muted-foreground tabular-nums">
                            {t("territory.unionGroup", { count: sub.fields, with: sub.with, total: sub.sections })}
                          </span>
                        </TableHead>
                      </TableRow>
                      {sorted(group.fields).map((field) => (
                        <FieldRow key={field.local_field_id} field={field} href={hrefOf(field)} />
                      ))}
                    </Fragment>
                  );
                })
              : sorted(fields).map((field) => <FieldRow key={field.local_field_id} field={field} href={hrefOf(field)} />)}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
