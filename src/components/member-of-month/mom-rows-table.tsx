"use client";

import { useTranslations } from "next-intl";
import { Clock } from "lucide-react";

import { StateChip } from "@/components/reports/board/chips";
import { SectionCell, type RowTarget } from "@/components/reports/board/section-tables";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MomSectionRow, MomWinner } from "@/lib/api/member-of-month";
import { momKindChip, notifyChip, type ListEntry } from "@/lib/reports/delivery-model";
import { cn } from "@/lib/utils";

const MAX_NAMES = 3;

/** Winners' names, at most three and «y N más». */
export function WinnerNames({ winners }: { winners: readonly MomWinner[] }) {
  const t = useTranslations("memberOfMonthBoard.table");
  const shown = winners.slice(0, MAX_NAMES).map((winner) => winner.name);
  const rest = winners.length - shown.length;
  return (
    <span className="text-foreground">
      {shown.join(", ")}
      {rest > 0 ? ` ${t("andMore", { count: rest })}` : null}
    </span>
  );
}

export function MomRowsTable({
  entries,
  caption,
  target,
  onHistory,
}: {
  entries: readonly ListEntry<MomSectionRow>[];
  caption: string;
  /** «Por atender» opens the walk sheet; elsewhere a row opens its history. */
  target: RowTarget | null;
  onHistory: (sectionId: number) => void;
}) {
  const t = useTranslations("memberOfMonthBoard.table");
  const rowTarget: RowTarget = target ?? { kind: "sheet", onOpen: onHistory };
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t("section")}</TableHead>
          <TableHead>{t("member")}</TableHead>
          <TableHead className="text-right max-md:hidden">{t("points")}</TableHead>
          <TableHead className="max-md:hidden">{t("result")}</TableHead>
          <TableHead className="max-lg:hidden">{t("notice")}</TableHead>
          <TableHead className="max-sm:hidden">
            <span className="sr-only">{t("history")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => {
          if (entry.type === "group") {
            return (
              <TableRow key={entry.key} className="bg-muted/50 hover:bg-muted/50">
                <TableCell colSpan={6} className="py-2">
                  <span className="font-semibold text-foreground text-sm">{entry.clubName}</span>
                  <span className="ml-2 text-muted-foreground text-xs">{t("groupSections", { count: entry.count })}</span>
                </TableCell>
              </TableRow>
            );
          }
          const row = entry.row;
          const active = rowTarget.kind === "sheet" && rowTarget.activeId === row.club_section_id;
          const kindChip = momKindChip(row.kind);
          const notice = row.kind === "none" ? null : notifyChip(row.notified);
          const open = () =>
            rowTarget.kind === "sheet" ? rowTarget.onOpen(row.club_section_id) : onHistory(row.club_section_id);
          return (
            <TableRow
              key={entry.key}
              className={cn("cursor-pointer", active && "bg-primary-soft hover:bg-primary-soft")}
              data-state={active ? "selected" : undefined}
              onClick={open}
            >
              <TableCell className="max-w-72">
                <SectionCell row={row} identity={entry.identity} target={rowTarget} />
              </TableCell>
              <TableCell>
                {row.kind === "none" ? (
                  <span className="text-muted-foreground">{t("nobody")}</span>
                ) : row.winners.length ? (
                  <WinnerNames winners={row.winners} />
                ) : (
                  <span className="text-muted-foreground/70">—</span>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums max-md:hidden">
                {row.winners.length && row.points !== null ? row.points : <span className="text-muted-foreground/70">0</span>}
              </TableCell>
              <TableCell className="max-md:hidden">
                {row.kind === "winner" ? (
                  <span className="text-muted-foreground">{t("oneWinner")}</span>
                ) : kindChip ? (
                  <StateChip chip={kindChip} />
                ) : null}
              </TableCell>
              <TableCell className="max-lg:hidden">
                {notice ? <StateChip chip={notice} /> : <span className="text-muted-foreground/70">—</span>}
              </TableCell>
              <TableCell className="max-sm:hidden" onClick={(event) => event.stopPropagation()}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => (target ? open() : onHistory(row.club_section_id))}
                  aria-label={t("historyOf", { name: [row.club?.name, row.club_type?.name].filter(Boolean).join(" · ") })}
                >
                  <Clock aria-hidden />
                  {t("history")}
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
