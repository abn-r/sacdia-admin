"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { HomeCard } from "@/components/dashboard/home-card";
import { HomeWarningChip } from "@/components/dashboard/home-warning-chip";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ClubHomeState } from "@/lib/dashboard/operations-home";

/** Anchor shared with the field's foot link (kept literal: this is a client module). */
const ANCHOR = "home-territory";

export type HomeClubRow = {
  id: number;
  name: string;
  /** Club page, only when the actor can open it. */
  href: string | null;
  state: ClubHomeState;
  sent: number;
  expected: number;
};

/**
 * Clubs of a field (or the coordinator's): the month's report and whether the
 * club operates. Already sorted (owe reports, then not operating). Shows
 * `limit` rows with a toggle for the rest.
 */
export function HomeClubsTable({
  title,
  rows,
  monthLabel,
  limit,
}: {
  title: string;
  rows: readonly HomeClubRow[];
  monthLabel: string | null;
  limit: number;
}) {
  const t = useTranslations("dashboardHub.home.clubsTable");
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? rows : rows.slice(0, limit);
  const foot =
    rows.length > limit ? (
      <>
        <span className="tabular-nums">{t("shown", { shown: shown.length, total: rows.length })}</span>
        <Button type="button" variant="ghost" size="sm" className="min-h-10" onClick={() => setShowAll((value) => !value)} aria-expanded={showAll}>
          {showAll ? t("showLess") : t("showAll", { count: rows.length })}
        </Button>
      </>
    ) : undefined;

  const report = (row: HomeClubRow) =>
    !monthLabel || row.expected === 0 ? (
      <span className="text-muted-foreground/70">—</span>
    ) : row.state === "missingReport" ? (
      <>
        <span className="block font-semibold text-foreground">{t("missing", { count: row.expected - row.sent })}</span>
        <span className="block text-xs text-muted-foreground">
          {t("sentOf", { sent: row.sent, expected: row.expected })}
        </span>
      </>
    ) : (
      <span className="text-muted-foreground">{t("sent", { count: row.expected })}</span>
    );
  const operation = (row: HomeClubRow) =>
    row.state === "nonOperational" ? (
      <HomeWarningChip icon={AlertCircle} label={t("nonOperational")} />
    ) : (
      <span className="text-sm text-muted-foreground">{t("operational")}</span>
    );
  const reportHeader = monthLabel ? t("colReport", { month: monthLabel }) : t("colReportNoMonth");

  // Below `md` each club is one stacked row (the whole row links when the club
  // page opens to the actor); from `md` up a real table. Only one is displayed.
  return (
    <HomeCard id={ANCHOR} title={title} meta={t("meta")} foot={foot}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          <ul data-layout="stacked" className="-mx-1 divide-y divide-border md:hidden">
            {shown.map((row) => {
              const body = (
                <>
                  <span className="min-w-0 space-y-1">
                    <span className="block font-medium break-words text-foreground group-hover:underline">
                      {row.name}
                    </span>
                    <span className="block">{operation(row)}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    <span className="sr-only">{reportHeader}: </span>
                    {report(row)}
                  </span>
                </>
              );
              const rowClass = "flex min-h-11 items-start justify-between gap-3 rounded-md px-1 py-3";
              return (
                <li key={row.id}>
                  {row.href ? (
                    <Link
                      href={row.href}
                      className={`group ${rowClass} outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50`}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className={rowClass}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("colClub")}</TableHead>
                  <TableHead className="text-right">{reportHeader}</TableHead>
                  <TableHead>{t("colOperation")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="min-w-36 whitespace-normal">
                      {row.href ? (
                        <Link
                          href={row.href}
                          className="inline-flex min-h-10 items-center rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          {row.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-foreground">{row.name}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{report(row)}</TableCell>
                    <TableCell>{operation(row)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </HomeCard>
  );
}
