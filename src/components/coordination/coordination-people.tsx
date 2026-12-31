"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, SearchX } from "lucide-react";

import { useCoordinationField } from "@/components/coordination/coordination-context";
import { useAssignmentActions } from "@/components/coordination/coordination-zone-groups";
import {
  AssignmentStatusChip,
  MobileLabel,
  PersonCell,
  RoleHelp,
  RT,
  useCoordinationDates,
} from "@/components/coordination/coordination-ui";
import { EmptyState } from "@/components/shared/empty-state";
import { RowActions, RowActionsHead, type RowAction } from "@/components/shared/row-actions";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CoordinatorAssignmentType } from "@/lib/api/coordination";
import {
  assignmentLabel,
  coordinators,
  endedAssignments,
  generalSuggestion,
  personName,
} from "@/lib/coordination/coverage";
import { useRoleLabel } from "@/lib/auth/role-labels";
import { cn } from "@/lib/utils";

const HEAD = "h-auto min-h-9 px-3 py-1.5 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4";
const CELL = "px-3 py-2.5 align-middle text-sm first:pl-4 last:pr-4";

type Segment = "current" | "previous";
type KindFilter = "all" | CoordinatorAssignmentType;

function fold(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** «Con rol y sin asignación», with the «Asignar todo el campo a…» suggestion. */
function Unassigned() {
  const t = useTranslations("coordination.people");
  const { coverage, manage, actions } = useCoordinationField();
  const roleLabel = useRoleLabel();
  const loose = coverage.unassigned;
  const suggestion = generalSuggestion(coverage);
  if (loose.length === 0) return null;

  return (
    <section
      aria-labelledby="coordination-loose-title"
      className="overflow-hidden rounded-xl bg-card shadow-card"
      data-testid="coordination-unassigned"
    >
      <div className="flex items-baseline justify-between gap-3 border-b px-4 py-3">
        <h2 id="coordination-loose-title" className="font-semibold text-base text-foreground tracking-tight">
          {t("looseTitle")}
        </h2>
        <span className="text-muted-foreground text-xs tabular-nums">{t("looseCount", { count: loose.length })}</span>
      </div>
      <ul>
        {loose.map((person) => {
          const other =
            person.local_field_id !== null && person.local_field_id !== coverage.local_field.local_field_id
              ? person.local_field_name
              : null;
          const sub = [person.email, roleLabel(person.role_name), other].filter(Boolean).join(" · ");
          return (
            <li key={person.user_id} className="flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
              <span className="min-w-0 flex-1">
                <PersonCell person={person} sub={sub} />
              </span>
              {manage ? (
                <Button type="button" variant="outline" size="sm" onClick={() => actions.assign({ person })}>
                  {t("assignLoose")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {suggestion && manage ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-muted-foreground text-sm">
          <span>{t("looseFoot", { name: coverage.local_field.name })}</span>
          <button
            type="button"
            onClick={actions.suggestGeneral}
            className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {t("suggest")}
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function CoordinationPeople() {
  const t = useTranslations("coordination");
  const { coverage, manage, canOpenUsers, actions } = useCoordinationField();
  const { long } = useCoordinationDates();
  const menu = useAssignmentActions();
  const [segment, setSegment] = useState<Segment>("current");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");

  const general = t("scope.general");
  const rows = coordinators(coverage).filter((row) => row.holding.length > 0);
  const ended = endedAssignments(coverage);
  const q = fold(query.trim());
  const matches = (person: { name: string | null; paternal_last_name: string | null; maternal_last_name?: string | null; email?: string | null; user_id: string }) =>
    !q || fold(`${personName(person)} ${person.email ?? ""}`).includes(q);

  const currentRows = rows.filter(
    (row) => matches(row.user) && (kind === "all" || row.holding.some((a) => a.assignment_type === kind)),
  );
  const previousRows = ended.filter((a) => matches(a.user) && (kind === "all" || a.assignment_type === kind));

  const personMenu = (row: (typeof rows)[number]): RowAction[] => {
    if (!manage) return [];
    return [
      { label: t("assignmentActions.addScope"), onSelect: () => actions.assign({ person: row.user }) },
      ...row.holding.flatMap((assignment) =>
        menu(assignment).map((item) => ({
          ...item,
          label: t("assignmentActions.scoped", {
            action: item.label.replace("…", ""),
            scope: assignmentLabel(coverage, assignment, general),
          }),
        })),
      ),
    ];
  };

  const empty = (title: string, text: string) => (
    <EmptyState icon={query ? SearchX : Search} title={title} description={text} variant="no-results" />
  );

  return (
    <div className="space-y-4">
      {segment === "current" ? <Unassigned /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Segment>
          label={t("people.segLabel")}
          className="max-sm:flex max-sm:w-full max-sm:[&>button]:min-h-10 max-sm:[&>button]:flex-1"
          value={segment}
          onChange={setSegment}
          options={[
            { value: "current", label: `${t("people.current")} ${rows.length}` },
            { value: "previous", label: `${t("people.previous")} ${ended.length}` },
          ]}
        />
        <div className="relative w-full sm:w-64">
          <Search className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("people.searchPlaceholder")}
            aria-label={t("people.search")}
            className="pl-8"
            autoComplete="off"
          />
        </div>
        <Select value={kind} onValueChange={(value) => setKind(value as KindFilter)}>
          <SelectTrigger className="w-full sm:w-52" aria-label={t("people.kind")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("people.allKinds")}</SelectItem>
            <SelectItem value="GENERAL">{t("scope.general")}</SelectItem>
            <SelectItem value="ZONE">{t("scope.zone")}</SelectItem>
            <SelectItem value="SECTION">{t("scope.section")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {segment === "current" ? (
        currentRows.length > 0 ? (
          <section aria-label={t("people.currentCaption")} className="overflow-hidden rounded-xl bg-card shadow-card">
            <Table className={RT.table}>
              <caption className="sr-only">{t("people.currentCaption")}</caption>
              <TableHeader className={RT.header}>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={HEAD}>{t("people.colPerson")}</TableHead>
                  <TableHead className={HEAD}>{t("people.colCoordinates")}</TableHead>
                  <TableHead className={cn(HEAD, "text-right")}>{t("people.colSections")}</TableHead>
                  <TableHead className={cn(HEAD, "hidden md:table-cell")}>{t("people.colSince")}</TableHead>
                  <RowActionsHead className={HEAD} />
                </TableRow>
              </TableHeader>
              <TableBody className={RT.body}>
                {currentRows.map((row) => (
                  <TableRow key={row.user.user_id} className={RT.row} data-testid={`coordination-person-${row.user.user_id}`}>
                    <TableCell className={cn(CELL, RT.main)}>
                      <PersonCell person={row.user} onOpen={() => actions.openPerson(row.user.user_id)} />
                    </TableCell>
                    <TableCell className={cn(CELL, RT.sub, "whitespace-normal max-sm:basis-full max-sm:pt-1!")}>
                      <ul className="space-y-1">
                        {row.holding.map((assignment) => (
                          <li key={assignment.assignment_id} className="flex flex-wrap items-center gap-2">
                            <span>{assignmentLabel(coverage, assignment, general)}</span>
                            <AssignmentStatusChip assignment={assignment} today={coverage.today} />
                          </li>
                        ))}
                      </ul>
                    </TableCell>
                    <TableCell className={cn(CELL, RT.fig, "text-right tabular-nums")}>{row.sections}</TableCell>
                    <TableCell className={cn(CELL, RT.sub, "hidden tabular-nums md:table-cell")}>
                      <MobileLabel>{t("people.colSince")}</MobileLabel>
                      {long(row.since)}
                    </TableCell>
                    <TableCell className={cn(CELL, RT.end, "w-12")}>
                      <RowActions label={personName(row.user)} actions={personMenu(row)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        ) : rows.length === 0 ? (
          empty(t("people.noCurrentTitle"), t("people.noCurrentText"))
        ) : (
          empty(t("people.noMatchTitle"), t("people.noMatchText"))
        )
      ) : previousRows.length > 0 ? (
        <section aria-label={t("people.previousCaption")} className="overflow-hidden rounded-xl bg-card shadow-card">
          <Table className={RT.table}>
            <caption className="sr-only">{t("people.previousCaption")}</caption>
            <TableHeader className={RT.header}>
              <TableRow className="hover:bg-transparent">
                <TableHead className={HEAD}>{t("people.colPerson")}</TableHead>
                <TableHead className={HEAD}>{t("people.colScope")}</TableHead>
                <TableHead className={cn(HEAD, "hidden md:table-cell")}>{t("people.colSince")}</TableHead>
                <TableHead className={HEAD}>{t("people.colUntil")}</TableHead>
                <TableHead className={HEAD}>{t("people.colStatus")}</TableHead>
                <TableHead className={cn(HEAD, "hidden lg:table-cell")}>{t("people.colBy")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={RT.body}>
              {previousRows.map((assignment) => (
                <TableRow key={assignment.assignment_id} className={RT.row}>
                  <TableCell className={cn(CELL, RT.main)}>
                    <PersonCell person={assignment.user} onOpen={() => actions.openPerson(assignment.user.user_id)} />
                  </TableCell>
                  <TableCell className={cn(CELL, RT.sub, "whitespace-normal max-sm:basis-full max-sm:pt-1!")}>
                    {assignmentLabel(coverage, assignment, general)}
                  </TableCell>
                  <TableCell className={cn(CELL, RT.sub, "hidden tabular-nums md:table-cell")}>
                    <MobileLabel>{t("people.colSince")}</MobileLabel>
                    {long(assignment.start_date)}
                  </TableCell>
                  <TableCell className={cn(CELL, RT.sub, "tabular-nums")}>
                    <MobileLabel>{t("people.colUntil")}</MobileLabel>
                    {assignment.end_date ? long(assignment.end_date) : "—"}
                  </TableCell>
                  <TableCell className={cn(CELL, RT.end)}>
                    <AssignmentStatusChip assignment={assignment} today={coverage.today} />
                  </TableCell>
                  <TableCell className={cn(CELL, RT.hide, "hidden text-muted-foreground lg:table-cell")}>
                    {assignment.created_by ? personName(assignment.created_by) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : ended.length === 0 ? (
        empty(t("people.noPreviousTitle"), t("people.noPreviousText"))
      ) : (
        empty(t("people.noMatchTitle"), t("people.noMatchText"))
      )}

      <RoleHelp showLink={manage && canOpenUsers} />
    </div>
  );
}
