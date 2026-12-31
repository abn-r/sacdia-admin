"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";

import { StackedBar, type BarSegment } from "@/components/shared/summary-field";
import { Button } from "@/components/ui/button";
import type { ReportKind } from "@/lib/api/reports-delivery";
import type { Crumb } from "@/lib/reports/board-url";
import { cn } from "@/lib/utils";

export const SEGMENT_GROUP = "inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5";
export const SEGMENT_ITEM = cn(
  "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm text-muted-foreground outline-none transition-colors",
  "hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
  "aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:shadow-card",
  "aria-disabled:pointer-events-none aria-disabled:opacity-50",
);

/** Crumbs, the h1 and one line with the size of the territory. */
export function BoardHeader({
  crumbs,
  title,
  titleLeading,
  titleTrailing,
  context,
  actions,
}: {
  crumbs: readonly Crumb[];
  title: string;
  titleLeading?: ReactNode;
  titleTrailing?: ReactNode;
  context?: ReactNode;
  actions?: ReactNode;
}) {
  const t = useTranslations("reportsBoard.crumbs");
  return (
    <header className="space-y-3">
      {crumbs.length > 0 ? (
        <nav aria-label={t("nav")}>
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              const label = crumb.label ?? t("all");
              return (
                <li key={crumb.key} className="flex items-center gap-1">
                  {index > 0 ? <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {label}
                    </Link>
                  ) : (
                    <span aria-current={last ? "location" : undefined} className="font-medium text-foreground">
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {titleLeading}
            <h1 className="font-semibold text-2xl text-foreground tracking-tight">{title}</h1>
            {titleTrailing}
          </div>
          {context ? (
            <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden />
              {context}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div> : null}
      </div>
    </header>
  );
}

/** «Mes · Trimestre · Año» as links; kinds without an href are left out. */
export function KindSwitch({
  current,
  hrefs,
}: {
  current: ReportKind;
  hrefs: Partial<Record<ReportKind, string>>;
}) {
  const t = useTranslations("reportsBoard.kinds");
  const kinds = (["monthly", "quarterly", "annual"] as const).filter((kind) => hrefs[kind]);
  if (kinds.length < 2) return null;
  return (
    <nav aria-label={t("label")} className={SEGMENT_GROUP}>
      {kinds.map((kind) => (
        <Link
          key={kind}
          href={hrefs[kind]!}
          aria-current={kind === current ? "page" : undefined}
          className={SEGMENT_ITEM}
          scroll={false}
        >
          {t(kind)}
        </Link>
      ))}
    </nav>
  );
}

function StepLink({ href, label, direction }: { href: string | null; label: string; direction: -1 | 1 }) {
  const Icon = direction < 0 ? ChevronLeft : ChevronRight;
  if (!href) {
    return (
      <Button type="button" variant="ghost" size="icon-sm" disabled aria-label={label}>
        <Icon aria-hidden />
      </Button>
    );
  }
  return (
    <Button asChild variant="ghost" size="icon-sm">
      <Link href={href} aria-label={label} scroll={false}>
        <Icon aria-hidden />
      </Link>
    </Button>
  );
}

/** Previous, the period in words with its state, next. */
export function PeriodBar({
  kindSwitch,
  label,
  sub,
  prev,
  next,
}: {
  kindSwitch?: ReactNode;
  label: string;
  sub?: string;
  prev: { href: string | null; label: string };
  next: { href: string | null; label: string };
}) {
  const t = useTranslations("reportsBoard.period");
  return (
    <div className="flex flex-wrap items-center gap-3">
      {kindSwitch}
      <div role="group" aria-label={t("label")} className="flex items-center gap-1">
        <StepLink href={prev.href} label={prev.label} direction={-1} />
        <span className="flex min-w-0 flex-col px-1">
          <span className="font-semibold text-foreground text-sm tabular-nums">{label}</span>
          {sub ? <span className="text-muted-foreground text-xs">{sub}</span> : null}
        </span>
        <StepLink href={next.href} label={next.label} direction={1} />
      </div>
    </div>
  );
}

/** «Por territorio | Por atender N» as links. «Por atender» stays reachable while the sheet is open. */
export function ViewSwitch({
  view,
  count,
  territoryHref,
  attentionHref,
  allLabel,
}: {
  view: "territory" | "attention";
  count: number;
  territoryHref: string;
  attentionHref: string;
  allLabel?: string;
}) {
  const t = useTranslations("reportsBoard.work");
  const attentionOff = count === 0 && view !== "attention";
  return (
    <nav aria-label={t("viewLabel")} className={SEGMENT_GROUP}>
      <Link
        href={territoryHref}
        scroll={false}
        aria-current={view === "territory" ? "page" : undefined}
        className={SEGMENT_ITEM}
      >
        {allLabel ?? t("viewTerritory")}
      </Link>
      <Link
        href={attentionHref}
        scroll={false}
        aria-current={view === "attention" ? "page" : undefined}
        aria-disabled={attentionOff || undefined}
        tabIndex={attentionOff ? -1 : undefined}
        className={SEGMENT_ITEM}
      >
        {t("viewAttention")}
        <span className="tabular-nums">{count}</span>
      </Link>
    </nav>
  );
}

/** The card that holds the table, with its own heading and the view switch. */
export function WorkCard({
  id = "board-work",
  title,
  meta,
  switcher,
  children,
  className,
}: {
  id?: string;
  title: string;
  meta?: ReactNode;
  switcher?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("min-w-0 scroll-mt-20 rounded-xl bg-card shadow-card", className)}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="font-semibold text-base text-foreground tracking-tight">
            {title}
          </h2>
          {meta ? <p className="text-muted-foreground text-xs">{meta}</p> : null}
        </div>
        {switcher}
      </div>
      {children}
    </section>
  );
}

/** «27 de 32» with its share. */
export function ShareFigure({ good, total }: { good: number; total: number }) {
  const t = useTranslations("reportsBoard.table");
  const pct = total > 0 ? Math.round((good / total) * 100) : 0;
  return (
    <span className="flex flex-col">
      <span className="font-medium text-foreground tabular-nums">{t("ofTotal", { good, total })}</span>
      <span className="text-muted-foreground text-xs tabular-nums">{pct} %</span>
    </span>
  );
}

export function MiniBar({ segments, ariaLabel }: { segments: readonly BarSegment[]; ariaLabel: string }) {
  return <StackedBar segments={segments} ariaLabel={ariaLabel} className="w-full min-w-24 max-w-48" />;
}

/** Page links under a list longer than one page. */
export function BoardPager({
  page,
  total,
  limit,
  hrefOf,
}: {
  page: number;
  total: number;
  limit: number;
  hrefOf: (page: number) => string;
}) {
  const t = useTranslations("reportsBoard.pager");
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <nav aria-label={t("label")} className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:px-5">
      <span className="text-muted-foreground tabular-nums">{t("position", { page, pages })}</span>
      <span className="flex gap-2">
        <Button asChild={page > 1} variant="outline" size="sm" disabled={page <= 1}>
          {page > 1 ? <Link href={hrefOf(page - 1)}>{t("prev")}</Link> : <span>{t("prev")}</span>}
        </Button>
        <Button asChild={page < pages} variant="outline" size="sm" disabled={page >= pages}>
          {page < pages ? <Link href={hrefOf(page + 1)}>{t("next")}</Link> : <span>{t("next")}</span>}
        </Button>
      </span>
    </nav>
  );
}
