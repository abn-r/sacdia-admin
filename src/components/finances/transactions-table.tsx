"use client";

import Image from "next/image";
import { History, Image as ImageIcon, Lock, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isFinanceIncome, type Finance } from "@/lib/api/finances";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { useFinanceDates } from "@/lib/finances/dates";
import { useFinanceMoney } from "@/lib/finances/money";
import { cn } from "@/lib/utils";

const HEAD = "h-9 px-3 text-xs font-medium text-muted-foreground";

export function TransactionsTableSkeleton() {
  return (
    <div aria-busy="true">
      <ul className="divide-y">
        {Array.from({ length: 5 }).map((_, i) => (
          <li key={i} className="flex items-center gap-4 px-4 py-3">
            <Skeleton className="h-4 w-14" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-4 w-20" />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface TransactionsTableProps {
  items: Finance[];
  sectionLabels?: Record<number, string>;
  /** Show the section column (club with several sections, all of them in view). */
  showSection?: boolean;
  /**
   * Mark rows of closed months with a lock. Off when the whole view is one
   * closed month (the period line already says it): only the exception is marked.
   */
  markClosed?: boolean;
  /** «Tras el cierre»: every row says what happened to it; deleted ones say who and why. */
  afterClosing?: boolean;
  /** The sheet of the movement; a button in the row opens it (keyboard) and so does a click on the row. */
  onOpen: (finance: Finance, trigger: HTMLElement | null) => void;
  selectedId?: number | null;
}

export function TransactionsTable({
  items,
  sectionLabels,
  showSection = false,
  markClosed = true,
  afterClosing = false,
  onOpen,
  selectedId = null,
}: TransactionsTableProps) {
  const t = useTranslations("finances.ledger");
  const tf = useTranslations("finances.libro");
  const dates = useFinanceDates();
  const money = useFinanceMoney();

  const title = (finance: Finance) =>
    finance.description?.trim() || finance.finances_categories?.name || `#${finance.finance_id}`;
  const income = (finance: Finance) => isFinanceIncome(finance);
  const signed = (finance: Finance) =>
    money.signed(income(finance) ? Math.abs(finance.amount) : -Math.abs(finance.amount));
  const typeWord = (finance: Finance) => (income(finance) ? t("typeIncome") : t("typeExpense"));
  const subline = (finance: Finance) =>
    `${finance.finances_categories?.name ?? "—"} · ${typeWord(finance)}`;
  const sectionName = (finance: Finance) =>
    sectionLabels?.[finance.club_section_id] ?? finance.club_types?.name ?? "";
  const rowLabel = (finance: Finance) =>
    t("openRow", { title: title(finance), amount: signed(finance), date: dates.day(finance.finance_date) });

  const deletionLine = (finance: Finance) => {
    const d = finance.deletion;
    if (!d) return t("deletedNoDetail");
    return t("deletedBy", {
      name: d.deleted_by_name ?? t("unknownActor"),
      at: dates.timestamp(d.deleted_at),
      note: d.note ?? "",
    });
  };

  const changesChip = (finance: Finance) =>
    finance.deleted ? (
      <StatusBadge intent="destructive" icon={Trash2} size="xs" label={t("deleted")} />
    ) : afterClosing && (finance.post_closing_change_count ?? 0) > 0 ? (
      <StatusBadge
        intent="neutral"
        icon={History}
        size="xs"
        label={t("changesChip", { count: finance.post_closing_change_count ?? 0 })}
      />
    ) : null;

  const historyMark = (finance: Finance) =>
    !afterClosing && !finance.deleted && (finance.post_closing_change_count ?? 0) > 0 ? (
      <span className="inline-flex shrink-0 text-muted-foreground">
        <History className="size-3.5" aria-hidden />
        <span className="sr-only">{t("hasChanges")}</span>
      </span>
    ) : null;

  const closedMark = (finance: Finance) =>
    markClosed && finance.period_closed ? (
      <span className="inline-flex text-muted-foreground">
        <Lock className="size-3.5" aria-hidden />
        <span className="sr-only">{t("closedRow")}</span>
      </span>
    ) : null;

  const amount = (finance: Finance) =>
    finance.deleted ? (
      <>
        <del className="font-medium text-muted-foreground tabular-nums">{signed(finance)}</del>
        <span className="sr-only">{t("deletedNotCounted")}</span>
      </>
    ) : (
      <span
        className={cn(
          "font-medium tabular-nums",
          income(finance) ? "text-success" : "text-foreground",
        )}
      >
        {signed(finance)}
      </span>
    );

  const evidences = (finance: Finance) => {
    const count = finance.evidence_count ?? finance.evidences?.length ?? 0;
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground",
          count === 0 && "opacity-50",
        )}
      >
        <ImageIcon className="size-3.5" aria-hidden />
        {count}
        <span className="sr-only">{t("photos", { count })}</span>
      </span>
    );
  };

  const section = (finance: Finance) => {
    const name = sectionName(finance);
    const logo = resolveClubTypeLogoSrc({ name });
    return (
      <span className="inline-flex min-w-0 items-center gap-2">
        {logo ? (
          <Image
            src={logo}
            alt=""
            width={16}
            height={16}
            className="object-contain"
            style={{ height: 16, width: "auto" }}
          />
        ) : null}
        <span className="whitespace-nowrap">{name}</span>
      </span>
    );
  };

  const nameControl = (finance: Finance, className?: string) =>
    finance.deleted ? (
      <span className={cn("text-muted-foreground line-through", className)}>{title(finance)}</span>
    ) : (
      <button
        type="button"
        data-movement-row={finance.finance_id}
        aria-label={rowLabel(finance)}
        onClick={(event) => {
          event.stopPropagation();
          onOpen(finance, event.currentTarget);
        }}
        className={cn(
          "min-w-0 rounded-sm text-left font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50",
          className,
        )}
      >
        {title(finance)}
      </button>
    );

  const openOnClick = (finance: Finance) =>
    finance.deleted
      ? undefined
      : (event: React.MouseEvent<HTMLElement>) =>
          onOpen(
            finance,
            event.currentTarget.querySelector<HTMLElement>("[data-movement-row]"),
          );

  return (
    <>
      <div className="hidden md:block">
        <Table aria-label={t("tableLabel")}>
          <TableHeader>
            <TableRow>
              <TableHead className={HEAD}>{t("colDate")}</TableHead>
              <TableHead className={HEAD}>{t("colMovement")}</TableHead>
              {showSection ? <TableHead className={HEAD}>{t("colSection")}</TableHead> : null}
              <TableHead className={cn(HEAD, "hidden lg:table-cell")}>{tf("colCapturedBy")}</TableHead>
              <TableHead className={cn(HEAD, "text-right")}>{tf("colEvidence")}</TableHead>
              <TableHead className={cn(HEAD, "text-right")}>{t("colAmount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((finance) => (
              <TableRow
                key={finance.finance_id}
                data-selected={selectedId === finance.finance_id || undefined}
                data-deleted={finance.deleted || undefined}
                onClick={openOnClick(finance)}
                className={cn(
                  finance.deleted ? "cursor-default" : "cursor-pointer hover:bg-muted/40",
                  selectedId === finance.finance_id && "bg-muted",
                )}
              >
                <TableCell className="px-3 py-2.5 align-top text-sm tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    {dates.dayMonth(finance.finance_date)}
                    {closedMark(finance)}
                  </span>
                </TableCell>
                <TableCell className="w-full max-w-0 px-3 py-2.5 align-top">
                  <span className="flex min-w-0 items-center gap-2">
                    {nameControl(finance, "truncate text-sm")}
                    {historyMark(finance)}
                    {changesChip(finance)}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-[13px] text-muted-foreground",
                      finance.deleted && "text-destructive",
                    )}
                  >
                    {finance.deleted ? deletionLine(finance) : subline(finance)}
                  </span>
                </TableCell>
                {showSection ? (
                  <TableCell className="px-3 py-2.5 align-top text-sm">{section(finance)}</TableCell>
                ) : null}
                <TableCell className="hidden px-3 py-2.5 align-top text-sm lg:table-cell">
                  {finance.created_by_name ?? "—"}
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right align-top">{evidences(finance)}</TableCell>
                <TableCell className="px-3 py-2.5 text-right align-top text-sm">{amount(finance)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="md:hidden">
        <ul className="divide-y" aria-label={t("listLabel")}>
          {items.map((finance) => (
            <li
              key={finance.finance_id}
              data-deleted={finance.deleted || undefined}
              onClick={openOnClick(finance)}
              className={cn("space-y-0.5 px-4 py-3", !finance.deleted && "cursor-pointer")}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  {nameControl(finance, "truncate text-sm")}
                  {historyMark(finance)}
                  {changesChip(finance)}
                </span>
                <span className="shrink-0 text-sm">{amount(finance)}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-[13px] text-muted-foreground tabular-nums">
                <span className="min-w-0 truncate">
                  {dates.dayMonth(finance.finance_date)}
                  {showSection ? ` · ${sectionName(finance)}` : ""} · {finance.finances_categories?.name ?? "—"}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  {finance.deleted
                    ? t("notCounted")
                    : (finance.evidence_count ?? finance.evidences?.length ?? 0) > 0
                      ? t("photos", { count: finance.evidence_count ?? finance.evidences?.length ?? 0 })
                      : t("noPhotos")}
                  {closedMark(finance)}
                </span>
              </div>
              {finance.deleted ? (
                <p className="line-clamp-2 text-[13px] text-destructive">{deletionLine(finance)}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
