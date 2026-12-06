"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Search, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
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
import { ChipCount, FilterChip } from "@/components/clubs/detail/filter-chip";
import { InvestitureStatus } from "@/components/clubs/detail/investiture-status";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { useRoleLabel } from "@/lib/auth/role-labels";
import {
  DEFAULT_MEMBER_FILTERS,
  buildMemberRows,
  filterMemberRows,
  hasActiveMemberFilters,
  memberClassCounts,
  paginateRows,
  sectionLogoSrc,
  uniqueMemberCount,
  type ClubMemberFilters,
  type ClubMemberRow,
  type ClubMemberView,
} from "@/lib/clubs/detail-members";
import type { SectionMembersGroup } from "@/lib/clubs/types";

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

export function SectionMembersTable({
  groups,
  showSection = false,
  canViewProfiles = false,
  classYearLabel,
}: SectionMembersTableProps) {
  const t = useTranslations("people.clubDetail.members");
  const translateRole = useRoleLabel();
  const router = useRouter();
  const [filters, setFilters] = useState<ClubMemberFilters>(DEFAULT_MEMBER_FILTERS);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0] ?? 20);

  const rows = useMemo(() => buildMemberRows(groups), [groups]);
  const bySection = showSection && groups.length > 1;
  // Class chips count within the chosen view, before the class itself.
  const classBase = useMemo(
    () => filterMemberRows(rows, { ...filters, className: "all", search: "" }),
    [rows, filters],
  );
  const classCounts = useMemo(() => memberClassCounts(classBase), [classBase]);
  const filtered = useMemo(() => filterMemberRows(rows, filters), [rows, filters]);
  const pageData = paginateRows(filtered, page, limit);
  const filtering = hasActiveMemberFilters(filters);
  const people = new Set(filtered.map((row) => row.userId)).size;
  const sectionsShown = new Set(filtered.map((row) => row.sectionId)).size;
  const classHeading = classYearLabel ? t("classYear", { year: classYearLabel }) : t("classColumn");

  function update(patch: Partial<ClubMemberFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }

  function profileHref(row: ClubMemberRow) {
    return `/dashboard/users/${row.userId}`;
  }

  if (rows.length === 0) {
    return <EmptyState icon={Users} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  const roleCell = (row: ClubMemberRow) =>
    row.roles.length === 0 ? (
      <span className="text-muted-foreground">{t("plainMember")}</span>
    ) : (
      <span className="font-medium">{row.roles.map((role) => translateRole(role)).join(", ")}</span>
    );

  const classCell = (row: ClubMemberRow) =>
    row.className ? (
      <span className="inline-flex items-center gap-1.5">
        <LogoMark src={row.classLogoSrc} size={18} />
        {row.className}
      </span>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  const personName = (row: ClubMemberRow) =>
    canViewProfiles ? (
      <Link
        prefetch={false}
        href={profileHref(row)}
        aria-label={t("openProfile", { name: row.name })}
        className="truncate font-medium hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(event) => event.stopPropagation()}
      >
        {row.name}
      </Link>
    ) : (
      <span className="truncate font-medium">{row.name}</span>
    );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-56">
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

      {bySection ? (
        <div role="group" aria-label={t("filterBySection")} className="flex flex-wrap gap-1.5">
          <FilterChip pressed={filters.section === "all"} onClick={() => update({ section: "all" })}>
            {t("allShort")}
            <ChipCount value={new Set(rows.map((row) => row.userId)).size} />
          </FilterChip>
          {groups.map((group) => (
            <FilterChip
              key={group.sectionId}
              pressed={filters.section === String(group.sectionId)}
              onClick={() => update({ section: String(group.sectionId) })}
            >
              <LogoMark src={sectionLogoSrc(group)} size={16} />
              {group.sectionName}
              <ChipCount value={uniqueMemberCount(group.members)} />
            </FilterChip>
          ))}
        </div>
      ) : classCounts.length > 0 ? (
        <div role="group" aria-label={t("filterByClass")} className="flex flex-wrap gap-1.5">
          <FilterChip pressed={filters.className === "all"} onClick={() => update({ className: "all" })}>
            {t("allClasses")}
            <ChipCount value={classBase.length} />
          </FilterChip>
          {classCounts.map(({ name, count, logoSrc }) => (
            <FilterChip
              key={name}
              pressed={filters.className === name}
              onClick={() => update({ className: name })}
            >
              <LogoMark src={logoSrc} size={16} />
              {name}
              <ChipCount value={count} />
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
                  <TableHead>{classHeading}</TableHead>
                  <TableHead className="hidden lg:table-cell">{t("investiture")}</TableHead>
                  <TableHead>{t("role")}</TableHead>
                  {canViewProfiles ? (
                    <TableHead className="w-10">
                      <span className="sr-only">{t("viewProfile")}</span>
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageData.items.map((row) => (
                  <TableRow
                    key={row.key}
                    className={canViewProfiles ? "cursor-pointer" : undefined}
                    onClick={canViewProfiles ? () => router.push(profileHref(row)) : undefined}
                  >
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar src={row.pictureUrl} name={row.name} size={28} />
                        <span className="flex min-w-0 flex-col">
                          {personName(row)}
                          {row.age != null ? (
                            <span className="text-muted-foreground text-xs">{t("age", { age: row.age })}</span>
                          ) : null}
                        </span>
                      </div>
                    </TableCell>
                    {showSection ? (
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5">
                          <LogoMark src={row.sectionLogoSrc} size={18} />
                          {row.sectionName}
                        </span>
                      </TableCell>
                    ) : null}
                    <TableCell>{classCell(row)}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {row.className ? (
                        <InvestitureStatus status={row.investiture} />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{roleCell(row)}</TableCell>
                    {canViewProfiles ? (
                      <TableCell className="text-right">
                        <ChevronRight aria-hidden="true" className="ml-auto size-4 text-muted-foreground" />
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
                  <p className="flex min-w-0 flex-col">
                    {personName(row)}
                    {row.age != null ? (
                      <span className="text-muted-foreground text-xs">{t("age", { age: row.age })}</span>
                    ) : null}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                    {showSection ? (
                      <span className="inline-flex items-center gap-1.5">
                        <LogoMark src={row.sectionLogoSrc} size={16} />
                        {row.sectionName}
                      </span>
                    ) : null}
                    {row.className ? (
                      <span className="inline-flex items-center gap-1.5">
                        <LogoMark src={row.classLogoSrc} size={16} />
                        {row.className}
                      </span>
                    ) : null}
                    {roleCell(row)}
                  </p>
                  {row.investiture ? <InvestitureStatus status={row.investiture} /> : null}
                </div>
                {canViewProfiles ? (
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                ) : null}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm tabular-nums">
              {showSection
                ? t("peopleInSections", { people, sections: sectionsShown })
                : filtered.length === people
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
