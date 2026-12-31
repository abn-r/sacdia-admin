"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { MiniBar, ShareFigure } from "@/components/reports/board/board-chrome";
import { ExceptionChips, StateChip } from "@/components/reports/board/chips";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ClubTypeRef } from "@/lib/api/reports-delivery";
import type { Breakdown } from "@/lib/reports/delivery-model";

export type ChildRow = {
  key: string;
  name: string;
  /** «3 clubes · 8 secciones», or why the row is empty. */
  sub?: string;
  /** Section logos of a club. */
  clubTypes?: readonly ClubTypeRef[];
  breakdown: Breakdown;
  /** Nothing of the period exists yet (periodic: no report generated). */
  noneGenerated?: boolean;
  href: string | null;
  barLabel: string;
};

/** The territory's children: share, bar and what to attend, each row goes one level down. */
export function ChildrenTable({
  rows,
  levelLabel,
  goodLabel,
  caption,
}: {
  rows: readonly ChildRow[];
  levelLabel: string;
  goodLabel: string;
  caption: string;
}) {
  const t = useTranslations("reportsBoard.table");
  const tChips = useTranslations("reportsBoard.chips");
  const router = useRouter();
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{levelLabel}</TableHead>
          <TableHead>{goodLabel}</TableHead>
          <TableHead className="max-md:hidden">{t("share")}</TableHead>
          <TableHead className="max-sm:hidden">{t("pending")}</TableHead>
          <TableHead className="w-8">
            <span className="sr-only">{t("drill")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const { breakdown } = row;
          const has = breakdown.total > 0 && row.href;
          return (
            <TableRow
              key={row.key}
              className={has ? "cursor-pointer" : "text-muted-foreground hover:bg-transparent"}
              onClick={has ? () => router.push(row.href!) : undefined}
            >
              <TableCell className="max-w-80">
                <span className="flex flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    {has ? (
                      <Link
                        href={row.href!}
                        className="rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {row.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{row.name}</span>
                    )}
                    {row.clubTypes?.length ? (
                      <span className="flex items-center gap-1">
                        {row.clubTypes.map((type) => (
                          <ClubTypeLogo key={type.club_type_id} name={type.name} slug={type.slug} height={16} />
                        ))}
                      </span>
                    ) : null}
                  </span>
                  {row.sub ? <span className="text-muted-foreground text-xs">{row.sub}</span> : null}
                </span>
              </TableCell>
              <TableCell>
                {breakdown.total === 0 || row.noneGenerated ? (
                  <span className="text-muted-foreground/70">—</span>
                ) : (
                  <ShareFigure good={breakdown.good} total={breakdown.total} />
                )}
              </TableCell>
              <TableCell className="max-md:hidden">
                {breakdown.total > 0 && !row.noneGenerated ? (
                  <MiniBar segments={breakdown.parts.map((part) => ({ ...part, label: part.key }))} ariaLabel={row.barLabel} />
                ) : null}
              </TableCell>
              <TableCell className="max-sm:hidden">
                {breakdown.total === 0 ? null : row.noneGenerated ? (
                  <StateChip chip={{ key: "notGenerated", tone: "neutral" }} label={tChips("noneGenerated")} />
                ) : (
                  <ExceptionChips exceptions={breakdown.exceptions} />
                )}
              </TableCell>
              <TableCell>{has ? <ChevronRight className="size-4 text-muted-foreground" aria-hidden /> : null}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
