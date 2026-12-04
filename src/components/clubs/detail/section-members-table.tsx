"use client";

import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserAvatar } from "@/components/users/user-avatar";
import { InvestitureStatus } from "@/components/clubs/detail/investiture-status";
import { useRoleLabel } from "@/lib/auth/role-labels";
import {
  DEFAULT_MEMBER_FILTERS,
  buildMemberRows,
  filterMemberRows,
  hasActiveMemberFilters,
  memberClassCounts,
  paginateRows,
  type ClubMemberFilters,
  type ClubMemberRow,
  type ClubMemberView,
} from "@/lib/clubs/detail-members";
import type { SectionMembersGroup } from "@/lib/clubs/types";
import { cn } from "@/lib/utils";

const PAGE_SIZES = [20, 50, 100];

interface SectionMembersTableProps {
  /** One group for a section workspace; every group for "Todo el club". */
  groups: SectionMembersGroup[];
  /** "Todo el club": a Sección column and section chips. */
  showSection?: boolean;
  /** users view_detail: rows link to the person's profile. */
  canViewProfiles?: boolean;
  /** "2026": year of the class column. */
  classYearLabel: string | null;
}

function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        pressed
          ? "border-transparent bg-primary-soft font-medium text-primary-soft-foreground"
          : "border-border bg-card text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

export function SectionMembersTable({
  groups,
  showSection = false,
  canViewProfiles = false,
  classYearLabel,
}: SectionMembersTableProps) {
  const t = useTranslations("people.clubDetail.members");
  const translateRole = useRoleLabel();
  const [filters, setFilters] = useState<ClubMemberFilters>(DEFAULT_MEMBER_FILTERS);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0] ?? 20);

  const rows = useMemo(() => buildMemberRows(groups), [groups]);
  // Class chips count within the chosen section and view, before the class itself.
  const classBase = useMemo(
    () => filterMemberRows(rows, { ...filters, className: "all", search: "" }),
    [rows, filters],
  );
  const classCounts = useMemo(() => memberClassCounts(classBase), [classBase]);
  const filtered = useMemo(() => filterMemberRows(rows, filters), [rows, filters]);
  const pageData = paginateRows(filtered, page, limit);
  const filtering = hasActiveMemberFilters(filters);
  const people = new Set(filtered.map((row) => row.userId)).size;
  const classHeading = classYearLabel ? t("classYear", { year: classYearLabel }) : t("classColumn");

  function update(patch: Partial<ClubMemberFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }

  function roleText(row: ClubMemberRow) {
    return row.roles.length === 0
      ? t("plainMember")
      : row.roles.map((role) => translateRole(role)).join(", ");
  }

  function profileActions(row: ClubMemberRow) {
    return canViewProfiles
      ? [{ label: t("viewProfile"), href: `/dashboard/users/${row.userId}` }]
      : [];
  }

  if (rows.length === 0) {
    return <EmptyState icon={Users} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t("search")}
            value={filters.search}
            onChange={(event) => update({ search: event.target.value })}
            placeholder={t("searchPlaceholder")}
            className="pl-8"
          />
        </div>
        <Segmented<ClubMemberView>
          label={t("viewLabel")}
          size="sm"
          options={[
            { value: "all", label: t("viewAll") },
            { value: "board", label: t("viewBoard") },
            { value: "members", label: t("viewMembers") },
          ]}
          value={filters.view}
          onChange={(view) => update({ view })}
        />
      </div>

      {showSection && groups.length > 1 ? (
        <div role="group" aria-label={t("section")} className="flex flex-wrap gap-2">
          <FilterChip pressed={filters.section === "all"} onClick={() => update({ section: "all" })}>
            {t("allSections")}
          </FilterChip>
          {groups.map((group) => (
            <FilterChip
              key={group.sectionId}
              pressed={filters.section === String(group.sectionId)}
              onClick={() => update({ section: String(group.sectionId) })}
            >
              {group.sectionName}
            </FilterChip>
          ))}
        </div>
      ) : null}

      {classCounts.length > 0 ? (
        <div role="group" aria-label={classHeading} className="flex flex-wrap gap-2">
          <FilterChip pressed={filters.className === "all"} onClick={() => update({ className: "all" })}>
            {t("allClasses")}
          </FilterChip>
          {classCounts.map(({ name, count }) => (
            <FilterChip
              key={name}
              pressed={filters.className === name}
              onClick={() => update({ className: name })}
            >
              {name}
              <span className="text-muted-foreground tabular-nums">{count}</span>
            </FilterChip>
          ))}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          variant="no-results"
          icon={Search}
          title={t("noResultsTitle")}
          description={t("noResultsDescription")}
        >
          {filtering ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilters(DEFAULT_MEMBER_FILTERS);
                setPage(1);
              }}
            >
              {t("clearFilters")}
            </Button>
          ) : null}
        </EmptyState>
      ) : (
        <>
          <DataTableShell className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("person")}</TableHead>
                  {showSection ? <TableHead>{t("section")}</TableHead> : null}
                  <TableHead>{t("role")}</TableHead>
                  <TableHead>{classHeading}</TableHead>
                  <TableHead>{t("investiture")}</TableHead>
                  {canViewProfiles ? <RowActionsHead /> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageData.items.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar src={row.pictureUrl} name={row.name} size={28} />
                        <span className="truncate font-medium">{row.name}</span>
                      </div>
                    </TableCell>
                    {showSection ? <TableCell>{row.sectionName}</TableCell> : null}
                    <TableCell
                      className={row.roles.length === 0 ? "text-muted-foreground" : "font-medium"}
                    >
                      {roleText(row)}
                    </TableCell>
                    <TableCell>
                      {row.className ?? <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <InvestitureStatus status={row.investiture} />
                    </TableCell>
                    {canViewProfiles ? (
                      <TableCell>
                        <RowActions label={row.name} actions={profileActions(row)} />
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTableShell>

          <ul className="divide-y rounded-xl bg-card shadow-card md:hidden">
            {pageData.items.map((row) => (
              <li key={row.key} className="flex items-center gap-3 px-4 py-3">
                <UserAvatar src={row.pictureUrl} name={row.name} size={32} />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate font-medium">{row.name}</p>
                  <p className="flex flex-wrap gap-x-3 text-[13px] text-muted-foreground">
                    {showSection ? <span>{row.sectionName}</span> : null}
                    <span className={row.roles.length > 0 ? "text-foreground" : undefined}>
                      {roleText(row)}
                    </span>
                    {row.className ? <span>{row.className}</span> : null}
                  </p>
                  {row.investiture ? <InvestitureStatus status={row.investiture} /> : null}
                </div>
                {canViewProfiles ? <RowActions label={row.name} actions={profileActions(row)} /> : null}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm tabular-nums">
              {filtered.length === people
                ? t("peopleOnly", { people })
                : t("peopleCount", { rows: filtered.length, people })}
            </p>
            <DataTablePagination
              page={pageData.page}
              totalPages={pageData.totalPages}
              total={pageData.total}
              limit={limit}
              limitOptions={PAGE_SIZES}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setLimit(next);
                setPage(1);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
