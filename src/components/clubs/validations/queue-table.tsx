"use client";

import type { KeyboardEvent } from "react";
import { useTranslations } from "next-intl";

import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { cn } from "@/lib/utils";

import { rowPlace, rowTitle, type ClassesTab, type PendingRow, type QueueRow } from "./queue-model";
import {
  AgeCell,
  AgeInline,
  InstructorName,
  MemberCell,
  RowImage,
  SectionLogo,
  useShortDate,
} from "./review-bits";

type Props = {
  tab: ClassesTab;
  rows: QueueRow[];
  selectedKey: string | null;
  onOpen: (key: string) => void;
  /** Bulk selection (class requirements only). */
  picked?: ReadonlySet<string>;
  onTogglePick?: (key: string, checked: boolean) => void;
  onTogglePickAll?: (checked: boolean) => void;
  /** The actor sees several local fields: name the field under the club. */
  showField: boolean;
};

const HEAD = "h-9 px-3 text-xs font-medium text-muted-foreground";
const CELL = "px-3 py-2.5";

function onRowKey(event: KeyboardEvent, open: () => void) {
  if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
    event.preventDefault();
    open();
  }
}

function Heading({ title, sub }: { title: string; sub?: string | null }) {
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-medium">{title}</span>
      {sub ? <span className="text-[13px] text-muted-foreground">{sub}</span> : null}
    </span>
  );
}

function ResolvedChip({ decision }: { decision: "APPROVED" | "REJECTED" }) {
  const t = useTranslations("queues.classes.resolved");
  return decision === "APPROVED" ? (
    <StatusBadge intent="success" label={t("approved")} />
  ) : (
    <StatusBadge intent="destructive" label={t("rejected")} />
  );
}

/** What the row is about, under its title (category, class and module, kind of change). */
function useRowSub() {
  const t = useTranslations("queues.classes");
  return (row: QueueRow): string | null => {
    switch (row.kind) {
      case "honor":
        return row.item.honor_category?.name ?? null;
      case "class":
        return row.item.module_name ?? null;
      case "proposal": {
        const category = row.item.honor?.category?.name;
        return category ?? null;
      }
      case "resolved":
        return t(`kinds.${row.item.kind}`);
    }
  };
}

export function QueueTable({
  tab,
  rows,
  selectedKey,
  onOpen,
  picked,
  onTogglePick,
  onTogglePickAll,
  showField,
}: Props) {
  const t = useTranslations("queues.classes");
  const date = useShortDate();
  const rowSub = useRowSub();
  const bulk = tab === "classes" && picked && onTogglePick && onTogglePickAll;
  const allPicked = Boolean(bulk) && rows.length > 0 && rows.every((row) => picked?.has(row.key));
  const somePicked = Boolean(bulk) && rows.some((row) => picked?.has(row.key));

  function label(row: QueueRow): string {
    const place = rowPlace(row);
    if (row.kind === "resolved") {
      return t("rowLabelResolved", {
        what: row.item.what,
        member: place.memberName,
        decision: t(row.item.decision === "APPROVED" ? "resolved.approved" : "resolved.rejected"),
        by: row.item.decided_by_name ?? "—",
      });
    }
    return t("rowLabel", {
      what: rowTitle(row),
      member: place.memberName,
      club: place.club?.name ?? "—",
    });
  }

  const columns = {
    honors: [t("columns.honor"), t("columns.member"), t("columns.requirements"), t("columns.instructor"), t("columns.sent")],
    classes: [t("columns.class"), t("columns.requirement"), t("columns.member"), t("columns.files"), t("columns.sent")],
    instructors: [t("columns.honor"), t("columns.member"), t("columns.change"), t("columns.proposed")],
    resolved: [t("columns.what"), t("columns.member"), t("columns.decision"), t("columns.who")],
  }[tab];

  function cells(row: QueueRow) {
    const place = rowPlace(row);
    const member = (
      <TableCell className={CELL}>
        <MemberCell name={place.memberName} club={place.club} localField={place.localField} showField={showField} />
      </TableCell>
    );
    switch (row.kind) {
      case "honor": {
        const { item } = row;
        const external = item.completion_mode === "EXTERNAL";
        const missing = external ? 0 : Math.max(0, item.requirements_total - item.requirements_completed);
        return (
          <>
            <TableCell className={cn(CELL, "w-[34%]")}>
              <span className="flex items-center gap-2.5">
                <RowImage row={row} />
                <Heading title={rowTitle(row)} sub={rowSub(row)} />
              </span>
            </TableCell>
            {member}
            <TableCell className={CELL}>
              <span className="flex flex-col leading-tight">
                <span>
                  {external
                    ? t("outsideApp")
                    : t("requirementsDone", { done: item.requirements_completed, total: item.requirements_total })}
                </span>
                <span className={cn("text-[13px]", missing > 0 ? "text-warning" : "text-muted-foreground")}>
                  {missing > 0 ? t("requirementsMissing", { count: missing }) : t("fileCount", { count: item.file_count })}
                  {external ? ` · ${t("signedFormat")}` : ""}
                </span>
              </span>
            </TableCell>
            <TableCell className={CELL}>
              <InstructorName instructor={item.instructor} />
            </TableCell>
            <TableCell className={CELL}>
              <AgeCell row={row as PendingRow} />
            </TableCell>
          </>
        );
      }
      case "class": {
        const { item } = row;
        return (
          <>
            <TableCell className={CELL}>
              <span className="flex items-center gap-2.5">
                <RowImage row={row} />
                <Heading title={item.entity_name ?? "—"} sub={item.module_name} />
              </span>
            </TableCell>
            <TableCell className={cn(CELL, "w-[34%] whitespace-normal")}>
              <span className="line-clamp-2">{item.section_name}</span>
            </TableCell>
            {member}
            <TableCell className={cn(CELL, "text-right tabular-nums")}>{item.file_count}</TableCell>
            <TableCell className={CELL}>
              <AgeCell row={row as PendingRow} />
            </TableCell>
          </>
        );
      }
      case "proposal": {
        const { item } = row;
        return (
          <>
            <TableCell className={CELL}>
              <span className="flex items-center gap-2.5">
                <RowImage row={row} />
                <Heading title={rowTitle(row)} sub={rowSub(row)} />
              </span>
            </TableCell>
            {member}
            <TableCell className={cn(CELL, "w-[34%]")}>
              <span className="flex flex-col leading-tight">
                <InstructorName instructor={item.proposed_instructor} />
                <span className="text-[13px] text-muted-foreground">
                  {item.current_instructor
                    ? t("instead", { name: item.current_instructor.display_name ?? t("instructor.unnamed") })
                    : t("insteadNobody")}
                </span>
              </span>
            </TableCell>
            <TableCell className={CELL}>
              <AgeCell row={row as PendingRow} />
            </TableCell>
          </>
        );
      }
      case "resolved": {
        const { item } = row;
        return (
          <>
            <TableCell className={cn(CELL, "w-[34%]")}>
              <span className="flex items-center gap-2.5">
                <RowImage row={row} />
                <Heading title={rowTitle(row)} sub={rowSub(row)} />
              </span>
            </TableCell>
            {member}
            <TableCell className={CELL}>
              <ResolvedChip decision={item.decision} />
            </TableCell>
            <TableCell className={CELL}>
              <span className="flex flex-col leading-tight">
                <span>{item.decided_by_name ?? "—"}</span>
                <span className="text-[13px] text-muted-foreground">{date(item.decided_at)}</span>
              </span>
            </TableCell>
          </>
        );
      }
    }
  }

  function mobile(row: QueueRow) {
    const place = rowPlace(row);
    const who = [place.memberName, place.club?.name].filter(Boolean).join(" · ");
    if (row.kind === "resolved") {
      return {
        title: rowTitle(row),
        value: t(row.item.decision === "APPROVED" ? "resolved.approved" : "resolved.rejected"),
        sub: [place.memberName, row.item.decided_by_name].filter(Boolean).join(" · "),
        vsub: date(row.item.decided_at),
      };
    }
    if (row.kind === "honor") {
      return {
        title: rowTitle(row),
        value: <AgeInline row={row} />,
        sub: who,
        vsub:
          row.item.completion_mode === "EXTERNAL"
            ? t("outsideApp")
            : t("requirementsShort", { done: row.item.requirements_completed, total: row.item.requirements_total }),
      };
    }
    if (row.kind === "class") {
      return {
        title: [row.item.entity_name, row.item.module_name].filter(Boolean).join(" · "),
        value: <AgeInline row={row} />,
        sub: who,
        vsub: t("fileCount", { count: row.item.file_count }),
      };
    }
    return {
      title: rowTitle(row),
      value: <AgeInline row={row} />,
      sub: `${place.memberName} · ${t("proposes", { name: row.item.proposed_instructor.display_name ?? t("instructor.unnamed") })}`,
      vsub: "",
    };
  }

  return (
    <TooltipProvider>
      <DataTableShell>
        <div className="hidden sm:block">
          <Table aria-label={t(`tabs.${tab}`)}>
            <TableHeader>
              <TableRow>
                {bulk ? (
                  <TableHead className="h-9 w-10 pl-3">
                    <Checkbox
                      aria-label={t("bulk.selectAll")}
                      checked={allPicked ? true : somePicked ? "indeterminate" : false}
                      onCheckedChange={(value) => onTogglePickAll?.(value === true)}
                    />
                  </TableHead>
                ) : null}
                <TableHead className={cn(HEAD, "w-12")}>
                  <span className="sr-only">{t("columns.section")}</span>
                </TableHead>
                {columns.map((name, index) => (
                  <TableHead
                    key={name}
                    className={cn(HEAD, tab === "classes" && index === 3 && "text-right")}
                  >
                    {name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const open = () => onOpen(row.key);
                return (
                  <TableRow
                    key={row.key}
                    tabIndex={0}
                    aria-label={label(row)}
                    data-state={selectedKey === row.key ? "selected" : undefined}
                    data-testid={`queue-row-${row.key}`}
                    className="cursor-pointer outline-none focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                    onClick={open}
                    onKeyDown={(event) => onRowKey(event, open)}
                  >
                    {bulk ? (
                      <TableCell className="w-10 pl-3" onClick={(event) => event.stopPropagation()}>
                        <Checkbox
                          aria-label={t("bulk.selectRow", { member: rowPlace(row).memberName })}
                          checked={picked?.has(row.key) ?? false}
                          onCheckedChange={(value) => onTogglePick?.(row.key, value === true)}
                        />
                      </TableCell>
                    ) : null}
                    <TableCell className="w-12 px-3 py-2.5">
                      <SectionLogo clubType={rowPlace(row).clubType} />
                    </TableCell>
                    {cells(row)}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        <ul className="divide-y sm:hidden" aria-label={t(`tabs.${tab}`)}>
          {rows.map((row) => {
            const m = mobile(row);
            return (
              <li key={row.key} className="flex items-start">
                {bulk ? (
                  <div className="py-3 pl-4">
                    <Checkbox
                      aria-label={t("bulk.selectRow", { member: rowPlace(row).memberName })}
                      checked={picked?.has(row.key) ?? false}
                      onCheckedChange={(value) => onTogglePick?.(row.key, value === true)}
                    />
                  </div>
                ) : null}
                <button
                  type="button"
                  aria-label={label(row)}
                  data-testid={`queue-item-${row.key}`}
                  className="grid min-w-0 flex-1 grid-cols-[1fr_auto] gap-x-3 px-4 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                  onClick={() => onOpen(row.key)}
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <RowImage row={row} size={24} />
                    <span className="truncate">{m.title}</span>
                  </span>
                  <span className="text-right text-[13px]">{m.value}</span>
                  <span className="truncate text-[13px] text-muted-foreground">{m.sub}</span>
                  <span className="text-right text-[13px] text-muted-foreground tabular-nums">{m.vsub}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </DataTableShell>
    </TooltipProvider>
  );
}

/** Rows of loading placeholder with the shape of the table. */
export function QueueTableSkeleton({ rows = 7 }: { rows?: number }) {
  const t = useTranslations("queues.classes");
  return (
    <DataTableShell aria-busy="true" aria-label={t("loading")} role="status">
      <ul className="divide-y">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} className="flex items-center gap-4 px-4 py-3">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="hidden h-4 w-1/5 sm:block" />
            <Skeleton className="ml-auto h-4 w-16" />
          </li>
        ))}
      </ul>
    </DataTableShell>
  );
}
