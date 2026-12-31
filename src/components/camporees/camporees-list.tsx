"use client";

import Link from "next/link";
import Image from "next/image";
import { useId, useMemo, useState } from "react";
import { ChevronRight, Eye, Pencil, Plus, Search, Tent, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, ErrorStateTableRow } from "@/components/shared/error-state";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import { CamporeeDeleteConfirm } from "@/components/camporees/camporee-delete-confirm";
import { CamporeePhaseChip } from "@/components/camporees/camporee-phase-chip";
import type { CamporeeEventSection } from "@/lib/api/camporee-events";
import type { LoadFailure } from "@/lib/camporees/detail-data";
import {
  filterHubRows,
  groupHubRows,
  isCurrentPhase,
  sortHubRows,
  type CamporeeGroupKey,
  type CamporeeHubRow,
  type CamporeePhaseFilter,
  type CamporeeScopeFilter,
} from "@/lib/camporees/list";
import { camporeeBasePath } from "@/lib/camporees/groups";
import type { CamporeeKind } from "@/lib/camporees/normalize";
import { resolveSectionLogoSrc } from "@/lib/camporees/section-logo";
import { formatCalendarDateRange } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

export interface CamporeesListProps {
  rows: CamporeeHubRow[];
  /** Everything failed: shown inside the table frame, never as an empty list. */
  failure: LoadFailure | null;
  /** Only one of the two requests failed: the list is shown with a notice. */
  partialFailure: CamporeeKind | null;
  /** Kinds the user may create (territory AND capability). */
  creatableKinds: CamporeeKind[];
  initialScope?: CamporeeScopeFilter;
}

const PHASE_FILTERS: CamporeePhaseFilter[] = ["current", "done", "all"];
const SCOPE_VALUES: CamporeeScopeFilter[] = ["all", "local", "union"];
const COL_SPAN = 8;

function newHref(kind: CamporeeKind) {
  return kind === "union" ? "/dashboard/campamentos/new?kind=union" : "/dashboard/campamentos/new";
}

export function CamporeesList({
  rows,
  failure,
  partialFailure,
  creatableKinds,
  initialScope = "all",
}: CamporeesListProps) {
  const t = useTranslations("camporees.hub");
  const tc = useTranslations("camporees");
  const tf = useTranslations("camporees.form");
  const locale = useLocale();
  const searchId = useId();
  const scopeId = useId();
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState<CamporeePhaseFilter>("current");
  const [scope, setScope] = useState<CamporeeScopeFilter>(initialScope);
  const [deleting, setDeleting] = useState<CamporeeHubRow | null>(null);

  const currentCount = rows.filter((row) => isCurrentPhase(row.phase)).length;
  const counts: Record<CamporeePhaseFilter, number> = {
    current: currentCount,
    done: rows.length - currentCount,
    all: rows.length,
  };
  const visible = useMemo(
    () => sortHubRows(filterHubRows(rows, { query, phase, scope })),
    [rows, query, phase, scope],
  );
  const groups = useMemo(
    () => (phase === "done" ? null : groupHubRows(visible)),
    [visible, phase],
  );

  const phaseLabels: Record<CamporeePhaseFilter, string> = {
    current: t("filterCurrent"),
    done: t("filterDone"),
    all: t("filterAll"),
  };
  const scopeLabels: Record<CamporeeScopeFilter, string> = {
    all: t("scopeAll"),
    local: t("scopeLocal"),
    union: t("scopeUnion"),
  };
  const groupLabels: Record<CamporeeGroupKey, string> = {
    in_progress: t("groupInProgress"),
    registration: t("groupRegistration"),
    preparation: t("groupPreparation"),
    finished: t("groupFinished"),
  };
  const sectionNames: Record<CamporeeEventSection, string> = {
    adventurers: tf("adventurers"),
    pathfinders: tf("pathfinders"),
    master_guides: tf("masterGuides"),
  };

  function clearFilters() {
    setQuery("");
    setPhase("all");
    setScope("all");
  }

  function actionsFor(row: CamporeeHubRow) {
    const base = camporeeBasePath(row.kind, row.id);
    return [
      { label: tc("list.viewDetail"), icon: Eye, href: base },
      { label: tc("unionList.editLabel"), icon: Pencil, href: `${base}/edit`, hidden: !row.canEdit },
      {
        label: `${tc("list.deleteLabel")}…`,
        icon: Trash2,
        destructive: true,
        hidden: !row.canDelete,
        onSelect: () => setDeleting(row),
      },
    ];
  }

  const create =
    creatableKinds.length === 0 ? null : creatableKinds.length === 1 ? (
      <Button asChild>
        <Link href={newHref(creatableKinds[0]!)}>
          <Plus className="size-4" aria-hidden="true" />
          {t("newCamporee")}
        </Link>
      </Button>
    ) : (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>
            <Plus className="size-4" aria-hidden="true" />
            {t("newCamporee")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {creatableKinds.map((kind) => (
            <DropdownMenuItem key={kind} asChild>
              <Link href={newHref(kind)}>{kind === "union" ? t("newUnion") : t("newLocal")}</Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );

  function renderRow(row: CamporeeHubRow) {
    const base = camporeeBasePath(row.kind, row.id);
    const { range, year } = formatCalendarDateRange(row.start_date, row.end_date, locale);
    return (
      <TableRow key={`${row.kind}-${row.id}`}>
        <TableCell className="px-3 py-2.5 align-middle">
          <Link prefetch={false} href={base} className="block font-medium hover:underline">
            {row.name}
          </Link>
          {row.place && <small className="block text-xs text-muted-foreground">{row.place}</small>}
        </TableCell>
        <TableCell className="px-3 py-2.5 align-middle text-sm">
          {row.owner ?? "—"}
          {row.kind === "union" && row.fieldsCount != null && (
            <small className="block text-xs text-muted-foreground">
              {t("fieldsCount", { count: row.fieldsCount })}
            </small>
          )}
        </TableCell>
        <TableCell className="px-3 py-2.5 align-middle text-sm tabular-nums">
          {range} {year}
        </TableCell>
        <TableCell className="px-3 py-2.5 align-middle">
          <span className="flex items-center gap-1.5">
            {row.sections.map((section) => (
              <Image
                key={section}
                src={resolveSectionLogoSrc(section)}
                alt={sectionNames[section]}
                title={sectionNames[section]}
                width={20}
                height={20}
                className="size-5 object-contain"
              />
            ))}
          </span>
        </TableCell>
        <TableCell className="px-3 py-2.5 align-middle">
          <CamporeePhaseChip phase={row.phase} />
        </TableCell>
        <TableCell className="px-3 py-2.5 align-middle text-sm tabular-nums">
          {row.enrolledClubs ? (
            <>
              {t("sectionsCount", { count: row.enrolledClubs })}
              {row.enrolledPeople ? (
                <small className="block text-xs text-muted-foreground">
                  {t("peopleCount", { count: row.enrolledPeople })}
                </small>
              ) : null}
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
        <TableCell className="px-3 py-2.5 text-right align-middle">
          {row.writes && row.pending ? (
            <span
              title={t("pendingTitle")}
              className="inline-flex min-w-6 justify-center rounded-full bg-warning/15 px-1.5 text-xs font-medium tabular-nums text-warning-foreground"
            >
              {row.pending}
            </span>
          ) : null}
        </TableCell>
        <TableCell className="px-3 py-2.5 align-middle">
          <span className="flex items-center justify-end gap-1">
            <RowActions label={row.name} actions={actionsFor(row)} />
            <Link prefetch={false} href={base} tabIndex={-1} aria-hidden="true" className="text-muted-foreground">
              <ChevronRight className="size-4" />
            </Link>
          </span>
        </TableCell>
      </TableRow>
    );
  }

  const hasRows = rows.length > 0;
  const noMatches = !failure && hasRows && visible.length === 0;

  return (
    <div className="space-y-4">
      {create && <div className="flex justify-end">{create}</div>}

      {partialFailure && (
        <p role="status" className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-foreground">
          {partialFailure === "union" ? t("partialUnion") : t("partialLocal")}
        </p>
      )}

      {!failure && hasRows && (
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label={t("filterLabel")} className="flex flex-wrap gap-1.5">
            {PHASE_FILTERS.map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={phase === value ? "secondary" : "outline"}
                aria-pressed={phase === value}
                onClick={() => setPhase(value)}
              >
                {phaseLabels[value]}
                <span className="tabular-nums text-muted-foreground">{counts[value]}</span>
              </Button>
            ))}
          </div>
          <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
          <div>
            <Label htmlFor={scopeId} className="sr-only">
              {t("scopeLabel")}
            </Label>
            <Select value={scope} onValueChange={(v) => setScope(v as CamporeeScopeFilter)}>
              <SelectTrigger id={scopeId} className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SCOPE_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {scopeLabels[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="relative ml-auto w-full sm:w-72">
            <Label htmlFor={searchId} className="sr-only">
              {t("searchLabel")}
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id={searchId}
              type="search"
              className="pl-8"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
            />
          </div>
        </div>
      )}

      {(failure || visible.length > 0) && (
        <DataTableShell className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                {(
                  [
                    ["colCamporee", ""],
                    ["colOrganizer", ""],
                    ["colDates", ""],
                    ["colSections", ""],
                    ["colPhase", ""],
                    ["colEnrolled", ""],
                    ["colPending", "text-right"],
                  ] as const
                ).map(([key, cls]) => (
                  <TableHead key={key} className={cn("h-9 px-3 text-xs font-medium text-muted-foreground", cls)}>
                    {t(key)}
                  </TableHead>
                ))}
                <RowActionsHead className="h-9 px-3" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {failure ? (
                <ErrorStateTableRow
                  colSpan={COL_SPAN}
                  kind={failure.kind}
                  detail={failure.detail}
                  title={t("errorTitle")}
                  retry
                />
              ) : groups ? (
                groups.map((group) => (
                  <GroupRows key={group.key} label={groupLabels[group.key]} count={group.rows.length}>
                    {group.rows.map(renderRow)}
                  </GroupRows>
                ))
              ) : (
                visible.map(renderRow)
              )}
            </TableBody>
          </Table>
        </DataTableShell>
      )}

      {/* < md: two-line rows instead of a sideways-scrolling table */}
      {(failure || visible.length > 0) && (
        <ul className="divide-y rounded-xl bg-card shadow-card md:hidden">
          {failure ? (
            <li>
              <ErrorState kind={failure.kind} detail={failure.detail} title={t("errorTitle")} retry />
            </li>
          ) : (
            visible.map((row) => {
              const { range, year } = formatCalendarDateRange(row.start_date, row.end_date, locale);
              return (
                <li key={`${row.kind}-${row.id}`} className="flex items-start gap-2 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        prefetch={false}
                        href={camporeeBasePath(row.kind, row.id)}
                        className="truncate font-medium hover:underline"
                      >
                        {row.name}
                      </Link>
                      <CamporeePhaseChip phase={row.phase} />
                    </div>
                    <p className="flex flex-wrap gap-x-3 text-[13px] text-muted-foreground tabular-nums">
                      <span>
                        {range} {year}
                      </span>
                      {row.owner && <span>{row.owner}</span>}
                    </p>
                  </div>
                  <RowActions label={row.name} actions={actionsFor(row)} />
                </li>
              );
            })
          )}
        </ul>
      )}

      {!failure && !hasRows && (
        <EmptyState icon={Tent} title={t("emptyTitle")} description={t("emptyDescription")}>
          {creatableKinds.length === 1 && create}
        </EmptyState>
      )}

      {noMatches && (
        <EmptyState
          variant="no-results"
          icon={Search}
          title={t("noResultsTitle")}
          description={t("noResultsDescription")}
        >
          <Button variant="outline" size="sm" onClick={clearFilters}>
            {t("clearFilters")}
          </Button>
        </EmptyState>
      )}

      <CamporeeDeleteConfirm
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        kind={deleting?.kind ?? "local"}
        camporee={deleting ? { id: deleting.id, name: deleting.name } : null}
      />
    </div>
  );
}

function GroupRows({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <TableRow className="bg-muted/40 hover:bg-muted/40">
        <TableCell colSpan={COL_SPAN} className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">
          {label} <span className="font-normal tabular-nums">{count}</span>
        </TableCell>
      </TableRow>
      {children}
    </>
  );
}
