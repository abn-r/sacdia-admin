"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Users } from "lucide-react";

import { useCertDates } from "@/components/certifications/certification-format";
import { useDurationText } from "@/components/certifications/certification-header";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorState, type ErrorStateProps } from "@/components/shared/error-state";
import { StackedBar } from "@/components/shared/summary-field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RequirementStats } from "@/lib/certifications/enrollments";
import {
  moduleBoard,
  requirementStats,
  type CertificationProgram,
  type ModuleBoardRow,
} from "@/lib/certifications/program";
import { cn } from "@/lib/utils";

const HEAD = "h-auto min-h-9 px-3 py-2 text-xs font-medium text-muted-foreground";
const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

/** «Lo tienen completo»: bar and «X de N»; «Sin dato» when B2 does not report it. */
function CompleteBar({ row }: { row: ModuleBoardRow }) {
  const t = useTranslations("evaluation.certYear.certifications.program");
  if (row.complete === null) {
    return <span className="text-muted-foreground text-sm">{t("completeUnknown")}</span>;
  }
  return (
    <span className="flex items-center gap-3">
      <StackedBar
        className="min-w-24 flex-1"
        total={row.enrollments}
        segments={[{ key: "complete", label: t("colComplete"), value: row.complete, tone: "ramp-1" }]}
        ariaLabel={t("barLabel", { complete: row.complete, total: row.enrollments })}
      />
      <span className="shrink-0 text-foreground text-sm tabular-nums">
        {t("completeOf", { complete: row.complete, total: row.enrollments })}
      </span>
    </span>
  );
}

/** «Avance por módulo» (V3 board): who has each module complete, sent, with changes and where people get stuck. */
function ModuleBoard({
  program,
  stats,
  where,
}: {
  program: CertificationProgram;
  stats: RequirementStats;
  where: string;
}) {
  const t = useTranslations("evaluation.certYear.certifications.program");
  if (stats.enrollments === 0) {
    return (
      <div role="status" className="flex flex-col items-start gap-1.5 rounded-xl bg-card p-4 shadow-card sm:p-5">
        <Users aria-hidden className="size-[18px] text-muted-foreground" />
        <p className="font-semibold text-foreground text-sm">{t("boardEmptyTitle", { where })}</p>
        <p className="max-w-2xl text-muted-foreground text-sm">{t("boardEmptyText")}</p>
      </div>
    );
  }
  const rows = moduleBoard(program, stats);
  const heading = (row: ModuleBoardRow, index: number) =>
    t("moduleHeading", { index: index + 1, name: row.module.name });

  return (
    <DataTableShell>
      <div className="hidden md:block">
        <Table aria-label={t("boardHeading")}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={cn(HEAD, "w-[28%]")}>{t("colModule")}</TableHead>
              <TableHead className={HEAD}>{t("colComplete")}</TableHead>
              <TableHead className={cn(HEAD, "w-24 text-right")}>{t("colSubmitted")}</TableHead>
              <TableHead className={cn(HEAD, "w-28 text-right")}>{t("colChanges")}</TableHead>
              <TableHead className={HEAD}>{t("colStuck")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row.module.module_id || index} className="hover:bg-transparent" data-testid={`board-${row.module.module_id}`}>
                <TableCell className="whitespace-normal px-3 py-2">
                  <span className="block font-medium text-foreground">{heading(row, index)}</span>
                  <span className="block text-muted-foreground text-xs">{t("moduleRequirements", { count: row.required })}</span>
                </TableCell>
                <TableCell className="px-3 py-2">
                  <CompleteBar row={row} />
                </TableCell>
                <TableCell className={cn("px-3 py-2 text-right", row.submitted ? "text-foreground" : "text-muted-foreground")}>
                  {row.submitted}
                </TableCell>
                <TableCell className={cn("px-3 py-2 text-right", row.changes ? "text-foreground" : "text-muted-foreground")}>
                  {row.changes}
                </TableCell>
                <TableCell className="whitespace-normal px-3 py-2 text-sm">
                  {row.stuck ? (
                    <span>
                      {row.stuck.requirement.name}{" "}
                      <span className="text-muted-foreground">· {t("stuckCount", { count: row.stuck.changes })}</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t("nobodyStuck")}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul aria-label={t("boardHeading")} className="divide-y md:hidden">
        {rows.map((row, index) => (
          <li key={row.module.module_id || index} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-3 py-2.5 text-sm">
            <span className="font-medium text-foreground">{heading(row, index)}</span>
            <span className="flex flex-col items-end text-right">
              <span className="font-semibold text-foreground tabular-nums">
                {row.complete === null
                  ? t("completeUnknown")
                  : t("completeOf", { complete: row.complete, total: row.enrollments })}
              </span>
              {row.complete === null ? null : (
                <span className="text-muted-foreground text-xs">{t("mobileComplete")}</span>
              )}
            </span>
            <span className="col-span-2 text-[13px] text-muted-foreground tabular-nums">
              {t("mobileSub", { submitted: row.submitted, changes: row.changes })}
            </span>
            {row.stuck ? (
              <span className="col-span-2 text-[13px] text-muted-foreground">
                {t("mobileStuck", { name: row.stuck.requirement.name })}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1 border-t px-3 py-2.5 text-muted-foreground text-xs sm:flex-row sm:justify-between">
        <span>{t("foot", { count: stats.enrollments })}</span>
        <span>{t("footRight")}</span>
      </div>
    </DataTableShell>
  );
}

/**
 * «Ver programa» (A5): the module board from B2 and the requirements of the
 * published version (B3) with «Obligatorio». Read only; configured in Catálogos.
 */
export function CertificationProgramView({
  program,
  stats,
  statsFailure,
  where,
}: {
  program: CertificationProgram;
  stats: RequirementStats | null;
  statsFailure: Pick<ErrorStateProps, "kind" | "detail"> | null;
  where: string;
}) {
  const t = useTranslations("evaluation.certYear.certifications.program");
  const dates = useCertDates();
  const duration = useDurationText()(program.version);
  const version = program.version;

  return (
    <div className="space-y-6">
      {version ? (
        <p className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-muted/60 px-3.5 py-2.5 text-muted-foreground text-sm">
          <span>
            {version.published_at
              ? t.rich("versionPublished", { number: version.version_number, date: dates.long(version.published_at), b })
              : t.rich("versionLine", { number: version.version_number, b })}
          </span>
          {duration ? <span>{t.rich("duration", { duration, b })}</span> : null}
        </p>
      ) : null}

      <section aria-labelledby="cert-board-heading" className="space-y-2">
        <h2 id="cert-board-heading" className="font-semibold text-base text-foreground tracking-tight">
          {t("boardHeading")}
        </h2>
        {statsFailure ? (
          <div className="rounded-xl bg-card p-2 shadow-card">
            <ErrorState {...statsFailure} variant="inline" title={t("boardFailed")} retry />
          </div>
        ) : stats ? (
          <ModuleBoard program={program} stats={stats} where={where} />
        ) : null}
      </section>

      <section aria-labelledby="cert-reqs-heading" className="space-y-3">
        <h2 id="cert-reqs-heading" className="font-semibold text-base text-foreground tracking-tight">
          {t("requirementsHeading")}
        </h2>
        {program.modules.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("noModules")}</p>
        ) : (
          <div className="space-y-5">
            {program.modules.map((mod, index) => (
              <section key={mod.module_id || index} aria-labelledby={`cert-m-${index}`} className="space-y-2">
                <div className="flex items-baseline gap-3">
                  <span className="w-5 shrink-0 text-muted-foreground tabular-nums">{index + 1}</span>
                  <div className="min-w-0">
                    <h3 id={`cert-m-${index}`} className="font-semibold text-foreground">
                      {mod.name}
                    </h3>
                    {mod.description ? <p className="text-muted-foreground text-sm">{mod.description}</p> : null}
                  </div>
                </div>
                <ol className="ml-8 divide-y overflow-hidden rounded-xl bg-card shadow-card">
                  {mod.requirements.map((req) => {
                    const s = stats ? requirementStats(stats, req.section_id) : null;
                    return (
                      <li key={req.section_id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 px-3.5 py-2.5">
                        <span className="font-medium text-foreground text-sm">{req.name}</span>
                        <span className="text-muted-foreground text-xs">{req.required ? t("required") : t("optional")}</span>
                        {req.description ? (
                          <span className="col-span-2 text-muted-foreground text-xs">{req.description}</span>
                        ) : null}
                        {s && stats && stats.enrollments > 0 ? (
                          <span className="col-span-2 text-muted-foreground text-xs tabular-nums">
                            {t("requirementApproved", { approved: s.approved, total: stats.enrollments })}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}
      </section>

      <p className="flex items-start gap-2 text-muted-foreground text-sm">
        <BookOpen aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{t("note")}</span>
      </p>
    </div>
  );
}
