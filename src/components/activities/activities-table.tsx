"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ActivityRowMenu,
  AttendanceCell,
  DateCell,
  SectionCell,
  TypeLine,
  useBoardEnv,
  useScreenT,
  rowTone,
} from "@/components/activities/activity-row-parts";
import { activityStatus, type ListSort, type ListSortKey } from "@/lib/activities/board";
import { monthName } from "@/lib/activities/format";
import { activityDetailPath } from "@/lib/activities/helpers";
import { monthKey } from "@/lib/activities/period";
import type { Activity } from "@/lib/api/activities";
import { cn } from "@/lib/utils";

/* Below md a row is two lines (date + menu, then name, then attendance), not a squeezed table. */
const MOBILE_TABLE = "max-md:[&_thead]:hidden max-md:block max-md:[&_tbody]:block";
const MOBILE_ROW =
  "max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-3 max-md:gap-y-1.5 max-md:px-3 max-md:py-2.5 max-md:[grid-template-areas:'d_m'_'n_n'_'s_s'_'a_a']";
const MOBILE_CELL = "max-md:block max-md:p-0 max-md:whitespace-normal";

function NameCell({ activity, withJoint }: { activity: Activity; withJoint: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <Link
        href={activityDetailPath(activity.activity_id)}
        onClick={(event) => event.stopPropagation()}
        className="truncate font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {activity.name}
      </Link>
      <TypeLine activity={activity} withJoint={withJoint} />
    </div>
  );
}

function ActivityRow({
  activity,
  sectionId,
  withSection,
}: {
  activity: Activity;
  /** The block's section (its figure), or null in «Lista» (one figure per section). */
  sectionId: number | null;
  withSection: boolean;
}) {
  const { today } = useBoardEnv();
  const router = useRouter();
  const status = activityStatus(activity, today);
  // The whole row opens the detail, as the members table does; the name stays the
  // real link for keyboard and screen readers, so the row itself takes no focus.
  const openDetail = (event: MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, [role='menuitem'], [role='dialog']")) return;
    if (window.getSelection()?.toString()) return;
    router.push(activityDetailPath(activity.activity_id));
  };
  return (
    <TableRow
      data-status={status}
      className={cn("cursor-pointer", rowTone(activity, today), MOBILE_ROW)}
      onClick={openDetail}
    >
      <TableCell className={cn("w-32 align-top max-md:[grid-area:d]", MOBILE_CELL)}>
        <DateCell activity={activity} />
      </TableCell>
      <TableCell className={cn("max-w-0 align-top whitespace-normal max-md:max-w-none max-md:[grid-area:n]", MOBILE_CELL)}>
        <NameCell activity={activity} withJoint={!withSection} />
      </TableCell>
      {withSection ? (
        <TableCell className={cn("w-44 align-middle max-lg:w-16 max-md:[grid-area:s] md:max-lg:[&_.truncate]:hidden", MOBILE_CELL)}>
          <SectionCell activity={activity} />
        </TableCell>
      ) : null}
      <TableCell className={cn("w-72 align-middle whitespace-normal max-md:[grid-area:a] max-md:w-auto", MOBILE_CELL)}>
        <AttendanceCell activity={activity} sectionId={sectionId} />
      </TableCell>
      <TableCell
        className={cn(
          "w-12 align-middle max-md:[grid-area:m]",
          // The pinned «⋯» cell paints the card over the row; a missing row keeps its tint there too.
          status === "missing" && "md:![background:color-mix(in_oklch,var(--muted)_40%,var(--card))]",
          MOBILE_CELL,
        )}
      >
        <ActivityRowMenu activity={activity} />
      </TableCell>
    </TableRow>
  );
}

/** The rows of a section block («Por sección»). */
export function BlockTable({ rows, sectionId, caption }: { rows: Activity[]; sectionId: number; caption: string }) {
  const t = useScreenT();
  return (
    <Table className={MOBILE_TABLE}>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col">{t("colDate")}</TableHead>
          <TableHead scope="col">{t("colActivity")}</TableHead>
          <TableHead scope="col">{t("colAttendance")}</TableHead>
          <TableHead scope="col">
            <span className="sr-only">{t("viewDetail")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="max-md:[&>tr+tr]:border-t">
        {rows.map((activity) => (
          <ActivityRow key={activity.activity_id} activity={activity} sectionId={sectionId} withSection={false} />
        ))}
      </TableBody>
    </Table>
  );
}

function SortHead({
  sortKey,
  label,
  sort,
  onSort,
  className,
}: {
  sortKey: ListSortKey;
  label: string;
  sort: ListSort;
  onSort: (key: ListSortKey) => void;
  className?: string;
}) {
  const t = useScreenT();
  const on = sort ? sort.key === sortKey : sortKey === "fecha";
  const dir = sort ? sort.dir : 1;
  const Icon = on ? (dir === 1 ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <TableHead scope="col" aria-sort={on ? (dir === 1 ? "ascending" : "descending") : "none"} className={className}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={t("sortChange", { column: label })}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded-sm px-1 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
          on ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
        <Icon className="size-3.5" aria-hidden />
      </button>
    </TableHead>
  );
}

/** «Lista»: one dense table across the club's sections, with month rows when unsorted. */
export function ListTable({
  rows,
  sort,
  onSort,
  monthRows,
  caption,
}: {
  rows: Activity[];
  sort: ListSort;
  onSort: (key: ListSortKey) => void;
  monthRows: boolean;
  caption: string;
}) {
  const t = useScreenT();
  const { locale } = useBoardEnv();
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = monthKey(row.activity_date ?? "");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  // First row of each month, for the month rows.
  const opensMonth = new Set<number>();
  rows.forEach((row, index) => {
    if (index === 0 || monthKey(row.activity_date ?? "") !== monthKey(rows[index - 1]?.activity_date ?? "")) {
      opensMonth.add(row.activity_id);
    }
  });
  return (
    <Table className={MOBILE_TABLE}>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <SortHead sortKey="fecha" label={t("colDate")} sort={sort} onSort={onSort} className="w-32" />
          <SortHead sortKey="nombre" label={t("colActivity")} sort={sort} onSort={onSort} />
          <TableHead scope="col" className="w-44 max-lg:w-16">
            {t("colSection")}
          </TableHead>
          <SortHead sortKey="asist" label={t("colAttendance")} sort={sort} onSort={onSort} className="w-72" />
          <TableHead scope="col">
            <span className="sr-only">{t("viewDetail")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="max-md:[&>tr+tr]:border-t">
        {rows.flatMap((activity) => {
          const out = [];
          const month = monthKey(activity.activity_date ?? "");
          if (monthRows && month && opensMonth.has(activity.activity_id)) {
            out.push(
              <TableRow key={`m-${month}`} className="bg-muted/40 hover:bg-muted/40 max-md:block">
                <th
                  colSpan={5}
                  scope="colgroup"
                  className="px-3 py-1.5 text-left text-xs font-semibold text-muted-foreground max-md:block"
                >
                  {monthName(month, locale)} {month.slice(0, 4)}{" "}
                  <span className="ml-1 font-normal tabular-nums">{counts.get(month)}</span>
                </th>
              </TableRow>,
            );
          }
          out.push(<ActivityRow key={activity.activity_id} activity={activity} sectionId={null} withSection />);
          return out;
        })}
      </TableBody>
    </Table>
  );
}
